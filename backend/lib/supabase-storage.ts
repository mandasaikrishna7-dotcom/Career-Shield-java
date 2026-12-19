import { randomUUID } from 'node:crypto';

export class SupabaseStorageError extends Error {
  readonly statusCode: number;
  readonly publicMessage: string;

  constructor(publicMessage: string, statusCode = 502, internalDetail?: string) {
    super(internalDetail || publicMessage);
    this.name = 'SupabaseStorageError';
    this.statusCode = statusCode;
    this.publicMessage = publicMessage;
  }
}

export interface SupabaseStorageConfig {
  url: string;
  secretKey: string;
  bucket: string;
}

export function generateResumeId(): string {
  return randomUUID();
}

export function getSupabaseStorageConfig(): SupabaseStorageConfig {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const secretKey = (process.env.SUPABASE_SECRET_KEY || '').trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || 'resumes').trim();

  if (!url || !secretKey || !bucket) {
    throw new SupabaseStorageError(
      'Resume storage is not configured on the server.',
      503,
      'Missing SUPABASE_URL, SUPABASE_SECRET_KEY, or SUPABASE_STORAGE_BUCKET.'
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new SupabaseStorageError('Invalid resume storage URL configuration.', 503);
  }
  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new SupabaseStorageError('Invalid resume storage protocol configuration.', 503);
  }

  if (!/^[a-zA-Z0-9._-]+$/.test(bucket)) {
    throw new SupabaseStorageError('Invalid resume storage bucket configuration.', 503);
  }

  return { url, secretKey, bucket };
}

function assertSafeSegment(value: string, label: string): void {
  if (!/^[a-zA-Z0-9_-]+$/.test(value)) {
    throw new SupabaseStorageError(`Invalid ${label} for storage path.`, 400);
  }
}

export function getValidatedResumeExtension(fileName: string): 'pdf' | 'docx' {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.docx')) return 'docx';
  throw new SupabaseStorageError('Unsupported resume file extension.', 400);
}

export function buildResumeObjectPath(studentProfileId: string, resumeId: string, fileName: string): string {
  assertSafeSegment(studentProfileId, 'studentProfileId');
  assertSafeSegment(resumeId, 'resumeId');
  const ext = getValidatedResumeExtension(fileName);
  return `${studentProfileId}/${resumeId}.${ext}`;
}

function sanitizeSecret(text: string, secret: string): string {
  if (!secret || !text.includes(secret)) return text;
  return text.split(secret).join('[REDACTED]');
}

function buildObjectEndpoint(cfg: SupabaseStorageConfig, objectPath: string): string {
  const encodedBucket = encodeURIComponent(cfg.bucket);
  const encodedPath = objectPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${cfg.url}/storage/v1/object/${encodedBucket}/${encodedPath}`;
}

export async function uploadResumeToStorage(params: {
  studentProfileId: string;
  resumeId: string;
  fileName: string;
  contentType: string;
  buffer: Buffer;
}): Promise<{ bucket: string; objectPath: string }> {
  const cfg = getSupabaseStorageConfig();
  const objectPath = buildResumeObjectPath(params.studentProfileId, params.resumeId, params.fileName);
  const endpoint = buildObjectEndpoint(cfg, objectPath);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: cfg.secretKey,
        'Content-Type': params.contentType,
        'x-upsert': 'false',
      },
      body: new Uint8Array(params.buffer),
      signal: AbortSignal.timeout(20000),
    });
  } catch (err) {
    const rawDetail = err instanceof Error ? err.message : 'Network error';
    const safeDetail = sanitizeSecret(rawDetail, cfg.secretKey);
    console.error('Supabase storage upload network failure:', safeDetail);
    throw new SupabaseStorageError(
      'Unable to upload resume to secure storage. Please try again.',
      502,
      safeDetail
    );
  }

  if (!response.ok) {
    const rawErr = await response.text().catch(() => '');
    const safeErr = sanitizeSecret(rawErr, cfg.secretKey).slice(0, 300);
    console.error(`Supabase storage upload rejected (HTTP ${response.status}):`, safeErr);
    throw new SupabaseStorageError(
      'Failed to store resume file in secure storage.',
      response.status >= 500 ? 502 : 500,
      `HTTP ${response.status}`
    );
  }

  return {
    bucket: cfg.bucket,
    objectPath,
  };
}

export async function deleteResumeFromStorage(objectPath: string): Promise<boolean> {
  try {
    const cfg = getSupabaseStorageConfig();
    const endpoint = buildObjectEndpoint(cfg, objectPath);
    const response = await fetch(endpoint, {
      method: 'DELETE',
      headers: {
        apikey: cfg.secretKey,
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const rawErr = await response.text().catch(() => '');
      console.error(
        `Supabase storage rollback cleanup warning (HTTP ${response.status}) for ${objectPath}:`,
        sanitizeSecret(rawErr, cfg.secretKey).slice(0, 200)
      );
      return false;
    }

    return true;
  } catch (err) {
    const rawDetail = err instanceof Error ? err.message : 'Cleanup error';
    const secret = (process.env.SUPABASE_SECRET_KEY || '').trim();
    console.error('Supabase storage rollback cleanup warning:', sanitizeSecret(rawDetail, secret));
    return false;
  }
}
