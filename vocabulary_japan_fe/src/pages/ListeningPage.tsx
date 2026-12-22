import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AudioCredit } from '@/components/audio/AudioCredit';
import { ListeningSession } from '@/components/listening/ListeningSession';
import { StudySkeleton } from '@/components/study/StudySkeleton';
import { Button } from '@/components/ui/Button';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { useListeningToday } from '@/hooks/queries/useListening';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useFeatures } from '@/hooks/useFeatures';
import type { ListeningQuestion, ListeningToday } from '@/types/listening';

const EMPTY_TEXT: Record<NonNullable<ListeningToday['empty_reason']>, { mark: string; title: string; description: string }> = {
  done: {
    mark: '済',
    title: 'Xong phần nghe hôm nay',
    description: 'Hôm nay bạn đã luyện nghe xong. Ôn tiếp từ vựng hoặc quay lại vào ngày mai.',
  },
  no_learned_words: {
    mark: '始',
    title: 'Chưa có từ để nghe',
    description: 'Bạn cần học vài từ ở mục Học trước khi luyện nghe.',
  },
  no_audio: {
    mark: '空',
    title: 'Các từ của bạn chưa có âm thanh',
    description: 'Âm thanh cho những từ bạn đã học đang được chuẩn bị. Quay lại sau hoặc học thêm từ khác.',
  },
  no_flashcards: {
    mark: '空',
    title: 'Chưa có từ để nghe',
    description: 'Luyện nghe dùng các từ đã học ở flashcard, mà tài khoản của bạn chưa được dùng flashcard. Liên hệ quản trị viên nếu cần.',
  },
};

/** /luyen-nghe: luyện nghe theo lịch ôn riêng (FR-089). */
export default function ListeningPage() {
  useDocumentTitle('Luyện nghe');
  const { can } = useFeatures();
  const today = useListeningToday();
  // Chụp danh sách lúc bấm Bắt đầu, để việc tải lại không đổi hàng đợi đang làm.
  const [started, setStarted] = useState<ListeningQuestion[] | null>(null);

  let content;
  if (started) {
    content = (
      <ListeningSession
        questions={started}
        onRestart={() => {
          setStarted(null);
          void today.refetch();
        }}
      />
    );
  } else if (today.isPending) {
    content = <StudySkeleton label="Đang chuẩn bị câu nghe" />;
  } else if (!today.data) {
    content = (
      <ErrorState title="Chưa tải được phần nghe" onRetry={() => void today.refetch()} retrying={today.isRefetching} />
    );
  } else if (today.data.empty_reason) {
    const text = EMPTY_TEXT[today.data.empty_reason];
    content = (
      <EmptyState
        mark={text.mark}
        title={text.title}
        description={text.description}
        action={
          can('flashcards') && (
            <Link to="/hoc" className={buttonClasses()}>
              Học thêm từ mới
            </Link>
          )
        }
      />
    );
  } else {
    const { due_total: due, new_total: fresh, questions } = today.data;
    content = (
      <div className="flex flex-col gap-5">
        <dl className="grid grid-cols-2 border-l border-t border-rule">
          {[
            { label: 'Cần ôn nghe', value: due },
            { label: 'Từ mới', value: fresh },
          ].map((item) => (
            <div key={item.label} className="border-b border-r border-rule bg-surface px-4 py-3">
              <dt className="text-sm text-ink-muted">{item.label}</dt>
              <dd className="flex items-baseline gap-1.5">
                <span className="text-[28px] font-semibold leading-tight tabular-nums">{item.value}</span>
                <span className="text-sm text-ink-muted">từ</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-ink-muted">
          Nghe từng từ rồi chọn nghĩa. Từ đã gặp hai lần thì gõ lại cách đọc. Nghe lại bao nhiêu lần cũng được.
          {due + fresh > questions.length && ` Lượt này gồm ${questions.length} câu.`}
        </p>
        {/* Đang tải lại thì danh sách có thể còn câu vừa trả lời ở phiên trước. */}
        <Button size="lg" block loading={today.isFetching} onClick={() => setStarted(questions)}>
          Bắt đầu
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col">
      <h1 className="mb-4 text-[28px]">Luyện nghe</h1>
      {content}
      <AudioCredit className="mt-8 text-xs text-ink-muted" />
    </div>
  );
}
