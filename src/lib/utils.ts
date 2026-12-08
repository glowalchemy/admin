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

function isPlainObjectValue(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * Deep-merge `override` onto `base` for form hydration.
 * `undefined` means "not provided" and keeps the base value; every other
 * value — including null, false, 0 and [] — is honoured. Plain objects merge
 * recursively so partially populated API sections never wipe sibling keys.
 */
export function deepMergeDefined<T>(base: T, override: unknown): T {
  if (override === undefined) return base;
  if (isPlainObjectValue(base) && isPlainObjectValue(override)) {
    const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const key of Object.keys(override)) {
      out[key] = deepMergeDefined(out[key], override[key]);
    }
    return out as T;
  }
  return override as T;
}

/** Structural equality for plain JSON-ish values (objects, arrays, primitives). */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  }
  if (isPlainObjectValue(a) && isPlainObjectValue(b)) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    return keysA.length === keysB.length && keysA.every((k) => deepEqual(a[k], b[k]));
  }
  return false;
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
