import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { DATASOURCE_CODES, EDITIONS, resolveDatasourceCode } from './codes.js';
import { buildNavIndex, findRelevantPages } from './navigator.js';
import { fetchHtml } from './fetcher.js';
import { parsePageContent } from './parser.js';
import type { Edition } from './types.js';

export const tools: Tool[] = [
  {
    name: 'list_datasources',
    description:
      'List all known CData datasource codes and their names. Use this to find the correct 2-letter code before calling other tools.',
    inputSchema: {
      type: 'object',
      properties: {
        filter: {
          type: 'string',
          description: 'Optional substring to filter datasource names (case-insensitive)',
        },
      },
    },
  },
  {
    name: 'get_doc_index',
    description:
      'Fetch the navigation index for a CData driver. Returns all available documentation pages organized by section. Call this first to discover what pages exist before calling get_doc_page.',
    inputSchema: {
      type: 'object',
      properties: {
        datasource: {
          type: 'string',
          description: '2-letter datasource code (e.g. "CK") or name (e.g. "Couchbase")',
        },
        edition: {
          type: 'string',
          enum: EDITIONS,
          description: 'Driver edition. Defaults to "jdbc".',
        },
        year: {
          type: 'string',
          description: 'Optional year like "2025" or "2024". Defaults to latest available.',
        },
      },
      required: ['datasource'],
    },
  },
  {
    name: 'get_doc_page',
    description:
      'Fetch and return the content of a specific CData documentation page. Use get_doc_index first to discover available page slugs.',
    inputSchema: {
      type: 'object',
      properties: {
        datasource: {
          type: 'string',
          description: '2-letter datasource code or name',
        },
        edition: {
          type: 'string',
          enum: EDITIONS,
          description: 'Driver edition. Defaults to "jdbc".',
        },
        page: {
          type: 'string',
          description:
            'Page filename slug, e.g. "pg_startedintro.htm" or "RSBCouchbase_p_Server.htm". Use "default.htm" for the overview page.',
        },
        year: {
          type: 'string',
          description: 'Optional year like "2025". Defaults to latest available.',
        },
      },
      required: ['datasource', 'page'],
    },
  },
  {
    name: 'search_doc_pages',
    description:
      'Search documentation pages for a keyword or topic. Fetches and returns content from the top matching pages. Best for answering specific questions like "what is the AuthScheme property?" or "how do I configure SSL?".',
    inputSchema: {
      type: 'object',
      properties: {
        datasource: {
          type: 'string',
          description: '2-letter datasource code or name',
        },
        edition: {
          type: 'string',
          enum: EDITIONS,
          description: 'Driver edition. Defaults to "jdbc".',
        },
        query: {
          type: 'string',
          description: 'Search term, property name, or question',
        },
        year: {
          type: 'string',
          description: 'Optional year like "2025". Defaults to latest available.',
        },
        maxPages: {
          type: 'number',
          description: 'Maximum number of pages to fetch (1-5, default 3)',
        },
      },
      required: ['datasource', 'query'],
    },
  },
];

type ToolArgs = Record<string, unknown>;

function resolveEdition(raw: unknown): Edition {
  if (typeof raw === 'string' && EDITIONS.includes(raw as Edition)) return raw as Edition;
  return 'jdbc';
}

function resolveYear(raw: unknown): string | undefined {
  return typeof raw === 'string' ? raw : undefined;
}

function textResult(text: string) {
  return { content: [{ type: 'text' as const, text }] };
}

export async function handleToolCall(name: string, args: ToolArgs) {
  switch (name) {
    case 'list_datasources': {
      const filter = typeof args.filter === 'string' ? args.filter.toLowerCase() : '';
      const entries = Object.entries(DATASOURCE_CODES)
        .filter(([code, info]) =>
          !filter || code.toLowerCase().includes(filter) || info.name.toLowerCase().includes(filter),
        )
        .sort((a, b) => a[1].name.localeCompare(b[1].name));

      const lines = entries.map(([code, info]) => `${code}  ${info.name}`);
      const header = `Known CData datasource codes (${lines.length}):\n\nCode  Name\n----  ----`;
      return textResult(header + '\n' + lines.join('\n'));
    }

    case 'get_doc_index': {
      const rawCode = args.datasource as string;
      const code = resolveDatasourceCode(rawCode);
      if (!code) {
        return textResult(`Unknown datasource: "${rawCode}". Use list_datasources to find valid codes.`);
      }
      const edition = resolveEdition(args.edition);
      const year = resolveYear(args.year);

      const index = await buildNavIndex(code, edition, year);
      if (!index) {
        return textResult(
          `Could not fetch documentation for ${code} (${edition}). The driver/edition combination may not exist.`,
        );
      }

      const dsName = DATASOURCE_CODES[code]?.name ?? code;
      const lines: string[] = [
        `# ${dsName} ${edition.toUpperCase()} Driver Documentation Index`,
        `Year: ${index.yearLetter} | Base URL: ${index.baseUrl}`,
        `Total pages: ${index.pages.length}`,
        '',
      ];

      let currentSection = '';
      for (const page of index.pages) {
        if (page.section !== currentSection) {
          currentSection = page.section;
          lines.push(`\n## ${currentSection}`);
        }
        lines.push(`  ${page.href}  —  ${page.title}`);
      }

      return textResult(lines.join('\n'));
    }

    case 'get_doc_page': {
      const rawCode = args.datasource as string;
      const code = resolveDatasourceCode(rawCode);
      if (!code) {
        return textResult(`Unknown datasource: "${rawCode}". Use list_datasources to find valid codes.`);
      }
      const edition = resolveEdition(args.edition);
      const year = resolveYear(args.year);
      const pageSlug = args.page as string;

      const index = await buildNavIndex(code, edition, year);
      if (!index) {
        return textResult(
          `Could not resolve documentation URL for ${code} (${edition}).`,
        );
      }

      const url = index.baseUrl + pageSlug;
      const html = await fetchHtml(url);
      if (!html) {
        return textResult(`Page not found: ${url}`);
      }

      const parsed = parsePageContent(html);
      const dsName = DATASOURCE_CODES[code]?.name ?? code;
      const header = `# ${parsed.title || pageSlug}\nDriver: ${dsName} ${edition.toUpperCase()} | URL: ${url}\n\n`;
      return textResult(header + parsed.plainText);
    }

    case 'search_doc_pages': {
      const rawCode = args.datasource as string;
      const code = resolveDatasourceCode(rawCode);
      if (!code) {
        return textResult(`Unknown datasource: "${rawCode}". Use list_datasources to find valid codes.`);
      }
      const edition = resolveEdition(args.edition);
      const year = resolveYear(args.year);
      const query = args.query as string;
      const maxPages = Math.min(5, Math.max(1, typeof args.maxPages === 'number' ? args.maxPages : 3));

      const index = await buildNavIndex(code, edition, year);
      if (!index) {
        return textResult(`Could not fetch documentation for ${code} (${edition}).`);
      }

      const matches = findRelevantPages(index, query, maxPages);
      if (matches.length === 0) {
        return textResult(`No pages found matching "${query}" in ${code} ${edition.toUpperCase()} docs.`);
      }

      const dsName = DATASOURCE_CODES[code]?.name ?? code;
      const results: string[] = [
        `# Search results for "${query}" in ${dsName} ${edition.toUpperCase()}`,
        `Found ${matches.length} matching page(s).\n`,
      ];

      const fetched = await Promise.all(
        matches.map(async page => {
          const html = await fetchHtml(page.fullUrl);
          if (!html) return null;
          const parsed = parsePageContent(html);
          return { page, parsed };
        }),
      );

      for (const result of fetched) {
        if (!result) continue;
        results.push(`\n---\n## ${result.parsed.title || result.page.href}`);
        results.push(`Section: ${result.page.section} | URL: ${result.page.fullUrl}`);
        results.push('');
        results.push(result.parsed.plainText);
      }

      return textResult(results.join('\n'));
    }

    default:
      return textResult(`Unknown tool: ${name}`);
  }
}
