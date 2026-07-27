import type { ReactNode } from 'react';

export type MetricTone = 'good' | 'warn' | 'neutral';

const TONE: Record<MetricTone, { ring: string; dot: string; label: string }> = {
  good: { ring: 'border-emerald-500/30', dot: 'bg-emerald-400', label: 'text-emerald-300' },
  warn: { ring: 'border-amber-500/30', dot: 'bg-amber-400', label: 'text-amber-300' },
  neutral: { ring: 'border-slate-700', dot: 'bg-slate-400', label: 'text-slate-300' },
};

interface Props {
  label: string;
  value: ReactNode;
  sub: string;
  tone: MetricTone;
  index: number;
}

export function MetricCard({ label, value, sub, tone, index }: Props) {
  const t = TONE[tone];
  return (
    <div
      className={`animate-card-in rounded-2xl border ${t.ring} bg-slate-900/60 p-5 backdrop-blur transition-transform duration-200 hover:-translate-y-0.5`}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${t.dot}`} />
        <span className="text-xs uppercase tracking-wider text-slate-400">{label}</span>
      </div>
      <p className={`mt-3 truncate text-lg font-semibold ${t.label}`} title={typeof value === 'string' ? value : undefined}>
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{sub}</p>
    </div>
  );
}
