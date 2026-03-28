import fs from "node:fs";
import type { FastifyPluginAsync } from "fastify";
import mime from "mime-types";
import { nanoid } from "nanoid";
import { z } from "zod";
import { jobStore } from "../services/job-store.js";
import { mediaQueue } from "../server-state.js";
import { extractMetadata } from "../services/metadata.js";
import { inferExtractor, isProbablySupported, isValidHttpUrl } from "../utils/validators.js";
import { safeJoin } from "../utils/fs.js";

const processSchema = z.object({
  url: z.string().min(1),
  intent: z.enum(["auto", "video", "audio"]).optional().default("auto"),
  format: z.string().optional().default("mp4"),
  quality: z.string().optional().default("best"),
  extractAudio: z.boolean().optional().default(false),
  includeThumbnail: z.boolean().optional().default(true),
  filenameTemplate: z.string().optional().default("")
});

const extractSchema = z.object({
  url: z.string().min(1)
});

export const mediaRoutes: FastifyPluginAsync = async (app) => {
  app.post("/process", async (request, reply) => {
    const parsed = processSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.flatten());
    }

    const body = parsed.data;
    if (!isValidHttpUrl(body.url)) {
      return reply.badRequest({ error: "Invalid URL" });
    }

    if (!isProbablySupported(body.url)) {
      return reply.badRequest({
        error: "URL host is not on the public MVP allow-list",
        supported: ["YouTube", "TikTok", "Instagram", "Spotify"]
      });
    }

    const extractor = inferExtractor(body.url);
    const requestConfig = {
      url: body.url,
      intent: body.intent,
      format: body.format,
      quality: body.quality,
      extractAudio: extractor === "spotify" ? true : body.extractAudio,
      includeThumbnail: body.includeThumbnail,
      filenameTemplate: body.filenameTemplate || (extractor === "spotify" ? "{artist} - {title}.{output-ext}" : "%(title).120B.%(ext)s")
    };

    const jobId = nanoid(12);
    const job = await jobStore.create(jobId, body.url, extractor, requestConfig);
    mediaQueue.enqueue(jobId);

    return reply.code(202).send({
      jobId: job.id,
      status: job.status,
      extractor: job.extractor,
      request: job.request
    });
  });

  app.post("/extract", async (request, reply) => {
    const parsed = extractSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.flatten());
    }

    const { url } = parsed.data;
    if (!isValidHttpUrl(url)) {
      return reply.badRequest({ error: "Invalid URL" });
    }

    const metadata = await extractMetadata(url);
    return reply.send(metadata);
  });

  app.get("/jobs", async () => ({
    items: jobStore.list(),
    queue: mediaQueue.stats()
  }));

  app.get<{ Params: { id: string } }>("/job/:id", async (request, reply) => {
    const job = jobStore.get(request.params.id);
    if (!job) return reply.notFound("Job not found");
    return job;
  });

  app.get<{ Params: { id: string } }>("/result/:id", async (request, reply) => {
    const job = jobStore.get(request.params.id);
    if (!job) return reply.notFound("Job not found");
    if (job.status !== "completed") {
      return reply.code(409).send({
        error: "Job is not complete yet",
        status: job.status,
        progress: job.progress
      });
    }

    return {
      jobId: job.id,
      files: job.files.map((file, index) => ({
        index,
        name: file.name,
        sizeBytes: file.sizeBytes,
        relativePath: file.relativePath,
        downloadUrl: `/file/${job.id}/${encodeURIComponent(file.relativePath)}`
      })),
      metadata: job.metadata
    };
  });

  app.get<{ Params: { id: string; "*": string } }>("/file/:id/*", async (request, reply) => {
    const job = jobStore.get(request.params.id);
    if (!job) return reply.notFound("Job not found");

    const decoded = decodeURIComponent(request.params["*"]);
    const absolutePath = safeJoin(job.outputDir, decoded);
    if (!absolutePath || !fs.existsSync(absolutePath)) {
      return reply.notFound("File not found");
    }

    const contentType = mime.lookup(absolutePath) || "application/octet-stream";
    reply.header("content-type", contentType);
    reply.header("content-disposition", `attachment; filename="${decodeURIComponent(job.files.find((f) => f.relativePath === decoded)?.name ?? "download")}"`);
    return reply.send(fs.createReadStream(absolutePath));
  });
};
