import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { JobFile } from "../models/job.js";

export async function ensureDir(dir: string): Promise<void> {
  await fsp.mkdir(dir, { recursive: true });
}

export async function listFilesRecursive(baseDir: string): Promise<JobFile[]> {
  async function walk(currentDir: string): Promise<JobFile[]> {
    const entries = await fsp.readdir(currentDir, { withFileTypes: true });
    const files: JobFile[] = [];

    for (const entry of entries) {
      const absolutePath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        files.push(...(await walk(absolutePath)));
        continue;
      }

      const stat = await fsp.stat(absolutePath);
      files.push({
        name: entry.name,
        absolutePath,
        relativePath: path.relative(baseDir, absolutePath),
        sizeBytes: stat.size
      });
    }

    return files.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  }

  if (!fs.existsSync(baseDir)) return [];
  return walk(baseDir);
}

export function safeJoin(baseDir: string, relativePath: string): string | null {
  const resolved = path.resolve(baseDir, relativePath);
  return resolved.startsWith(path.resolve(baseDir)) ? resolved : null;
}
