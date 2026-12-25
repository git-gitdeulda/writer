import { computeWritingStats } from '../utils/textStats';

interface StatsPaneProps {
  content: string;
  goalChars: number;
  onGoalChange: (goal: number) => void;
  fontOffset: number;
  onFontOffsetChange: (offset: number) => void;
}

export function StatsPane({
  content,
  goalChars,
  onGoalChange,
  fontOffset,
  onFontOffsetChange,
}: StatsPaneProps) {
  const stats = computeWritingStats(content);
  const progress = goalChars > 0 ? Math.min(100, Math.round((stats.charsWithSpaces / goalChars) * 100)) : 0;

  return (
    <div className="p-4 space-y-6 text-sm text-zinc-700 dark:text-zinc-300">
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

      <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            Writing Goal
          </span>
          <span className="text-xs font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
            {progress}%
          </span>
        </div>
        <div className="w-full h-2 bg-[#eae8e1] dark:bg-[#1c1d20] rounded-full overflow-hidden mb-3">
          <div
            className="h-full bg-[#d4af37] dark:bg-[#dfc369] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <label className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>목표 글자 수</span>
          <input
            type="number"
            min={100}
            step={500}
            value={goalChars}
            onChange={(e) => onGoalChange(Math.max(0, Number(e.target.value)))}
            className="w-24 px-2 py-1 text-right rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </label>
      </div>

      <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            Font Size
          </span>
          <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
            {fontOffset > 0 ? `+${fontOffset}` : fontOffset}px
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onFontOffsetChange(Math.max(-2, fontOffset - 1))}
            disabled={fontOffset <= -2}
            className="flex-1 py-1.5 rounded border border-zinc-200 dark:border-zinc-700 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
          >
            A-
          </button>
          <button
            onClick={() => onFontOffsetChange(0)}
            className="px-2.5 py-1.5 rounded border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            Reset
          </button>
          <button
            onClick={() => onFontOffsetChange(Math.min(5, fontOffset + 1))}
            disabled={fontOffset >= 5}
            className="flex-1 py-1.5 rounded border border-zinc-200 dark:border-zinc-700 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
          >
            A+
          </button>
        </div>
      </div>
    </div>
  );
}
