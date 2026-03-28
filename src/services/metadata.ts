import { env } from "../config/env.js";
import type { MetadataPayload } from "../models/job.js";
import { inferExtractor } from "../utils/validators.js";
import { runCommand } from "./command.js";

export async function extractMetadata(url: string): Promise<MetadataPayload> {
  const extractor = inferExtractor(url);

  if (extractor === "spotify") {
    const result = await runCommand(env.spotdlBin, ["save", url, "--save-file", "-"]);
    if (result.code !== 0) {
      throw new Error(result.stderr || "spotDL metadata extraction failed");
    }

    const parsed = JSON.parse(result.stdout);
    const first = Array.isArray(parsed) ? parsed[0] : parsed;
    return {
      platform: "spotify",
      title: first?.name ?? first?.title,
      duration: first?.duration,
      thumbnail: first?.cover_url,
      uploader: first?.artist,
      raw: parsed
    };
  }

  const result = await runCommand(env.ytdlpBin, ["-J", "--no-warnings", url]);
  if (result.code !== 0) {
    throw new Error(result.stderr || "yt-dlp metadata extraction failed");
  }

  const parsed = JSON.parse(result.stdout);
  return {
    platform: parsed?.extractor_key ?? parsed?.extractor ?? "unknown",
    title: parsed?.title,
    duration: parsed?.duration,
    thumbnail: parsed?.thumbnail,
    uploader: parsed?.uploader,
    formats: parsed?.formats,
    raw: parsed
  };
}
