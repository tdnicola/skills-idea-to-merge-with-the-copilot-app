export type Bookmark = { url: string; slug: string };

export const STORAGE_KEY = 'mona-bookmarks';
export const SEPARATOR = ' :: ';
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SLUG_PATTERN = /^mona-[0-9a-zA-Z]+$/;
const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:\/\//i;

/** Normalises user input to an absolute http(s) URL, or null if invalid. */
export function normalizeUrl(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  try {
    const url = new URL(SCHEME_PATTERN.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname) return null;
    const href = url.href;
    return url.pathname === '/' && !url.search && !url.hash ? href.replace(/\/$/, '') : href;
  } catch {
    return null;
  }
}

/** Generates a "mona-" slug with 4 base62 characters, unique among `taken`. */
export function generateSlug(
  taken: ReadonlySet<string> = new Set(),
  random: () => number = Math.random,
): string {
  let slug: string;
  do {
    let id = '';
    for (let i = 0; i < 4; i++) id += ALPHABET[Math.floor(random() * ALPHABET.length) % ALPHABET.length];
    slug = `mona-${id}`;
  } while (taken.has(slug));
  return slug;
}

export function formatBookmark(bookmark: Bookmark): string {
  return `${bookmark.url}${SEPARATOR}${bookmark.slug}`;
}

/**
 * Parses a raw localStorage value into valid bookmarks. Never throws:
 * malformed input yields an empty list, malformed entries are dropped, and
 * legacy bare-URL strings are migrated with freshly generated slugs.
 */
export function parseStoredBookmarks(raw: unknown): Bookmark[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const result: Bookmark[] = [];
  const slugs = new Set<string>();
  for (const entry of parsed) {
    let url: string | null = null;
    let slug: string | null = null;
    if (typeof entry === 'string') {
      url = normalizeUrl(entry);
    } else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      const candidate = entry as Record<string, unknown>;
      url = normalizeUrl(candidate.url);
      if (typeof candidate.slug === 'string' && SLUG_PATTERN.test(candidate.slug)) {
        slug = candidate.slug;
      }
    }
    if (!url) continue;
    if (typeof entry !== 'string' && (!slug || slugs.has(slug))) continue;
    if (!slug) slug = generateSlug(slugs);
    slugs.add(slug);
    result.push({ url, slug });
  }
  return result;
}

export function serializeBookmarks(bookmarks: Bookmark[]): string {
  return JSON.stringify(bookmarks.map(({ url, slug }) => ({ url, slug })));
}
