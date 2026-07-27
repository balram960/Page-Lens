import { useState, useCallback, useEffect } from 'react';
import { Search, Loader2, Globe, ShieldCheck, AlertTriangle, Info } from 'lucide-react';
import type { AuditReport } from '@/lib/types';
import { runAudit, saveAudit, listAudits, AuditError } from '@/lib/audit';
import type { AuditErrorCode } from '@/lib/audit';
import type { AuditRecord } from '@/lib/types';
import { MetricCard } from '@/components/MetricCard';
import { IssueList } from '@/components/IssueList';
import { EmptyState } from '@/components/EmptyState';
import { OfflineState } from '@/components/OfflineState';
import { ScoreRing } from '@/components/ScoreRing';
import { HistoryPanel } from '@/components/HistoryPanel';

type Status = 'idle' | 'loading' | 'success' | 'error';

function normalizeUrl(input: string): string {
  const v = input.trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  return `https://${v}`;
}

const ERROR_COPY: Record<AuditErrorCode, { title: string; body: string }> = {
  timeout: {
    title: 'The page took too long to respond',
    body: 'The site did not finish loading within the time limit. Try again, or audit a different URL.',
  },
  network: {
    title: 'Could not reach that page',
    body: 'The address may be misspelled, the site may be down, or your connection may have dropped.',
  },
  parse: {
    title: 'Could not read that page',
    body: 'The HTML returned by the site was malformed or empty, so the audit could not complete.',
  },
  empty: {
    title: 'That page returned no content',
    body: 'The server responded with an empty document, so there was nothing to audit.',
  },
  http: {
    title: 'The site refused the request',
    body: 'The server returned an error status. The page may be blocked, moved, or access-restricted.',
  },
  unknown: {
    title: 'Something went wrong',
    body: 'An unexpected error occurred while running the audit. Please try again.',
  },
};

export default function App() {
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [report, setReport] = useState<AuditReport | null>(null);
  const [error, setError] = useState<{ code: AuditErrorCode; message: string } | null>(null);
  const [history, setHistory] = useState<AuditRecord[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    listAudits(12).then(setHistory);
  }, []);

  const handleAudit = useCallback(async () => {
    const target = normalizeUrl(url);
    if (!target) return;
    setStatus('loading');
    setReport(null);
    setError(null);
    const start = performance.now();
    try {
      const r = await runAudit(target);
      r.loadTimeMs = Math.round(performance.now() - start);
      setReport(r);
      setStatus('success');
      const saved = await saveAudit(r);
      if (saved) setHistory((prev) => [saved, ...prev].slice(0, 12));
    } catch (err) {
      if (err instanceof AuditError) {
        setError({ code: err.code, message: err.message });
      } else {
        setError({ code: 'unknown', message: err instanceof Error ? err.message : 'Unknown error' });
      }
      setStatus('error');
    }
  }, [url]);

  const handlePick = useCallback((u: string) => {
    setUrl(u);
    setStatus('idle');
    setReport(null);
    setError(null);
  }, []);

  const showEmpty = status === 'idle' && !report && !error;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.18),_transparent_55%)]" />
        <header className="relative mx-auto max-w-5xl px-6 pt-16 pb-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-sky-500/15 ring-1 ring-sky-400/30">
              <ShieldCheck className="h-6 w-6 text-sky-300" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">PageLens</h1>
              <p className="text-sm text-slate-400">SEO & metadata audit for any web page</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAudit();
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex-1">
              <Globe className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Enter a URL, e.g. example.com/blog"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 py-3 pl-12 pr-4 text-base text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            <button
              type="submit"
              disabled={status === 'loading' || !isOnline}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-6 py-3 font-medium text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status === 'loading' ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Search className="h-5 w-5" />
              )}
              {status === 'loading' ? 'Auditing' : 'Run audit'}
            </button>
          </form>

          {!isOnline && (
            <div className="mt-4">
              <OfflineState />
            </div>
          )}
        </header>
      </div>

      <main className="mx-auto max-w-5xl px-6 pb-24">
        {showEmpty && <EmptyState onPick={handlePick} disabled={!isOnline} />}

        {status === 'error' && error && (
          <div className="animate-fade-in rounded-2xl border border-rose-500/30 bg-rose-950/40 p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-rose-300" />
              <div>
                <h2 className="text-lg font-semibold text-rose-100">{ERROR_COPY[error.code].title}</h2>
                <p className="mt-1 text-sm text-rose-200/80">{ERROR_COPY[error.code].body}</p>
                <p className="mt-3 font-mono text-xs text-rose-300/60">{error.message}</p>
              </div>
            </div>
          </div>
        )}

        {status === 'success' && report && (
          <div className="animate-fade-in space-y-8">
            <ReportHeader report={report} />
            <MetricGrid report={report} />
            <IssueList issues={report.issues} />
          </div>
        )}

        {history.length > 0 && (
          <div className="mt-12">
            <HistoryPanel items={history} onPick={handlePick} />
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800/60 py-6 text-center text-xs text-slate-500">
        PageLens runs audits client-side. Results are stored in your project database.
      </footer>
    </div>
  );
}

function ReportHeader({ report }: { report: AuditReport }) {
  const errorCount = report.issues.filter((i) => i.severity === 'error').length;
  const warnCount = report.issues.filter((i) => i.severity === 'warning').length;
  const infoCount = report.issues.filter((i) => i.severity === 'info').length;
  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-slate-800 bg-slate-900/50 p-6 sm:flex-row sm:items-center">
      <ScoreRing score={report.score} />
      <div className="flex-1">
        <p className="text-xs uppercase tracking-wider text-slate-500">Audited URL</p>
        <p className="mt-1 truncate font-medium text-slate-100" title={report.url}>
          {report.url}
        </p>
        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <span className="inline-flex items-center gap-1.5 text-rose-300">
            <AlertTriangle className="h-4 w-4" /> {errorCount} errors
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <AlertTriangle className="h-4 w-4" /> {warnCount} warnings
          </span>
          <span className="inline-flex items-center gap-1.5 text-sky-300">
            <Info className="h-4 w-4" /> {infoCount} info
          </span>
          <span className="text-slate-400">{report.loadTimeMs} ms</span>
          <span className="text-slate-400">{(report.htmlBytes / 1024).toFixed(1)} KB</span>
        </div>
      </div>
    </div>
  );
}

function MetricGrid({ report }: { report: AuditReport }) {
  const m = report.metrics;
  const cards = [
    { label: 'Title', value: m.title || '—', sub: `${m.titleLength} chars`, tone: m.titleLength >= 10 && m.titleLength <= 60 ? 'good' : 'warn' },
    { label: 'Description', value: m.description || '—', sub: `${m.descriptionLength} chars`, tone: m.descriptionLength > 0 && m.descriptionLength <= 160 ? 'good' : 'warn' },
    { label: 'Headings', value: `${m.h1Count} H1 · ${m.h2Count} H2`, sub: m.h1Count === 1 ? 'structure ok' : 'review needed', tone: m.h1Count === 1 ? 'good' : 'warn' },
    { label: 'Images', value: `${m.imageCount} total`, sub: m.imagesWithoutAlt > 0 ? `${m.imagesWithoutAlt} missing alt` : 'all have alt', tone: m.imagesWithoutAlt === 0 ? 'good' : 'warn' },
    { label: 'Links', value: `${m.linkCount} total`, sub: `${m.internalLinks} internal · ${m.externalLinks} external`, tone: 'neutral' },
    { label: 'Word count', value: `${m.wordCount}`, sub: m.wordCount >= 300 ? 'substantive' : 'thin content', tone: m.wordCount >= 300 ? 'good' : 'warn' },
    { label: 'Language', value: m.lang || '—', sub: m.hasLang ? 'declared' : 'missing', tone: m.hasLang ? 'good' : 'warn' },
    { label: 'Social', value: m.hasOpenGraph ? 'OpenGraph' : 'none', sub: m.hasCanonical ? 'canonical set' : 'no canonical', tone: m.hasOpenGraph ? 'good' : 'warn' },
  ] as const;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c, i) => (
        <MetricCard key={c.label} label={c.label} value={c.value} sub={c.sub} tone={c.tone} index={i} />
      ))}
    </div>
  );
}
