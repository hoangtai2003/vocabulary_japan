import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useListeningToday } from '@/hooks/queries/useListening';

/** Thẻ "Nghe hôm nay": số từ cần ôn nghe và số từ mới (FR-091). */
export function ListeningCard() {
  const { data, isPending, refetch } = useListeningToday();
  const box = 'flex min-h-16 items-center gap-4 rounded-[var(--radius-card)] border bg-surface px-4 py-3';

  if (isPending) {
    return (
      <div className={`${box} border-rule`}>
        <Skeleton className="h-5 w-48" />
      </div>
    );
  }
  if (!data) {
    return (
      <div role="alert" className={`${box} justify-between border-rule`}>
        <p className="text-sm text-ink-muted">Chưa tải được phần nghe hôm nay.</p>
        <Button size="sm" variant="secondary" onClick={() => void refetch()}>
          Thử lại
        </Button>
      </div>
    );
  }

  const hasQuestions = data.questions.length > 0;
  const done = data.empty_reason === 'done';
  return (
    <Link to="/luyen-nghe" className={`${box} group border-rule-strong hover:border-ink`}>
      <span
        aria-hidden="true"
        className={`size-2.5 shrink-0 ${hasQuestions ? 'bg-son' : done ? 'bg-moss' : 'border border-rule-strong'}`}
      />
      <span className="flex-1">
        <span className="block font-semibold">Nghe hôm nay</span>
        <span className="block text-sm tabular-nums text-ink-muted">
          {hasQuestions
            ? `${data.due_total} từ cần ôn · ${data.new_total} từ mới`
            : done
              ? 'Bạn đã luyện nghe xong.'
              : 'Chưa có từ nào để luyện nghe.'}
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-5 text-ink-muted transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}
