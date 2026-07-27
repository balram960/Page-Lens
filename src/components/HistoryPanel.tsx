import { History, ExternalLink } from 'lucide-react';
import type { AuditRecord } from '@/lib/types';

interface Props {
  items: AuditRecord[];
  onPick: (url: string) => void;
}

function scoreColor(score: number): string {
  if (score >= 80) return 'text-emerald-300';
  if (score >= 50) return 'text-amber-300';
  return 'text-rose-300';
}

export function HistoryPanel({ items, onPick }: Props) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
      <h2 className="mb-4 inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-400">
        <History className="h-4 w-4" /> Recent audits
      </h2>
      <ul className="divide-y divide-slate-800/70">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onPick(item.url)}
              className="flex w-full items-center gap-3 py-3 text-left transition hover:bg-slate-800/40"
            >
              <span className={`w-10 shrink-0 text-right text-lg font-semibold ${scoreColor(item.score)}`}>
                {item.score}
              </span>
              <span className="flex-1 truncate text-sm text-slate-200" title={item.url}>
                {item.url}
              </span>
              <span className="shrink-0 text-xs text-slate-500">
                {new Date(item.created_at).toLocaleString()}
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-slate-600" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
