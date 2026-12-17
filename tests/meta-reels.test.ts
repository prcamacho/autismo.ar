import assert from "node:assert/strict";
import test from "node:test";
import { sendReel, type ReelInput } from "../scripts/lib/meta-reels";

const graph = "https://graph.facebook.com/v27.0";
const upload = "https://rupload.facebook.com";
const ig = { id: "201", uri: `${upload}/ig-api-upload/v27.0/201` };
const fb = { video_id: "301", upload_url: `${upload}/video-upload/301` };
const success = { success: true };
const finished = { status_code: "FINISHED" };
const token = "credencial-de-prueba";
const caption = "Taller en Salta & Jujuy #accesibilidad";
const fbReady = {
  video_status: "ready",
  uploading_phase: { status: "completed" },
  processing_phase: { status: "completed" },
  publishing_phase: { status: "not_started" },
};
const fbPublished = {
  status: {
    ...fbReady,
    publishing_phase: { status: "completed", publish_status: "published" },
  },
};

function trial(network: ReelInput["network"], ...responses: unknown[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  const delays: number[] = [];
  const submitted: [string, number][] = [];
  const request: typeof fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const item = responses.shift();
    if (item instanceof Error) throw item;
    if (item instanceof Response) return item;
    return Response.json(item);
  };
  const input: ReelInput = {
    accountId: "101",
    token,
    caption,
    network,
    video: Buffer.from([9, 0, 1, 2, 9]).subarray(1, 4),
    aiGenerated: true,
    onSubmitted: (id) => {
      submitted.push([id, calls.length]);
    },
  };
  const send = () =>
    sendReel(input, request, async (ms) => {
      delays.push(ms);
    });
  const params = (i: number) => {
    const body = calls[i].init.body;
    assert.ok(body instanceof URLSearchParams);
    return Object.fromEntries(body);
  };
  return { calls, delays, input, params, send, submitted };
}

test("Instagram registra el contenedor antes de publicar y comprueba la publicación", async () => {
  const t = trial(
    "instagram",
    ig,
    success,
    { status_code: "IN_PROGRESS" },
    finished,
    { id: "202" },
    finished,
    { status_code: "PUBLISHED" },
  );
  assert.equal(await t.send(), "202");
  assert.deepEqual(t.submitted, [["201", 4]]);
  assert.deepEqual(t.delays, [60_000, 60_000]);
  const state = `${graph}/201?fields=status_code`;
  assert.deepEqual(
    t.calls.map((c) => c.url),
    [
      `${graph}/101/media`,
      ig.uri,
      state,
      state,
      `${graph}/101/media_publish`,
      state,
      state,
    ],
  );
  assert.deepEqual(t.params(0), {
    media_type: "REELS",
    upload_type: "resumable",
    caption,
    is_ai_generated: "true",
  });
  assert.deepEqual(t.params(4), { creation_id: "201" });
  for (const { init, url } of t.calls) {
    assert.equal(init.redirect, "error");
    assert.ok(init.signal instanceof AbortSignal);
    assert.equal(init.method, url === state ? "GET" : "POST");
    assert.equal(
      new Headers(init.headers).get("authorization"),
      (url === ig.uri ? "OAuth " : "Bearer ") + token,
    );
  }
  const file = t.calls[1].init;
  assert.deepEqual(file.body, new Uint8Array([0, 1, 2]));
  const headers = new Headers(file.headers);
  assert.equal(headers.get("offset"), "0");
  assert.equal(headers.get("file_size"), "3");
  assert.equal(headers.get("content-type"), "application/octet-stream");
});

test("Facebook no confunde un video listo o un borrador con un Reel publicado", async () => {
  for (const upload_url of [
    fb.upload_url,
    `${upload}/video-upload/v27.0/301`,
  ]) {
    const t = trial(
      "facebook",
      { ...fb, upload_url },
      success,
      { status: fbReady },
      success,
      {
        status: {
          ...fbReady,
          publishing_phase: { status: "in_progress", publish_status: "draft" },
        },
      },
      fbPublished,
    );
    assert.equal(await t.send(), "301");
    assert.deepEqual(t.submitted, [["301", 3]]);
    assert.deepEqual(t.delays, [10_000]);
    const state = `${graph}/301?fields=status`;
    const reels = `${graph}/101/video_reels`;
    assert.deepEqual(
      t.calls.map((c) => c.url),
      [reels, upload_url, state, reels, state, state],
    );
    assert.deepEqual(t.params(0), { upload_phase: "start" });
    assert.deepEqual(t.params(3), {
      upload_phase: "finish",
      video_id: "301",
      video_state: "PUBLISHED",
      description: caption,
      is_ai_generated: "true",
    });
  }
});

test("Se omite la marca de IA si no se indica en la entrada", async () => {
  const t = trial(
    "instagram",
    { ...ig, uri: `${upload}/ig-api-upload/201` },
    success,
    finished,
    { id: "202" },
    { status_code: "PUBLISHED" },
  );
  delete t.input.aiGenerated;
  await t.send();
  assert.equal(t.calls[1].url, `${upload}/ig-api-upload/201`);
  assert.equal(t.params(0).is_ai_generated, undefined);
  const f = trial(
    "facebook",
    fb,
    success,
    { status: fbReady },
    success,
    fbPublished,
  );
  f.input.aiGenerated = false;
  await f.send();
  assert.equal(f.params(3).is_ai_generated, undefined);
});

test("Los destinos y las credenciales inválidas fallan antes de conectar", async () => {
  for (const invalid of [
    { accountId: "../me" },
    { video: Buffer.alloc(0) },
    { token: "x\r\nCookie: 1" },
    { caption: "x".repeat(2201) },
  ]) {
    const t = trial("instagram");
    Object.assign(t.input, invalid);
    await assert.rejects(t.send());
    assert.equal(t.calls.length, 0);
  }
});

test("No se envía el archivo a otra ruta, dominio, versión, ID ni redirección", async () => {
  for (const uri of [
    "https://rupload.facebook.com.example.org/ig-api-upload/v27.0/201",
    ig.uri + "?redirect=1",
    ig.uri + "0",
    fb.upload_url,
    ig.uri.replace("v27", "v26"),
  ]) {
    const t = trial("instagram", { ...ig, uri });
    await assert.rejects(t.send(), /iniciar/);
    assert.equal(t.calls.length, 1);
  }
  for (const response of [
    Response.redirect("https://example.org/"),
    { ...fb, video_id: "../me" },
    { ...fb, upload_url: "http://rupload.facebook.com/video-upload/301" },
  ]) {
    const t = trial("facebook", response);
    await assert.rejects(t.send(), /iniciar/);
    assert.equal(t.calls.length, 1);
    assert.equal(t.calls[0].init.redirect, "error");
  }
});

test("Fallos de procesamiento y estados incompletos no disparan la publicación", async () => {
  for (const status of ["ERROR", "EXPIRED", "PUBLISHED", "desconocido", null]) {
    const t = trial("instagram", ig, success, { status_code: status });
    await assert.rejects(t.send(), /preparación/);
    assert.deepEqual(t.submitted, []);
    assert.equal(t.calls.length, 3);
  }
  for (const state of [
    {},
    fbPublished,
    {
      status: {
        ...fbReady,
        processing_phase: { status: "not_started", error: { message: token } },
      },
    },
  ]) {
    const f = trial("facebook", fb, success, state);
    await assert.rejects(f.send(), /preparación/);
    assert.deepEqual(f.submitted, []);
    assert.equal(f.calls.length, 3);
  }
});

test("Si falla el registro local se detiene antes de la publicación", async () => {
  const t = trial("instagram", ig, success, finished);
  t.input.onSubmitted = () => {
    throw new Error(token);
  };
  await assert.rejects(t.send(), /registrar el envío/);
  assert.equal(t.calls.length, 3);
});

test("Un fallo tras el envío no revela credenciales ni repite escrituras", async () => {
  for (const error of [
    new Error(token),
    { error: { message: token } },
    Response.json({ message: token }, { status: 400 }),
    new Response(token),
    {},
  ]) {
    const t = trial("instagram", ig, success, finished, error);
    await assert.rejects(t.send(), (err: Error) => {
      assert.match(err.message, /Verificá el Reel/);
      assert.doesNotMatch(err.message, /credencial-de-prueba/);
      assert.equal(err.cause, undefined);
      return true;
    });
    assert.deepEqual(t.submitted, [["201", 3]]);
    assert.equal(t.calls.length, 4);
  }
});

test("El sondeo termina aunque Meta mantenga indefinidamente un estado pendiente", async () => {
  const t = trial(
    "instagram",
    ig,
    success,
    finished,
    { id: "202" },
    ...Array(6).fill(finished),
  );
  await assert.rejects(t.send(), /Verificá el Reel/);
  assert.equal(t.calls.filter((c) => c.init.method === "POST").length, 3);
  assert.equal(t.delays.length, 4);
  const f = trial(
    "facebook",
    fb,
    success,
    { status: fbReady },
    success,
    ...Array(31).fill({ status: fbReady }),
  );
  await assert.rejects(f.send(), /Verificá el Reel/);
  assert.equal(f.calls.filter((c) => c.init.method === "POST").length, 3);
  assert.equal(f.delays.length, 29);
});
