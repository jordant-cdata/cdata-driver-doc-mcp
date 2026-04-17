import * as cheerio from 'cheerio';
import type { NavPage, ParsedContent } from './types.js';

const SECTION_HEADINGS = new Set([
  'h1', 'h2', 'h3', 'h4', 'strong', 'b',
]);

export function parseNavSidebar(html: string, baseUrl: string): NavPage[] {
  const $ = cheerio.load(html);
  const pages: NavPage[] = [];
  let currentSection = 'Overview';

  $('*').each((_, el) => {
    const tag = (el as { tagName?: string }).tagName?.toLowerCase();
    if (!tag) return;

    if (SECTION_HEADINGS.has(tag)) {
      const text = $(el).text().trim();
      // Only treat as section heading if it's not wrapped in an <a> and has meaningful text
      if (text && !$(el).closest('a').length && text.length < 80) {
        currentSection = text;
      }
      return;
    }

    if (tag === 'a') {
      const href = $(el).attr('href');
      const title = $(el).text().trim();
      if (!href || !title) return;
      if (href.startsWith('http') || href.startsWith('#') || href.startsWith('mailto:')) return;
      if (!href.endsWith('.htm') && !href.endsWith('.html')) return;

      pages.push({
        href,
        title,
        section: currentSection,
        fullUrl: baseUrl + href,
      });
    }
  });

  // Deduplicate by href
  const seen = new Set<string>();
  return pages.filter(p => {
    if (seen.has(p.href)) return false;
    seen.add(p.href);
    return true;
  });
}

export function parsePageContent(html: string): ParsedContent {
  const $ = cheerio.load(html);

  const title = $('title').text().trim() || $('h1').first().text().trim() || '';

  // Remove non-content elements
  $('script, style, noscript, iframe, form').remove();
  $('head').remove();

  // Convert tables to readable key: value text
  $('table').each((_, table) => {
    const rows: string[] = [];
    $(table).find('tr').each((_, tr) => {
      const cells = $(tr).find('td, th').map((_, td) => $(td).text().trim()).get();
      if (cells.length > 0) {
        rows.push(cells.join(': '));
      }
    });
    $(table).replaceWith(rows.join('\n'));
  });

  // Convert list items to lines
  $('li').each((_, li) => {
    $(li).prepend('• ');
  });

  const rawText = $('body').text();

  const cleaned = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { title, plainText: cleaned };
}
