import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useOpenAttempts } from '@/hooks/queries/useExams';
import { MODE_LABELS } from '@/utils/examFormat';

/**
 * Thẻ "Làm tiếp" cho người không còn quyền luyện đề nhưng còn lượt dở (BR-229): đây là lối vào duy
 * nhất của họ. Không có lượt nào, đang tải hoặc lỗi thì không hiện gì.
 */
export function ResumeCards() {
  const { data } = useOpenAttempts();
  if (!data || data.length === 0) return null;
  return (
    <section aria-labelledby="resume-title">
      <h2 id="resume-title" className="mb-2 text-xl">
        Bài đang làm dở
      </h2>
      <ul className="flex flex-col gap-2">
        {data.map((attempt) => (
          <li key={attempt.attempt_id}>
            <Link
              to={`/de-thi/lam/${attempt.attempt_id}`}
              className="group flex min-h-16 items-center gap-4 rounded-[var(--radius-card)] border border-rule-strong bg-surface px-4 py-3 hover:border-ink"
            >
              <span aria-hidden="true" className="size-2.5 shrink-0 bg-son" />
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold">{attempt.exam_title ?? attempt.scope_label}</span>
                <span className="block text-sm text-ink-muted">
                  {MODE_LABELS[attempt.mode]}
                  {attempt.exam_title && ` · ${attempt.scope_label}`}
                </span>
              </span>
              <span className="shrink-0 text-sm font-semibold">Làm tiếp</span>
              <ChevronRight
                aria-hidden="true"
                className="size-5 text-ink-muted transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
