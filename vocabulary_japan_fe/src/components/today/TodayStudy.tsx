import { Link } from 'react-router-dom';
import { DailyProgress } from '@/components/today/DailyProgress';
import { DueCard } from '@/components/today/DueCard';
import { TodayWordList } from '@/components/today/TodayWordList';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { EmptyState } from '@/components/ui/EmptyState';
import { useDueReviews } from '@/hooks/queries/useReviews';
import { useStatsOverview } from '@/hooks/queries/useStats';
import { useFeatures } from '@/hooks/useFeatures';
import type { TodayResponse } from '@/types/api';

/** Nút chính đổi theo tiến độ: học tiếp → ôn tập → quiz (nếu được dùng quiz). */
function PrimaryAction({
  remaining,
  learnedToday,
  dueTotal,
  canQuiz,
}: {
  remaining: number;
  learnedToday: number;
  dueTotal: number | undefined;
  canQuiz: boolean;
}) {
  const className = buttonClasses({ size: 'lg', block: true });
  if (remaining > 0) {
    return (
      <Link to="/hoc" className={className}>
        {learnedToday > 0 ? `Học tiếp · còn ${remaining} từ` : 'Bắt đầu học'}
      </Link>
    );
  }
  if (dueTotal && dueTotal > 0) {
    return (
      <Link to="/on-tap" className={className}>
        Ôn tập {dueTotal} từ
      </Link>
    );
  }
  if (!canQuiz) return null;
  return (
    <Link to="/quiz" className={className}>
      Làm quiz
    </Link>
  );
}

/** Phần flashcard của trang Hôm nay: tiến độ, nút học, thẻ cần ôn, danh sách từ mới. */
export function TodayStudy({ today }: { today: TodayResponse }) {
  const { can } = useFeatures();
  const stats = useStatsOverview();
  const due = useDueReviews();

  // goal và level lấy từ danh sách đã chốt hôm nay, không lấy cài đặt hiện tại.
  const { goal, level, new_words: words, learned_today: learnedToday } = today;
  const levelEmpty = today.level_total === 0;
  const remaining = words.filter((w) => w.status === 'new').length;
  const goalReached = remaining === 0 && words.length > 0;

  return (
    <>
      {words.length === 0 ? (
        <EmptyState
          mark={levelEmpty ? '空' : '尽'}
          title={levelEmpty ? `Cấp độ ${level} chưa có từ nào` : `Bạn đã học hết từ ${level}`}
          description={
            levelEmpty
              ? 'Từ vựng cấp độ này đang được bổ sung. Đổi sang cấp độ khác trong Hồ sơ để nhận từ mới mỗi ngày.'
              : 'Đổi cấp độ trong Hồ sơ để nhận từ mới mỗi ngày. Trong lúc đó, ôn lại từ cũ cũng rất tốt.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/ho-so" className={buttonClasses()}>
                Đổi cấp độ
              </Link>
              {can('quiz') && (
                <Link to="/quiz" className={buttonClasses({ variant: 'secondary' })}>
                  Làm quiz
                </Link>
              )}
            </div>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {/* Cấp độ còn ít từ hơn mục tiêu thì tiến độ tính trên số từ thật sự có hôm nay. */}
          <DailyProgress learned={learnedToday} goal={Math.min(goal, words.length)} />
          {goalReached && (
            <p className="font-medium text-moss-ink">Bạn đã học xong từ mới hôm nay.</p>
          )}
          <PrimaryAction
            remaining={remaining}
            learnedToday={learnedToday}
            dueTotal={due.data?.total}
            canQuiz={can('quiz')}
          />
        </div>
      )}

      <DueCard
        total={due.data?.total}
        hasLearned={(stats.data?.total_learned ?? 1) > 0}
        loading={due.isPending}
        error={due.isError}
        onRetry={() => void due.refetch()}
      />

      {words.length > 0 && (
        <section aria-labelledby="today-words">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 id="today-words" className="text-xl">
              Danh sách hôm nay
            </h2>
            <p className="text-sm text-ink-muted">Cấp độ {level}</p>
          </div>
          <TodayWordList words={words} />
          {words.length < goal && (
            <p className="mt-3 text-sm text-ink-muted">
              Cấp độ {level} chỉ còn {words.length} từ mới cho hôm nay.{' '}
              <Link to="/ho-so" className="font-semibold text-son-ink underline underline-offset-4">
                Đổi cấp độ
              </Link>{' '}
              để có thêm.
            </p>
          )}
        </section>
      )}
    </>
  );
}
