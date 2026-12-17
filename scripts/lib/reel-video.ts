import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { lstat, open } from "node:fs/promises";

const maxBytes = 200 * 1024 * 1024;
const invalid = "El video está incompleto o no se pudo analizar con ffprobe.";
const local = "Usá un archivo .mp4 local, sin enlaces, URL ni dispositivos.";

async function readLocal(path: string) {
  if (typeof path !== "string") throw new Error(local);
  const name =
    process.platform === "win32" ? path.replace(/^[a-z]:[\\/]/i, "") : path;
  if (
    !/\.mp4$/i.test(name) ||
    /[:\0]|^[\\/]{2}/.test(name) ||
    /(?:^|[\\/])(?:con|prn|aux|nul|com\d|lpt\d)(?:[ .]|$)/i.test(name)
  ) {
    throw new Error(local);
  }
  const entry = await lstat(path).catch(() => null);
  if (!entry?.isFile()) throw new Error(local);
  const file = await open(
    path,
    constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW,
  ).catch(() => null);
  if (!file) throw new Error(local);
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size < 16) throw new Error(invalid);
    if (info.size > maxBytes)
      throw new Error("El video supera el límite local de 200 MiB.");
    // Bound the allocation even if another process is still exporting the file.
    const bytes = Buffer.alloc(info.size);
    for (let offset = 0; offset < bytes.length;) {
      const { bytesRead } = await file.read(
        bytes,
        offset,
        bytes.length - offset,
      );
      if (!bytesRead) throw new Error(invalid);
      offset += bytesRead;
    }
    const after = await file.stat();
    if (after.size !== info.size || after.mtimeMs !== info.mtimeMs) {
      throw new Error(
        "El video cambió durante la lectura. Esperá a que termine la exportación.",
      );
    }
    return bytes;
  } finally {
    await file.close();
  }
}

// Check box boundaries rather than matching strings inside compressed video.
function checkContainer(bytes: Buffer) {
  if (
    bytes.toString("latin1", 4, 8) !== "ftyp" ||
    !/^(iso\w|mp4[12]|avc1|M4V |MSNV)$/.test(bytes.toString("latin1", 8, 12))
  ) {
    throw new Error(
      "El archivo debe ser un MP4, aunque ya tenga esa extensión.",
    );
  }
  let movie = false;
  let data = false;
  function scan(start: number, end: number, parent: string) {
    for (let pos = start; pos < end;) {
      if (end - pos < 8) throw new Error(invalid);
      const type = bytes.toString("latin1", pos + 4, pos + 8);
      let size = bytes.readUInt32BE(pos) || end - pos;
      const header = size === 1 ? 16 : 8;
      if (end - pos < header) throw new Error(invalid);
      if (size === 1) size = Number(bytes.readBigUInt64BE(pos + 8));
      if (size < header || size > end - pos) throw new Error(invalid);
      if (!parent && type === "mdat") {
        if (!movie)
          throw new Error(
            "Exportá el MP4 con -movflags +faststart para ubicar moov al principio.",
          );
        data = true;
      } else if (!parent && type === "moov") {
        movie = true;
        scan(pos + header, pos + size, type);
      } else if (
        (parent === "moov" && type === "trak") ||
        (parent === "trak" && type === "edts")
      ) {
        scan(pos + header, pos + size, type);
      } else if (parent === "edts" && type === "elst") {
        throw new Error(
          "Exportá el MP4 sin listas de edición (-use_editlist 0).",
        );
      }
      pos += size;
    }
  }
  scan(0, bytes.length, "");
  if (!movie || !data) throw new Error(invalid);
}

type Stream = {
  index: number;
  codec_name: string;
  codec_type: string;
  width: number;
  height: number;
  sample_aspect_ratio?: string;
  side_data_list?: { rotation?: number }[];
  field_order: string;
  pix_fmt: string;
  avg_frame_rate: string;
  duration: string;
  nb_frames: string;
  bit_rate: string;
  nal_length_size: string;
  profile: string;
  channels: number;
  sample_rate: string;
};

type Packet = {
  stream_index: number;
  flags: string;
  duration_time: string;
  pos: string;
  size: string;
};
type Probe = {
  streams: Stream[];
  format: { duration: string };
  packets: Packet[];
};

function probe(bytes: Buffer) {
  // Never pass a path, credential, file URL or external track to the demuxer.
  const args = [
    "-v",
    "error",
    "-protocol_whitelist",
    "pipe",
    "-f",
    "mov",
    "-enable_drefs",
    "0",
    "-show_entries",
    [
      "stream=index,codec_type,codec_name,width,height,avg_frame_rate,duration,nb_frames,bit_rate,field_order,pix_fmt,sample_aspect_ratio,nal_length_size,profile,channels,sample_rate",
      "stream_side_data=rotation",
      "format=duration",
      "packet=stream_index,flags,duration_time,pos,size",
    ].join(":"),
    "-of",
    "json=compact=1",
    "-i",
    "pipe:0",
  ];
  return new Promise<Probe>((resolve, reject) => {
    const child = execFile(
      "ffprobe",
      args,
      {
        timeout: 30_000,
        maxBuffer: 2 * 1024 * 1024,
        windowsHide: true,
        env: {
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          NODE_ENV: process.env.NODE_ENV,
        },
      },
      (error, stdout, stderr) => {
        if (error?.code === "ENOENT") {
          reject(
            new Error(
              "Revisá la instalación de FFmpeg. ffprobe debe estar en PATH.",
            ),
          );
        } else if (error || stderr.trim()) {
          reject(new Error(invalid));
        } else {
          try {
            const result: Probe = JSON.parse(stdout);
            if (
              !result.format ||
              !Array.isArray(result.streams) ||
              !Array.isArray(result.packets)
            )
              throw new Error(invalid);
            resolve(result);
          } catch {
            reject(new Error(invalid));
          }
        }
      },
    );
    // If ffprobe is missing, preserve its more helpful ENOENT error.
    child.stdin
      ?.on("error", () => {
        if (child.pid) reject(new Error(invalid));
      })
      .end(bytes);
  });
}

// An IDR picture resets the H.264 reference chain at the start of each GOP.
function startsClosedGroup(bytes: Buffer, packet: Packet, prefix: number) {
  const end = Number(packet.pos) + Number(packet.size);
  if (!(prefix >= 1 && prefix <= 4 && end <= bytes.length)) return false;
  for (let pos = Number(packet.pos); pos >= 0 && pos + prefix < end;) {
    const size = bytes.readUIntBE(pos, prefix);
    pos += prefix;
    if (!size || pos + size > end) return false;
    if ((bytes[pos] & 31) === 5) return true;
    pos += size;
  }
  return false;
}

function checkFrames(bytes: Buffer, video: Stream, packets: Packet[]) {
  const [numerator, denominator] = video.avg_frame_rate.split("/").map(Number);
  const fps = numerator / denominator;
  const frames = packets.filter((p) => p.stream_index === video.index);
  if (
    !frames.length ||
    frames.length !== Number(video.nb_frames) ||
    frames.some((p) => p.flags.includes("C"))
  )
    throw new Error(invalid);
  if (
    !(fps >= 24 && fps <= 60) ||
    frames.some(
      (p) => !(Math.abs(Number(p.duration_time) - 1 / fps) <= 0.000001),
    )
  ) {
    throw new Error("Usá una frecuencia fija de 24 a 60 cuadros por segundo.");
  }
  let first = 0;
  for (const [i, frame] of frames.entries()) {
    if (i && !frame.flags.includes("K")) continue;
    if (
      !startsClosedGroup(bytes, frame, Number(video.nal_length_size)) ||
      (i && i - first < Math.floor(fps * 2)) ||
      i - first > Math.ceil(fps * 5)
    ) {
      throw new Error("Exportá H.264 con grupos cerrados de 2 a 5 segundos.");
    }
    first = i;
  }
  if (frames.length - first > Math.ceil(fps * 5))
    throw new Error(
      "El video termina con un grupo de cuadros de más de 5 segundos.",
    );
}

export async function readReel(path: string): Promise<Buffer> {
  const bytes = await readLocal(path);
  checkContainer(bytes);
  const { streams, packets, format } = await probe(bytes);
  const video = streams.find((s) => s.codec_type === "video");
  const audio = streams.find((s) => s.codec_type === "audio");
  if (
    !video ||
    video.codec_name !== "h264" ||
    video.field_order !== "progressive" ||
    video.pix_fmt !== "yuv420p" ||
    streams.length !== (audio ? 2 : 1)
  ) {
    throw new Error(
      "Usá una sola pista de video H.264 progresivo 4:2:0 y como máximo una de audio.",
    );
  }
  if (
    video.width < 540 ||
    video.width > 1920 ||
    video.height * 9 !== video.width * 16 ||
    (video.sample_aspect_ratio && video.sample_aspect_ratio !== "1:1") ||
    video.side_data_list?.some((s) => s.rotation)
  ) {
    throw new Error(
      "Exportá en vertical 9:16 desde 540 × 960 hasta 1920 px de ancho, sin rotación.",
    );
  }
  if (
    ![video.duration, format.duration].every(
      (d) => Number(d) >= 3 && Number(d) <= 90,
    )
  ) {
    throw new Error("El video debe durar entre 3 y 90 segundos.");
  }
  if (!(Number(video.bit_rate) <= 25_000_000))
    throw new Error("El video debe tener una tasa de hasta 25 Mbps.");
  if (
    audio &&
    (audio.codec_name !== "aac" ||
      audio.profile !== "LC" ||
      audio.channels !== 2 ||
      audio.sample_rate !== "48000")
  ) {
    throw new Error(
      "El audio es opcional. Si lo incluís, usá AAC-LC estéreo a 48 kHz y 128 kbps.",
    );
  }
  checkFrames(bytes, video, packets);
  return bytes;
}
