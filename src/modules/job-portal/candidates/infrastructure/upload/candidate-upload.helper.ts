import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { diskStorage } from 'multer';
import { basename, extname, isAbsolute, join, normalize, resolve } from 'path';
import type { Request } from 'express';

export type CandidateUploadFile = {
  originalname: string;
  path: string;
};

const candidateUploadDir = join(process.cwd(), 'uploads', 'candidates');

function ensureCandidateUploadDir(): void {
  if (!existsSync(candidateUploadDir)) {
    mkdirSync(candidateUploadDir, { recursive: true });
  }
}

function sanitizeFileName(fileName: string): string {
  const parsed = basename(fileName, extname(fileName))
    .trim()
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return parsed || 'candidate-file';
}

export function toRelativeUploadPath(filePath: string): string {
  const normalized = filePath.replaceAll('\\', '/');
  const uploadsIndex = normalized.lastIndexOf('/uploads/');

  if (uploadsIndex >= 0) {
    return normalized.slice(uploadsIndex);
  }

  return `/${normalized.replace(/^\/+/, '')}`;
}

export function cleanupCandidateUpload(filePath?: string): void {
  if (!filePath || !existsSync(filePath)) {
    return;
  }

  try {
    unlinkSync(filePath);
  } catch {
    // best-effort cleanup for failed candidate creates
  }
}

export function resolveCandidateUploadPath(filePath: string): string {
  const uploadsRoot = normalize(resolve(process.cwd(), 'uploads'));
  const normalizedInput = filePath.replaceAll('\\', '/');
  const isAppRelativeUploadPath =
    normalizedInput === '/uploads' || normalizedInput.startsWith('/uploads/');
  const resolvedPath = normalize(
    isAbsolute(filePath) && !isAppRelativeUploadPath
      ? filePath
      : resolve(process.cwd(), filePath.replace(/^\/+/, '')),
  );

  if (!resolvedPath.startsWith(uploadsRoot)) {
    throw new Error('Candidate upload path resolves outside uploads directory');
  }

  return resolvedPath;
}

export const candidateFileStorage = diskStorage({
  destination: (
    _request: Request,
    _file: CandidateUploadFile,
    callback: (error: Error | null, destination: string) => void,
  ) => {
    try {
      ensureCandidateUploadDir();
      callback(null, candidateUploadDir);
    } catch (error) {
      callback(error as Error, candidateUploadDir);
    }
  },
  filename: (
    _request: Request,
    file: CandidateUploadFile,
    callback: (error: Error | null, filename: string) => void,
  ) => {
    const safeBaseName = sanitizeFileName(file.originalname);
    const fileName = `${Date.now()}-${safeBaseName}${extname(file.originalname)}`;
    callback(null, fileName);
  },
});
