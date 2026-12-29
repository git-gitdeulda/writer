import { computeWritingStats } from '../utils/textStats';

interface StatsPaneProps {
  content: string;
}

export function StatsPane({ content }: StatsPaneProps) {
  const stats = computeWritingStats(content);

  return (
    <div className="p-4 text-sm text-zinc-700 dark:text-zinc-300">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-3">
          Statistics
        </h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">글자 수 (공백 포함)</span>
            <span className="font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
              {stats.charsWithSpaces.toLocaleString()}자
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">글자 수 (공백 제외)</span>
            <span className="font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
              {stats.charsWithoutSpaces.toLocaleString()}자
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">단어 수</span>
            <span className="font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
              {stats.words.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <span className="text-zinc-500 dark:text-zinc-400">200자 원고지</span>
            <span className="font-semibold tabular-nums text-[#997f1a] dark:text-[#dfc369]">
              {stats.wongojiPages.toLocaleString()}매
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
