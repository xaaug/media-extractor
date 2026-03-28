import type { JobProgress } from "../models/job.js";

const YTDLP_DOWNLOAD_RE = /\[download\]\s+(\d+(?:\.\d+)?)%.*?at\s+([^\s]+).*?ETA\s+([^\s]+)/i;
const YTDLP_DEST_RE = /\[download\]\s+Destination:\s+(.+)/i;
const YTDLP_POST_RE = /\[(ExtractAudio|ffmpeg|Merger)\]/i;
const SPOTDL_PROGRESS_RE = /(Downloaded|Skipping)\s+"(.+?)"/i;

export function parseYtdlpProgress(line: string, current: JobProgress): JobProgress {
  const trimmed = line.trim();
  const match = YTDLP_DOWNLOAD_RE.exec(trimmed);
  if (match) {
    return {
      percentage: Number(match[1]),
      speed: match[2] ?? null,
      eta: match[3] ?? null,
      stage: "downloading"
    };
  }

  if (YTDLP_DEST_RE.test(trimmed)) {
    return { ...current, stage: "preparing" };
  }

  if (YTDLP_POST_RE.test(trimmed)) {
    return { ...current, stage: "post-processing", eta: null };
  }

  return current;
}

export function parseSpotdlProgress(line: string, current: JobProgress): JobProgress {
  const trimmed = line.trim();
  const match = SPOTDL_PROGRESS_RE.exec(trimmed);
  if (match) {
    return {
      percentage: Math.min(current.percentage + 5, 95),
      speed: null,
      eta: null,
      stage: match[1].toLowerCase()
    };
  }

  if (/Searching for/i.test(trimmed)) {
    return { ...current, stage: "matching-source" };
  }

  if (/Converting/i.test(trimmed)) {
    return { ...current, stage: "converting" };
  }

  return current;
}
