export type IssueSeverity = 'error' | 'warning' | 'info';

export interface SeoIssue {
  id: string;
  severity: IssueSeverity;
  rule: string;
  message: string;
}

export interface AuditMetrics {
  title: string;
  titleLength: number;
  description: string;
  descriptionLength: number;
  h1Count: number;
  h2Count: number;
  imageCount: number;
  imagesWithoutAlt: number;
  linkCount: number;
  internalLinks: number;
  externalLinks: number;
  wordCount: number;
  hasViewport: boolean;
  hasCharset: boolean;
  hasLang: boolean;
  lang: string;
  hasOpenGraph: boolean;
  hasCanonical: boolean;
  hasFavicon: boolean;
  hasStructuredData: boolean;
}

export interface AuditReport {
  url: string;
  fetchedAt: string;
  loadTimeMs: number;
  score: number;
  metrics: AuditMetrics;
  issues: SeoIssue[];
  htmlBytes: number;
}

export interface AuditRecord {
  id: string;
  url: string;
  score: number;
  report: AuditReport;
  created_at: string;
}
