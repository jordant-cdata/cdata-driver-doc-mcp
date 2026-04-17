# peppy-pebble

MCP server that fetches and parses CData driver documentation from `https://cdn.cdata.com/help/` to answer questions about connection parameters, requirements, capabilities, and limitations across drivers and editions.

## Architecture

- `src/index.ts` — MCP server entry point (stdio transport)
- `src/tools.ts` — 4 tools: `list_datasources`, `get_doc_index`, `get_doc_page`, `search_doc_pages`
- `src/navigator.ts` — URL resolution with year fallback (M→K→J→I→N), nav index caching
- `src/fetcher.ts` — HTTP fetch with 30-min in-memory LRU cache and redirect detection
- `src/parser.ts` — cheerio-based HTML → clean text and nav sidebar extraction
- `src/codes.ts` — 37 known datasource codes, year letters, edition list
- `src/types.ts` — shared TypeScript interfaces

## Build & run

```bash
npm install
npm run build
node dist/index.js
```

## Publishing safety rules

This repository is public. Before committing, ensure:

- **No secrets** — no API keys, tokens, passwords, or credentials anywhere in source files or config
- **No internal URLs** — only `cdn.cdata.com` public documentation URLs are permitted
- **No personal data** — no email addresses, names, or account identifiers in source files
- **`.claude/settings.local.json` is gitignored** — this file contains local IDE permissions and must never be committed
- **`node_modules/` and `dist/` are gitignored** — never commit generated or installed files
- **No `.env` files** — this project requires no environment variables; if that changes, add `.env` to `.gitignore` and document required vars by name only (never their values)
