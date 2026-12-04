import { API_BASE } from '../api/client';

/** Absolute URL for a stored file: full URLs pass through, "/uploads/…" paths go to our API. */
export function mediaUri(raw) {
  if (!raw) return null;
  if (/^(https?:|data:|blob:|file:)/i.test(raw)) return raw;
  return `${API_BASE}${raw.startsWith('/') ? raw : `/${raw}`}`;
}

/** Poster URL from our API (relative) or Elixir (absolute). */
export function orphanPosterUri(orphan) {
  return mediaUri(orphan?.posterUrl);
}
