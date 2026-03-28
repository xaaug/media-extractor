import path from "node:path";
import dotenv from "dotenv";

dotenv.config();

const root = process.cwd();

function toPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export const env = {
  port: toPositiveInt(process.env.PORT, 8080),
  host: process.env.HOST ?? "0.0.0.0",
  logLevel: process.env.LOG_LEVEL ?? "info",
  downloadsDir: path.resolve(root, process.env.DOWNLOADS_DIR ?? "./downloads"),
  workerConcurrency: toPositiveInt(process.env.WORKER_CONCURRENCY, 2),
  ytdlpBin: process.env.YTDLP_BIN ?? "yt-dlp",
  spotdlBin: process.env.SPOTDL_BIN ?? "spotdl",
  ffmpegBin: process.env.FFMPEG_BIN ?? "ffmpeg"
} as const;
