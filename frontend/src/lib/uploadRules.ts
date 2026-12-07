import type { SourceType } from "../api/types";

/**
 * What may be uploaded. The limits mirror backend/app (25 MB per file) and
 * the wording of screen 6.1. Change them here only, and keep them in step
 * with the backend's upload specs.
 */
export const MAX_FILES_PER_NOTE = 10;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

const EXTENSIONS: Record<SourceType, string[]> = {
  image_pipeline: ["jpg", "jpeg", "png", "heic", "webp"],
  typeset: ["tex", "pdf"],
};

/** Value for <input type="file" accept>. */
export function acceptAttribute(sourceType: SourceType): string {
  return EXTENSIONS[sourceType].map((ext) => `.${ext}`).join(",");
}

export function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot === -1 ? "" : filename.slice(dot + 1).toLowerCase();
}

/** Content type the backend expects for each accepted extension. */
export function mimeTypeFor(filename: string): string {
  switch (extensionOf(filename)) {
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "heic":
      return "image/heic";
    case "pdf":
      return "application/pdf";
    case "tex":
      return "application/x-tex";
    default:
      return "application/octet-stream";
  }
}

export function isAcceptedType(file: File, sourceType: SourceType): boolean {
  return EXTENSIONS[sourceType].includes(extensionOf(file.name));
}

/** Why a file cannot be added, in plain words, or null when it is fine. */
export function rejectionReason(file: File, sourceType: SourceType, alreadyAdded: number): string | null {
  if (!isAcceptedType(file, sourceType)) {
    return sourceType === "typeset" && EXTENSIONS.image_pipeline.includes(extensionOf(file.name))
      ? 'This is a photo. Choose "Photos of handwritten notes" above to add it.'
      : "This file type is not supported. Use JPG, PNG, HEIC, .tex or .pdf.";
  }
  if (file.size > MAX_FILE_BYTES) return "This file is larger than 25 MB.";
  if (file.size === 0) return "This file is empty.";
  const limit = sourceType === "typeset" ? 1 : MAX_FILES_PER_NOTE;
  if (alreadyAdded >= limit) {
    return sourceType === "typeset" ? "A typeset note is one file. Remove the other file first." : `A note can have up to ${MAX_FILES_PER_NOTE} files.`;
  }
  return null;
}

/** "2.1 MB", "840 KB" */
export function fileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
