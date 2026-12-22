import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WritingSession } from '@/components/kanji/WritingSession';
import { StudySkeleton } from '@/components/study/StudySkeleton';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { useKanjiSession } from '@/hooks/queries/useKanji';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import type { KanjiSession } from '@/types/kanji';
import { formatNextReview } from '@/utils/format';

/** /viet-chu: luyện viết chữ Hán theo lịch ôn viết riêng (FR-079). */
export default function WritingPage() {
  useDocumentTitle('Viết chữ');
  const { user } = useAuth();
  const session = useKanjiSession();
  // Chụp lại phiên lúc bắt đầu, để việc tải lại dữ liệu không đổi hàng đợi đang viết.
  const [started, setStarted] = useState<KanjiSession | null>(null);
  if (!started && session.data) setStarted(session.data);

  if (session.isError && !started) {
    return (
      <>
        <h1 className="mb-6 text-[28px]">Viết chữ</h1>
        <ErrorState
          title="Chưa tải được chữ cần viết"
          onRetry={() => void session.refetch()}
          retrying={session.isRefetching}
        />
      </>
    );
  }
  if (!started || !user) return <StudySkeleton label="Đang chuẩn bị chữ cần viết" />;

  const cards = [...started.due, ...started.new_items];

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col">
      <h1 className="text-[28px]">Viết chữ</h1>
      <p className="mb-4 text-sm text-ink-muted">
        Cấp {started.level} · {started.due.length} chữ đến hạn · {started.new_items.length} chữ mới hôm nay
      </p>

      {cards.length === 0 ? (
        <EmptyState
          mark="閑"
          title="Chưa có chữ nào cần viết"
          description={
            started.next_due_at
              ? `Lần ôn tiếp theo: ${formatNextReview(started.next_due_at, new Date())}.`
              : `Cấp ${started.level} chưa có chữ để luyện viết. Chọn cấp độ khác trong Hồ sơ.`
          }
          action={
            <Link to="/ho-so" className={buttonClasses({ variant: 'secondary' })}>
              Mở Hồ sơ
            </Link>
          }
        />
      ) : (
        <WritingSession cards={cards} promptSetting={user.settings.kanji_prompt} />
      )}

      <p className="mt-8 text-xs text-ink-muted">
        Dữ liệu nét chữ:{' '}
        <a href="https://kanjivg.tagaini.net" target="_blank" rel="noreferrer" className="underline">
          KanjiVG (kanjivg.tagaini.net)
        </a>
        , CC BY-SA 3.0.
      </p>
    </div>
  );
}
