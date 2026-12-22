import { useState } from 'react';
import { Link } from 'react-router-dom';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { EmptyState } from '@/components/ui/EmptyState';
import { useBusySession } from '@/hooks/useBusySession';
import type { KanjiCard } from '@/types/kanji';
import type { KanjiPromptSetting } from '@/types/user';
import { shouldRequeue } from '@/utils/srs';
import type { Quality } from '@/types/api';
import { WritingCard, type PromptKind } from './WritingCard';

interface QueueItem {
  card: KanjiCard;
  prompt: PromptKind;
  requeued: boolean;
}

/** BR-197: kiểu đề theo cài đặt, hoặc ngẫu nhiên từng chữ. */
function pickPrompt(setting: KanjiPromptSetting): PromptKind {
  if (setting !== 'random') return setting;
  return Math.random() < 0.5 ? 'han_viet' : 'meaning';
}

/**
 * Phiên viết: chữ đến hạn trước, rồi chữ mới. Danh sách chỉ đọc một lần khi bắt đầu. Chữ chấm
 * Quên quay lại cuối phiên một lần, giống thẻ từ vựng.
 */
export function WritingSession({ cards, promptSetting }: { cards: KanjiCard[]; promptSetting: KanjiPromptSetting }) {
  const [queue, setQueue] = useState<QueueItem[]>(() =>
    cards.map((card) => ({ card, prompt: pickPrompt(promptSetting), requeued: false })),
  );
  const [turn, setTurn] = useState(0);
  const current = queue[0];
  useBusySession(current !== undefined);

  if (!current) {
    return (
      <EmptyState
        mark="済"
        title="Xong phiên viết"
        description={`Bạn đã viết ${cards.length} chữ.`}
        action={
          <Link to="/" className={buttonClasses()}>
            Về Hôm nay
          </Link>
        }
      />
    );
  }

  const next = (quality: number) => {
    setQueue(([first, ...rest]) =>
      first && shouldRequeue(quality as Quality) && !first.requeued ? [...rest, { ...first, requeued: true }] : rest,
    );
    setTurn((t) => t + 1);
  };

  return (
    <>
      <p className="mb-3 text-sm tabular-nums text-ink-muted">
        Còn {queue.length} chữ{current.requeued && ' · chữ này quay lại vì lần trước chưa đúng'}
      </p>
      <WritingCard key={turn} card={current.card} prompt={current.prompt} onNext={next} />
    </>
  );
}
