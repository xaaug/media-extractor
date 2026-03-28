import Fastify from "fastify";
import cors from "@fastify/cors";
import sensible from "@fastify/sensible";
import { env } from "./config/env.js";
import { ensureDir } from "./utils/fs.js";
import { healthRoutes } from "./routes/health.js";
import { mediaRoutes } from "./routes/media.js";

export async function buildApp() {
  await ensureDir(env.downloadsDir);

  const app = Fastify({
    logger: {
      level: env.logLevel,
      transport: process.env.NODE_ENV !== "production"
        ? {
            target: "pino-pretty",
            options: {
              translateTime: "SYS:standard",
              ignore: "pid,hostname"
            }
          }
        : undefined
    }
  });

  await app.register(cors, { origin: true });
  await app.register(sensible);
  await app.register(healthRoutes);
  await app.register(mediaRoutes, { prefix: "/api" });

  return app;
}
