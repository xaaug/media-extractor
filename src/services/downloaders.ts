import path from "node:path";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { env } from "../config/env.js";
import type { Job } from "../models/job.js";

function resolveYtdlpVideoFormat(format?: string, quality?: string): string {
  const normalizedFormat = (format || "mp4").toLowerCase();
  const normalizedQuality = (quality || "best").toLowerCase();

  const wantsMp4 = normalizedFormat === "mp4" || normalizedFormat === "best";

  if (wantsMp4) {
    switch (normalizedQuality) {
      case "1080p":
        return "bestvideo[ext=mp4][height<=1080]+bestaudio[ext=m4a]/best[ext=mp4][height<=1080]";
      case "720p":
        return "bestvideo[ext=mp4][height<=720]+bestaudio[ext=m4a]/best[ext=mp4][height<=720]";
      case "480p":
        return "bestvideo[ext=mp4][height<=480]+bestaudio[ext=m4a]/best[ext=mp4][height<=480]";
      case "360p":
        return "bestvideo[ext=mp4][height<=360]+bestaudio[ext=m4a]/best[ext=mp4][height<=360]";
      case "best":
      default:
        return "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]";
    }
  }

  switch (normalizedQuality) {
    case "1080p":
      return "bestvideo[height<=1080]+bestaudio/best[height<=1080]";
    case "720p":
      return "bestvideo[height<=720]+bestaudio/best[height<=720]";
    case "480p":
      return "bestvideo[height<=480]+bestaudio/best[height<=480]";
    case "360p":
      return "bestvideo[height<=360]+bestaudio/best[height<=360]";
    case "best":
    default:
      return "bestvideo+bestaudio/best";
  }
}

function ytdlpArgs(job: Job): string[] {
  const outputTemplate = path.join(
    job.outputDir,
    job.request.filenameTemplate || "%(title).120B.%(ext)s"
  );

  const requestedFormat = (job.request.format || "mp4").toLowerCase();
  const requestedQuality = (job.request.quality || "best").toLowerCase();
  const isAudioJob = job.request.extractAudio || job.request.intent === "audio";

  const args = [
    "--newline",
    "--progress",
    "-o",
    outputTemplate,
  ];

  if (isAudioJob) {
    const audioFormat = requestedFormat === "best" ? "mp3" : requestedFormat;
    args.push("-x", "--audio-format", audioFormat);

    if (audioFormat === "mp3") {
      args.push("--audio-quality", "0");
    }
  } else {
    const selector = resolveYtdlpVideoFormat(requestedFormat, requestedQuality);
    args.push("-f", selector);

    if (requestedFormat === "mp4" || requestedFormat === "best") {
      args.push("--merge-output-format", "mp4");
      args.push("--remux-video", "mp4");
    }
  }

  const isTikTok = job.url.includes("tiktok.com");
  const isInstagram = job.url.includes("instagram.com");

if (job.request.includeThumbnail && !isTikTok && !isInstagram) {
  args.push("--write-thumbnail", "--convert-thumbnails", "jpg");
}

  args.push(job.url);
  return args;
}

function spotdlArgs(job: Job): string[] {
  const outputTemplate = path.join(
    job.outputDir,
    job.request.filenameTemplate || "{artist} - {title}.{output-ext}"
  );
  const format = (job.request.format || "mp3").toLowerCase();

  const args = [
    "download",
    job.url,
    "--output",
    outputTemplate,
    "--format",
    format,
    "--ffmpeg",
    env.ffmpegBin,
    "--threads",
    "4",
    "--overwrite",
    "skip",
    "--save-errors",
    path.join(job.outputDir, "spotdl-errors.txt"),
  ];

  if (!job.request.includeThumbnail) {
    args.push("--skip-album-art");
  }

  if (format === "m4a" || format === "opus") {
    args.push("--bitrate", "disable");
  }

  return args;
}

export function buildCommand(job: Job): { bin: string; args: string[] } {
  return job.extractor === "spotify"
    ? { bin: env.spotdlBin, args: spotdlArgs(job) }
    : { bin: env.ytdlpBin, args: ytdlpArgs(job) };
}

export function killChild(child: ChildProcessWithoutNullStreams | null): void {
  if (!child || child.killed) return;
  child.kill("SIGTERM");
}