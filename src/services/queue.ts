import { spawnTracked } from "./command.js";
import { jobStore } from "./job-store.js";
import { buildCommand } from "./downloaders.js";
import { parseSpotdlProgress, parseYtdlpProgress } from "../utils/progress.js";
import { listFilesRecursive } from "../utils/fs.js";
import { extractMetadata } from "./metadata.js";

export class JobQueue {
  private readonly queue: string[] = [];
  private activeWorkers = 0;

  constructor(private readonly concurrency: number) {}

  enqueue(jobId: string): void {
    this.queue.push(jobId);
    void this.pump();
  }

  stats(): { queued: number; activeWorkers: number; concurrency: number } {
    return {
      queued: this.queue.length,
      activeWorkers: this.activeWorkers,
      concurrency: this.concurrency
    };
  }

  private async pump(): Promise<void> {
    while (this.activeWorkers < this.concurrency && this.queue.length > 0) {
      const jobId = this.queue.shift();
      if (!jobId) return;
      this.activeWorkers += 1;
      void this.process(jobId).finally(() => {
        this.activeWorkers -= 1;
        void this.pump();
      });
    }
  }

  private async process(jobId: string): Promise<void> {
    const job = jobStore.get(jobId);
    if (!job) return;

    jobStore.patch(jobId, {
      status: "processing",
      startedAt: new Date().toISOString(),
      progress: { ...job.progress, stage: "starting" },
      error: null
    });

    try {
      const metadata = await extractMetadata(job.url).catch(() => null);
      if (metadata) {
        jobStore.patch(jobId, { metadata });
      }

      const current = jobStore.get(jobId);
      if (!current) return;
      const { bin, args } = buildCommand(current);
      const child = spawnTracked(bin, args, { cwd: current.outputDir });
      jobStore.patch(jobId, { processId: child.pid ?? null, status: "downloading" });

      const handleLine = (source: "stdout" | "stderr", line: string): void => {
        jobStore.appendLog(jobId, `[${source}] ${line}`);
        const snapshot = jobStore.get(jobId);
        if (!snapshot) return;

        const nextProgress = snapshot.extractor === "spotify"
          ? parseSpotdlProgress(line, snapshot.progress)
          : parseYtdlpProgress(line, snapshot.progress);

        jobStore.patch(jobId, { progress: nextProgress });
      };

      child.stdout.on("data", (chunk) => {
        chunk
          .toString()
          .split(/\r?\n/)
          .filter(Boolean)
          .forEach((line) => handleLine("stdout", line));
      });

      child.stderr.on("data", (chunk) => {
        chunk
          .toString()
          .split(/\r?\n/)
          .filter(Boolean)
          .forEach((line) => handleLine("stderr", line));
      });

      const exitCode = await new Promise<number>((resolve, reject) => {
        child.once("error", reject);
        child.once("close", (code) => resolve(code ?? 1));
      });

      if (exitCode !== 0) {
        const failed = jobStore.get(jobId);
        if (!failed) return;

        if (failed.retryCount < failed.maxRetries) {
          jobStore.patch(jobId, {
            retryCount: failed.retryCount + 1,
            status: "queued",
            progress: { ...failed.progress, stage: "retrying" },
            processId: null
          });
          this.enqueue(jobId);
          return;
        }

        jobStore.patch(jobId, {
          status: "failed",
          error: `Downloader exited with code ${exitCode}`,
          processId: null,
          completedAt: new Date().toISOString()
        });
        return;
      }

      const files = await listFilesRecursive(current.outputDir);
      jobStore.patch(jobId, {
        status: "completed",
        processId: null,
        completedAt: new Date().toISOString(),
        files,
        progress: {
          percentage: 100,
          speed: null,
          eta: null,
          stage: "completed"
        }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown processing error";
      jobStore.appendLog(jobId, `[internal] ${message}`);
      jobStore.patch(jobId, {
        status: "failed",
        error: message,
        processId: null,
        completedAt: new Date().toISOString()
      });
    }
  }
}
