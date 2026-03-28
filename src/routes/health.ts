import type { FastifyPluginAsync } from "fastify";
import { env } from "../config/env.js";
import { mediaQueue } from "../server-state.js";

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get("/health", async () => ({
    ok: true,
    uptime: process.uptime(),
    downloadsDir: env.downloadsDir,
    queue: mediaQueue.stats()
  }));
};
