export type Edition = 'jdbc' | 'odbc' | 'ado' | 'xls' | 'py' | 'mcp' | 'rssis' | 'powerbi';

export interface NavPage {
  href: string;
  title: string;
  section: string;
  fullUrl: string;
}

export interface DocPage {
  url: string;
  title: string;
  content: string;
  fetchedAt: number;
}

export interface DocIndex {
  datasourceCode: string;
  edition: Edition;
  yearLetter: string;
  baseUrl: string;
  pages: NavPage[];
  indexedAt: number;
}

export interface ParsedContent {
  title: string;
  plainText: string;
}
