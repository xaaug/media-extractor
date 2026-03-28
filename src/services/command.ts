import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";

export interface CommandResult {
  code: number;
  stdout: string;
  stderr: string;
}

export function runCommand(
  command: string,
  args: string[],
  options?: { cwd?: string; onStdout?: (line: string) => void; onStderr?: (line: string) => void }
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options?.cwd,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";

    const onData = (
      stream: NodeJS.ReadableStream,
      sink: "stdout" | "stderr",
      cb?: (line: string) => void
    ): void => {
      let buffer = "";
      stream.on("data", (chunk: Buffer | string) => {
        const text = chunk.toString();
        if (sink === "stdout") stdout += text;
        else stderr += text;

        buffer += text;
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const line of lines) cb?.(line);
      });
      stream.on("end", () => {
        if (buffer.trim()) cb?.(buffer.trim());
      });
    };

    onData(child.stdout, "stdout", options?.onStdout);
    onData(child.stderr, "stderr", options?.onStderr);

    child.once("error", reject);
    child.once("close", (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

export function spawnTracked(
  command: string,
  args: string[],
  options?: { cwd?: string }
): ChildProcessWithoutNullStreams {
  return spawn(command, args, {
    cwd: options?.cwd,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"]
  });
}
