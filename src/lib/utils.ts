import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Extracts a human-readable message from an API/axios error.
 * The backend error envelope is { success:false, message, error:{code,message,requestId} },
 * but older endpoints may return `error` as a plain string — handle both.
 * Never returns an object, so it is safe to render in JSX/toasts.
 */
export function apiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  const err = error as {
    response?: { data?: unknown };
    message?: unknown;
  } | null | undefined;
  const fromPayload = payloadErrorMessage(err?.response?.data, '');
  if (fromPayload) return fromPayload;
  return typeof err?.message === 'string' && err.message.trim() ? err.message : fallback;
}

/**
 * Same extraction for a raw response payload (not wrapped in an axios error):
 * handles { message } and { error: "..." } or { error: { message } }.
 */
export function payloadErrorMessage(payload: unknown, fallback = 'Something went wrong'): string {
  const p = payload as { message?: unknown; error?: unknown } | null | undefined;
  const rawError = p?.error;
  const candidates: unknown[] = [
    p?.message,
    typeof rawError === 'string' ? rawError : (rawError as { message?: unknown } | null | undefined)?.message,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c;
  }
  return fallback;
}

export function formatMoney(amount: number | string | undefined): string {
  const num = Number(amount ?? 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

const IMAGE_EXT_RE = /\.(avif|webp|png|jpe?g|gif|bmp|svgz?|ico|tif{1,2})(?:[?#].*)?$/i;

/**
 * Accepts only image URLs (or image-only storage references). Used to keep
 * the admin on image formats only — jpg/png/jpeg/webp/avif/gif/svg/bmp/
 * tiff/ico and the app's own /api/upload/file proxy paths. Rejects PDFs,
 * videos, archives and any other file type.
 */
export function isImageUrl(value: string | undefined | null): boolean {
  const raw = String(value ?? '').trim();
  if (!raw) return false;
  if (raw.startsWith('data:image/')) return true;
  if (raw.startsWith('/api/upload/file/')) return true;
  if (raw.startsWith('uploads/')) return true;
  if (raw.startsWith('/uploads/')) return true;
  if (/^https?:\/\//i.test(raw)) {
    return IMAGE_EXT_RE.test(raw);
  }
  return false;
}
