export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

/**
 * Inspects leading magic bytes so spoofed HTML/SVG/executables renamed to .jpg are rejected.
 */
export function detectImageMimeFromBytes(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function validateEvidenceImage(
  buffer: Uint8Array,
  declaredMime?: string | null
): { ok: true; mime: AllowedImageMime; extension: string } | { ok: false; status: 400 | 413; error: string } {
  if (buffer.byteLength === 0) {
    return { ok: false, status: 400, error: "Uploaded file is empty." };
  }
  if (buffer.byteLength > MAX_EVIDENCE_BYTES) {
    return {
      ok: false,
      status: 413,
      error: `Image exceeds maximum size of ${MAX_EVIDENCE_BYTES / (1024 * 1024)} MB.`,
    };
  }
  if (
    declaredMime &&
    !ALLOWED_IMAGE_MIME_TYPES.includes(declaredMime as AllowedImageMime)
  ) {
    return {
      ok: false,
      status: 400,
      error: "Unsupported MIME type. Allowed: JPEG, PNG, WebP.",
    };
  }

  const detected = detectImageMimeFromBytes(buffer);
  if (!detected) {
    return {
      ok: false,
      status: 400,
      error: "File contents failed magic-byte image validation (not a valid JPEG, PNG, or WebP).",
    };
  }

  const extMap: Record<AllowedImageMime, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  return { ok: true, mime: detected, extension: extMap[detected] };
}

export function sanitizeImageKey(rawKey: string): string | null {
  if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(rawKey)) {
    return null;
  }
  return rawKey;
}
