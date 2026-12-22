import { useKanjiDueCount } from '@/hooks/queries/useKanji';
import { useDueReviews } from '@/hooks/queries/useReviews';
import { cn } from '@/utils/cn';

interface BadgeProps {
  className?: string;
}

function Count({ total, label, className }: BadgeProps & { total: number; label: string }) {
  if (total === 0) return null;
  return (
    <span
      aria-label={`${total} ${label}`}
      className={cn(
        'inline-flex h-[18px] min-w-[18px] items-center justify-center bg-son px-1 text-[11px] font-semibold tabular-nums leading-none text-on-son',
        className,
      )}
    >
      {total > 99 ? '99+' : total}
    </span>
  );
}

function ReviewBadge({ className }: BadgeProps) {
  const { data } = useDueReviews();
  return <Count total={data?.total ?? 0} label="thẻ cần ôn" className={className} />;
}

function WritingBadge({ className }: BadgeProps) {
  const { data } = useKanjiDueCount();
  return <Count total={data?.total ?? 0} label="chữ cần viết" className={className} />;
}

/** Số thẻ cần ôn hoặc chữ cần viết trong ô vuông son nhỏ. Không hiện khi bằng 0 hoặc chưa tải xong. */
export function DueBadge({ kind, className }: BadgeProps & { kind: 'review' | 'writing' }) {
  return kind === 'writing' ? <WritingBadge className={className} /> : <ReviewBadge className={className} />;
}
