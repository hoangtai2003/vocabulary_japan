import { ListeningCard } from '@/components/today/ListeningCard';
import { FeatureLinks } from '@/components/today/FeatureLinks';
import { ResumeCards } from '@/components/today/ResumeCards';
import { TodaySkeleton } from '@/components/today/TodaySkeleton';
import { TodayStudy } from '@/components/today/TodayStudy';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useStatsOverview } from '@/hooks/queries/useStats';
import { useToday } from '@/hooks/queries/useToday';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useFeatures } from '@/hooks/useFeatures';
import type { StatsOverview } from '@/types/api';
import type { Feature } from '@/types/user';
import { formatLongDate } from '@/utils/format';

/**
 * Câu về chuỗi ngày học. Chỉ chấm thẻ, viết chữ và luyện nghe mới tính chuỗi, nên người không có
 * quyền nào trong ba quyền đó thì không được nhắc "học để giữ chuỗi" (họ không làm được).
 */
function streakSentence(stats: StatsOverview, can: (feature: Feature) => boolean): string | null {
  const days = stats.streak_days;
  const [first, short] = can('flashcards')
    ? ['Học một thẻ', 'Học']
    : can('writing')
      ? ['Viết một chữ', 'Viết chữ']
      : can('listening')
        ? ['Luyện nghe một câu', 'Luyện nghe']
        : [];
  if (!first) return days > 0 ? `Chuỗi ngày học: ${days} ngày.` : null;
  if (days === 0) {
    return `${first} hôm nay để bắt đầu chuỗi ngày học mới.`;
  }
  if (stats.studied_today) return `Bạn đã học ${days} ngày liền.`;
  return `Bạn đã học ${days} ngày liền. ${short} hôm nay để giữ chuỗi nhé.`;
}

export default function TodayPage() {
  useDocumentTitle('Hôm nay');
  const { user } = useAuth();
  const { can } = useFeatures();
  const canFlashcards = can('flashcards');
  const today = useToday(canFlashcards);
  const stats = useStatsOverview();

  if (canFlashcards && today.isPending) return <TodaySkeleton />;

  if (canFlashcards && today.isError) {
    return (
      <>
        <h1 className="mb-6 text-[28px]">Hôm nay</h1>
        <ErrorState
          title="Chưa tải được bài học hôm nay"
          message="Kiểm tra kết nối mạng rồi thử lại."
          onRetry={() => void today.refetch()}
          retrying={today.isRefetching}
        />
      </>
    );
  }

  const sentence = stats.data && streakSentence(stats.data, can);

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="text-sm text-ink-muted">
          {formatLongDate(canFlashcards && today.data ? today.data.date : new Date())}
        </p>
        <h1 className="mt-1 text-[28px] md:text-[34px]">Chào {user?.display_name}</h1>
        {(stats.isPending || sentence) && (
          <div className="mt-1 min-h-6 text-ink-muted">
            {sentence ? <p>{sentence}</p> : <Skeleton className="mt-1 h-5 w-60" />}
          </div>
        )}
      </header>

      {/* Người còn quyền luyện đề đã có lối vào lượt dở ở trang Luyện đề. */}
      {!can('exams') && <ResumeCards />}
      {can('listening') && <ListeningCard />}
      {canFlashcards && today.data ? <TodayStudy today={today.data} /> : <FeatureLinks />}
    </div>
  );
}
