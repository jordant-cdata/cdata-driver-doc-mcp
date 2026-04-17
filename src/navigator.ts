import type { Edition, DocIndex, NavPage } from './types.js';
import { YEAR_CODES, YEAR_FALLBACK_ORDER } from './codes.js';
import { fetchHtml } from './fetcher.js';
import { parseNavSidebar } from './parser.js';

const NAV_TTL_MS = 10 * 60 * 1000;
const indexCache = new Map<string, DocIndex>();
const resolvedYears = new Map<string, string>();

export function buildBaseUrl(datasourceCode: string, yearLetter: string, edition: Edition): string {
  return `https://cdn.cdata.com/help/${datasourceCode}${yearLetter}/${edition}/`;
}

export async function resolveDocUrl(
  datasourceCode: string,
  edition: Edition,
  preferredYear?: string,
): Promise<{ baseUrl: string; yearLetter: string } | null> {
  const cacheKey = `${datasourceCode}_${edition}`;

  let yearsToTry: string[];
  if (preferredYear) {
    const letter = YEAR_CODES[preferredYear] ?? preferredYear;
    yearsToTry = [letter, ...YEAR_FALLBACK_ORDER.filter(y => y !== letter)];
  } else {
    const cached = resolvedYears.get(cacheKey);
    if (cached) {
      return { baseUrl: buildBaseUrl(datasourceCode, cached, edition), yearLetter: cached };
    }
    yearsToTry = YEAR_FALLBACK_ORDER;
  }

  for (const yearLetter of yearsToTry) {
    const baseUrl = buildBaseUrl(datasourceCode, yearLetter, edition);
    const html = await fetchHtml(baseUrl + 'default.htm');
    if (html !== null) {
      resolvedYears.set(cacheKey, yearLetter);
      return { baseUrl, yearLetter };
    }
  }

  return null;
}

export async function buildNavIndex(
  datasourceCode: string,
  edition: Edition,
  preferredYear?: string,
): Promise<DocIndex | null> {
  const resolved = await resolveDocUrl(datasourceCode, edition, preferredYear);
  if (!resolved) return null;

  const { baseUrl, yearLetter } = resolved;
  const cacheKey = `${datasourceCode}_${edition}_${yearLetter}`;

  const cached = indexCache.get(cacheKey);
  if (cached && Date.now() - cached.indexedAt < NAV_TTL_MS) {
    return cached;
  }

  const html = await fetchHtml(baseUrl + 'default.htm');
  if (!html) return null;

  const pages = parseNavSidebar(html, baseUrl);

  const index: DocIndex = {
    datasourceCode,
    edition,
    yearLetter,
    baseUrl,
    pages,
    indexedAt: Date.now(),
  };

  indexCache.set(cacheKey, index);
  return index;
}

export function findRelevantPages(index: DocIndex, query: string, maxResults = 5): NavPage[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return index.pages.slice(0, maxResults);

  const scored = index.pages.map(page => {
    const haystack = (page.title + ' ' + page.href + ' ' + page.section).toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (haystack.includes(term)) score++;
      if (page.title.toLowerCase().includes(term)) score++;
    }
    return { page, score };
  });

  return scored
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults)
    .map(s => s.page);
}
