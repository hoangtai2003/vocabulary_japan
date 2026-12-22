import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/utils/cn';
import type { StatsOverview } from '@/types/api';

interface Stat {
  label: string;
  value: number;
  unit: string;
  note?: string;
}

const COLUMNS: Record<number, string> = { 2: '', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4', 5: 'md:grid-cols-5' };

/**
 * Hai chỉ số streak, rồi từ đã học và đã thuộc (chỉ khi có flashcard), từ đã luyện nghe (chỉ khi có
 * quyền luyện nghe).
 */
export function StatGrid({
  stats,
  showWords,
  showListening,
}: {
  stats: StatsOverview | undefined;
  showWords: boolean;
  showListening: boolean;
}) {
  const count = 2 + (showWords ? 2 : 0) + (showListening ? 1 : 0);
  const items: Stat[] | null = stats
    ? [
        { label: 'Streak hiện tại', value: stats.streak_days, unit: 'ngày' },
        { label: 'Streak dài nhất', value: stats.longest_streak, unit: 'ngày' },
        ...(showWords
          ? [
              { label: 'Từ đã học', value: stats.total_learned, unit: 'từ' },
              { label: 'Đã thuộc', value: stats.mastered, unit: 'từ', note: 'Khoảng ôn từ 21 ngày' },
            ]
          : []),
        ...(showListening ? [{ label: 'Đã luyện nghe', value: stats.listened, unit: 'từ' }] : []),
      ]
    : null;

  return (
    <dl className={cn('grid grid-cols-2 border-l border-t border-rule', COLUMNS[count])}>
      {(items ?? Array.from({ length: count }, () => null)).map((item, i) => (
        <div
          key={item?.label ?? i}
          className="flex flex-col gap-1 border-b border-r border-rule bg-surface px-4 py-3 last:odd:col-span-2 md:last:odd:col-span-1"
        >
          {item ? (
            <>
              <dt className="text-sm text-ink-muted">{item.label}</dt>
              <dd className="flex items-baseline gap-1.5">
                <span className="text-[32px] font-semibold leading-tight">{item.value}</span>
                <span className="text-sm text-ink-muted">{item.unit}</span>
              </dd>
              {item.note && <dd className="text-xs text-ink-muted">{item.note}</dd>}
            </>
          ) : (
            <>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-9 w-16" />
            </>
          )}
        </div>
      ))}
    </dl>
  );
}
