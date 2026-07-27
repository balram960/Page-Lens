import { fetchWithTimeout, parseHtml, computeScore, FetchTimeoutError, ParseError } from './parser';
import type { AuditReport, AuditRecord } from './types';
import { supabase } from './supabase';

export type AuditErrorCode = 'timeout' | 'network' | 'parse' | 'empty' | 'http' | 'unknown';

export class AuditError extends Error {
  code: AuditErrorCode;
  constructor(code: AuditErrorCode, message: string) {
    super(message);
    this.name = 'AuditError';
    this.code = code;
  }
}

export async function runAudit(url: string, timeoutMs = 8000): Promise<AuditReport> {
  let res: Response;
  try {
    res = await fetchWithTimeout(url, timeoutMs);
  } catch (err) {
    if (err instanceof FetchTimeoutError) {
      throw new AuditError('timeout', err.message);
    }
    if (err instanceof TypeError) {
      throw new AuditError('network', `Could not reach ${url}. Check the address or your connection.`);
    }
    throw new AuditError('unknown', err instanceof Error ? err.message : 'Unknown fetch failure');
  }

  if (!res.ok) {
    throw new AuditError('http', `Server responded with HTTP ${res.status} ${res.statusText}`.trim());
  }

  const html = await res.text();
  if (!html || html.trim() === '') {
    throw new AuditError('empty', 'The page returned an empty document.');
  }

  const { metrics, issues } = parseHtml(html, url);
  const score = computeScore(issues);

  return {
    url,
    fetchedAt: new Date().toISOString(),
    loadTimeMs: 0,
    score,
    metrics,
    issues,
    htmlBytes: html.length,
  };
}

export async function saveAudit(report: AuditReport): Promise<AuditRecord | null> {
  const { data, error } = await supabase
    .from('audits')
    .insert({ url: report.url, score: report.score, report })
    .select('id, url, score, report, created_at')
    .maybeSingle();

  if (error) {
    console.warn('Failed to persist audit:', error.message);
    return null;
  }
  return data as AuditRecord | null;
}

export async function listAudits(limit = 20): Promise<AuditRecord[]> {
  const { data, error } = await supabase
    .from('audits')
    .select('id, url, score, report, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.warn('Failed to load audit history:', error.message);
    return [];
  }
  return (data ?? []) as AuditRecord[];
}
