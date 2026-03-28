import { env } from "./config/env.js";
import { buildApp } from "./app.js";

async function main() {
  const app = await buildApp();
  try {
    await app.listen({ host: env.host, port: env.port });
    app.log.info(`API listening on http://${env.host}:${env.port}`);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

void main();
