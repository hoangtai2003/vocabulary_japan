import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Seal } from '@/components/ui/Seal';
import { useBusySession } from '@/hooks/useBusySession';
import type { ListeningQuestion, ListeningResult } from '@/types/listening';
import { shouldRequeue } from '@/utils/srs';
import { ListeningCard } from './ListeningCard';

interface QueueItem {
  question: ListeningQuestion;
  requeued: boolean;
}

/** Phiên luyện nghe. Câu sai quay lại cuối phiên một lần, giống thẻ từ vựng và viết chữ. */
export function ListeningSession({
  questions,
  onRestart,
}: {
  questions: ListeningQuestion[];
  onRestart: () => void;
}) {
  const [queue, setQueue] = useState<QueueItem[]>(() => questions.map((question) => ({ question, requeued: false })));
  const [results, setResults] = useState<ListeningResult[]>([]);
  const [turn, setTurn] = useState(0);
  const current = queue[0];
  useBusySession(current !== undefined);

  if (!current) {
    const correct = results.filter((r) => r.is_correct).length;
    const scheduled = new Set(results.map((r) => r.word.id)).size;
    return (
      <section aria-labelledby="listening-summary" className="flex animate-page-in flex-col gap-6">
        <div className="flex items-center gap-4">
          <Seal char="済" size="lg" className="animate-stamp" />
          <div>
            <h2 id="listening-summary" className="text-[22px]">
              Xong lượt nghe
            </h2>
            <p className="tabular-nums text-ink-muted">
              Đúng {correct}/{results.length} câu. {scheduled} từ đã vào lịch ôn nghe.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link to="/" className={buttonClasses({ size: 'lg', className: 'sm:flex-1' })}>
            Về Hôm nay
          </Link>
          <Button variant="secondary" size="lg" className="sm:flex-1" onClick={onRestart}>
            Xem còn từ nào không
          </Button>
        </div>
      </section>
    );
  }

  const next = (result: ListeningResult | null) => {
    if (result) setResults((all) => [...all, result]);
    setQueue(([first, ...rest]) => {
      if (!first || first.requeued || !result || !shouldRequeue(result.quality)) return rest;
      const question = { ...first.question, kind: result.next_kind, is_new: false };
      return [...rest, { question, requeued: true }];
    });
    setTurn((t) => t + 1);
  };

  const total = turn + queue.length;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <ProgressBar value={turn} max={total} label="Tiến độ lượt nghe" valueText={`Câu ${turn + 1} trên ${total}`} />
        <p className="shrink-0 text-sm tabular-nums text-ink-muted">
          Câu {turn + 1}/{total}
        </p>
      </div>
      <ListeningCard key={turn} question={current.question} requeued={current.requeued} onNext={next} />
    </div>
  );
}
