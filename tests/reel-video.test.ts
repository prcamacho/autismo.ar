import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readFile,
  rmdir,
  truncate,
  unlink,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { readReel } from "../scripts/lib/reel-video";

async function temporaryVideo(t: TestContext) {
  await mkdir("test-results", { recursive: true });
  const folder = await mkdtemp(join("test-results", "reel-"));
  const path = join(folder, "video de prueba.mp4");
  t.after(async () => {
    await unlink(path);
    await rmdir(folder);
  });
  return path;
}

test("solo se admiten rutas locales a archivos MP4", async () => {
  for (const path of [
    "https://example.invalid/prueba.mp4",
    "file:///tmp/prueba.mp4",
    "\\\\servidor\\carpeta\\video.mp4",
    "//server/video.mp4",
    "pipe:0",
    "video.mp4:adjunto.mp4",
    "NUL.mp4",
    "video.mov",
    "-",
  ])
    await assert.rejects(readReel(path), /archivo .mp4 local/);
});

test("rechaza archivos de más de 200 MiB y formatos falsos antes de ejecutar ffprobe", async (t) => {
  const path = await temporaryVideo(t);
  await writeFile(path, Buffer.alloc(0));
  await assert.rejects(readReel(path), /incompleto/);
  await truncate(path, 200 * 1024 * 1024 + 1);
  await assert.rejects(readReel(path), /200 MiB/);
  await writeFile(path, "#EXTM3U\nhttps://example.invalid/video.mp4");
  await assert.rejects(readReel(path), /debe ser un MP4/);
  await writeFile(path, Buffer.from("0000ftypisomabcd"));
  await assert.rejects(readReel(path), /incompleto/);
});

// The publishing workstation has FFmpeg. CI can still check the local input
// restrictions without downloading an encoder or contacting either platform.
const tools = ["ffmpeg", "ffprobe"].every(
  (name) => spawnSync(name, ["-version"], { windowsHide: true }).status === 0,
);
const integration = {
  skip: !tools && "La integración requiere ffmpeg y ffprobe en PATH",
};

function render(
  path: string,
  options: {
    size?: string;
    fps?: number;
    seconds?: number;
    audio?: string;
    fastStart?: boolean;
    edits?: boolean;
    group?: number;
  } = {},
) {
  const {
    size = "540x960",
    fps = 24,
    seconds = 3,
    audio,
    fastStart = true,
    edits = false,
    group = 48,
  } = options;
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=size=" + size + ":rate=" + fps + ":duration=" + seconds,
      ...(audio
        ? [
            "-f",
            "lavfi",
            "-i",
            "sine=sample_rate=48000:duration=" + seconds,
            "-c:a",
            audio,
            "-b:a",
            "128k",
            "-ac",
            "2",
          ]
        : []),
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-preset",
      "ultrafast",
      // With no edit list, allow the encoder to absorb AAC priming without
      // stretching the first video frame.
      "-bf",
      "2",
      "-threads",
      "2",
      "-g",
      String(group),
      "-use_editlist",
      edits ? "1" : "0",
      ...(fastStart ? ["-movflags", "+faststart"] : []),
      path,
    ],
    { windowsHide: true, timeout: 20_000 },
  );
}

test(
  "devuelve los mismos bytes del MP4 validado, en silencio o con AAC estéreo",
  integration,
  async (t) => {
    const path = await temporaryVideo(t);
    render(path);
    assert.deepEqual(await readReel(path), await readFile(path));
    render(path, { audio: "aac", fps: 60, group: 120 });
    const original = await readFile(path);
    assert.deepEqual(await readReel(path), original);
    await truncate(path, original.length - 1);
    await assert.rejects(readReel(path), /incompleto/);
  },
);

test(
  "detecta exportaciones incompatibles con el perfil común de Reels",
  integration,
  async (t) => {
    const path = await temporaryVideo(t);
    const cases: [Parameters<typeof render>[1], RegExp][] = [
      [{ size: "960x540" }, /9:16/],
      [{ size: "360x640" }, /540 × 960/],
      [{ seconds: 2 }, /3 y 90/],
      [{ fps: 23 }, /24 a 60/],
      [{ group: 24 }, /grupos cerrados/],
      [{ audio: "mp3" }, /AAC-LC/],
      [{ edits: true }, /listas de edición/],
      [{ fastStart: false }, /faststart/],
    ];
    for (const [options, message] of cases) {
      render(path, options);
      await assert.rejects(readReel(path), message);
    }
  },
);
