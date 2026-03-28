export type JobStatus =
  | "queued"
  | "processing"
  | "downloading"
  | "completed"
  | "failed"
  | "cancelled";

export type ExtractorType = "ytdlp" | "spotify";
export type MediaIntent = "video" | "audio" | "auto";

export interface ProcessRequest {
  url: string;
  intent?: MediaIntent;
  format?: string;
  quality?: string;
  extractAudio?: boolean;
  includeThumbnail?: boolean;
  filenameTemplate?: string;
}

export interface JobFile {
  name: string;
  relativePath: string;
  absolutePath: string;
  sizeBytes: number;
}

export interface JobProgress {
  percentage: number;
  speed: string | null;
  eta: string | null;
  stage: string | null;
}

export interface Job {
  id: string;
  url: string;
  extractor: ExtractorType;
  status: JobStatus;
  progress: JobProgress;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  request: Required<ProcessRequest>;
  outputDir: string;
  files: JobFile[];
  logs: string[];
  metadata: unknown | null;
  processId: number | null;
  retryCount: number;
  maxRetries: number;
}

export interface MetadataPayload {
  platform: string;
  title?: string;
  duration?: number;
  thumbnail?: string;
  uploader?: string;
  formats?: Array<Record<string, unknown>>;
  raw: unknown;
}
