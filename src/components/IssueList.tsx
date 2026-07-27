import { AlertTriangle, Info, XCircle } from 'lucide-react';
import type { SeoIssue, IssueSeverity } from '@/lib/types';

const SEV: Record<IssueSeverity, { icon: typeof AlertTriangle; color: string; bg: string; label: string }> = {
  error: { icon: XCircle, color: 'text-rose-300', bg: 'bg-rose-500/10 ring-rose-500/30', label: 'Error' },
  warning: { icon: AlertTriangle, color: 'text-amber-300', bg: 'bg-amber-500/10 ring-amber-500/30', label: 'Warning' },
  info: { icon: Info, color: 'text-sky-300', bg: 'bg-sky-500/10 ring-sky-500/30', label: 'Info' },
};

export function IssueList({ issues }: { issues: SeoIssue[] }) {
  if (issues.length === 0) {
    return (
      <div className="animate-fade-in rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-6 text-center">
        <p className="font-medium text-emerald-200">No issues detected</p>
        <p className="mt-1 text-sm text-emerald-300/70">This page met all the metadata and structure checks.</p>
      </div>
    );
  }

  const order: IssueSeverity[] = ['error', 'warning', 'info'];
  const sorted = [...issues].sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));

  return (
    <div className="animate-fade-in">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
        Issues found ({issues.length})
      </h2>
      <ul className="space-y-2">
        {sorted.map((issue) => {
          const s = SEV[issue.severity];
          const Icon = s.icon;
          return (
            <li
              key={issue.id}
              className={`flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4 ring-1 ${s.bg}`}
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${s.color}`} />
              <div>
                <p className="text-sm font-medium text-slate-100">{issue.message}</p>
                <p className="mt-0.5 font-mono text-xs text-slate-500">
                  {s.label} · {issue.rule}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
