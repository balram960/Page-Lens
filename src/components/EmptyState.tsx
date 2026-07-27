import { Search, Sparkles } from 'lucide-react';

interface Props {
  onPick: (url: string) => void;
  disabled?: boolean;
}

const SUGGESTIONS = [
  'https://example.com',
  'https://news.ycombinator.com',
  'https://web.dev',
];

export function EmptyState({ onPick, disabled }: Props) {
  return (
    <div className="animate-fade-in flex flex-col items-center rounded-2xl border border-slate-800 bg-slate-900/40 px-6 py-16 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-2xl bg-sky-500/10 ring-1 ring-sky-400/20">
        <Search className="h-8 w-8 text-sky-300" />
      </div>
      <h2 className="mt-6 text-xl font-semibold text-slate-100">Audit any web page</h2>
      <p className="mt-2 max-w-md text-sm text-slate-400">
        Paste a URL above and PageLens will fetch the page, read its metadata, and report an SEO score with specific, fixable issues.
      </p>

      <div className="mt-8 w-full max-w-md">
        <p className="mb-3 inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-500">
          <Sparkles className="h-3.5 w-3.5" /> Try a sample
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={disabled}
              onClick={() => onPick(s)}
              className="rounded-full border border-slate-700 bg-slate-800/60 px-4 py-1.5 text-sm text-slate-300 transition hover:border-sky-400/50 hover:text-sky-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {s.replace('https://', '')}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
