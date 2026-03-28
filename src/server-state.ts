import { env } from "./config/env.js";
import { JobQueue } from "./services/queue.js";

export const mediaQueue = new JobQueue(env.workerConcurrency);
