import path from "node:path";
import { env } from "../config/env.js";
import type { Job, ProcessRequest } from "../models/job.js";
import { ensureDir } from "../utils/fs.js";

export class JobStore {
  private readonly jobs = new Map<string, Job>();

  async create(jobId: string, url: string, extractor: Job["extractor"], request: Required<ProcessRequest>): Promise<Job> {
    const outputDir = path.join(env.downloadsDir, jobId);
    await ensureDir(outputDir);

    const now = new Date().toISOString();
    const job: Job = {
      id: jobId,
      url,
      extractor,
      status: "queued",
      progress: {
        percentage: 0,
        speed: null,
        eta: null,
        stage: "queued"
      },
      error: null,
      createdAt: now,
      updatedAt: now,
      startedAt: null,
      completedAt: null,
      request,
      outputDir,
      files: [],
      logs: [],
      metadata: null,
      processId: null,
      retryCount: 0,
      maxRetries: 1
    };

    this.jobs.set(jobId, job);
    return job;
  }

  get(jobId: string): Job | undefined {
    return this.jobs.get(jobId);
  }

  list(): Job[] {
    return [...this.jobs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  patch(jobId: string, patch: Partial<Job>): Job | undefined {
    const current = this.jobs.get(jobId);
    if (!current) return undefined;

    const updated: Job = {
      ...current,
      ...patch,
      progress: patch.progress ? { ...current.progress, ...patch.progress } : current.progress,
      request: patch.request ? { ...current.request, ...patch.request } : current.request,
      updatedAt: new Date().toISOString()
    };

    this.jobs.set(jobId, updated);
    return updated;
  }

  appendLog(jobId: string, line: string): void {
    const job = this.jobs.get(jobId);
    if (!job) return;
    const nextLogs = [...job.logs, line].slice(-300);
    this.jobs.set(jobId, { ...job, logs: nextLogs, updatedAt: new Date().toISOString() });
  }
}

export const jobStore = new JobStore();
