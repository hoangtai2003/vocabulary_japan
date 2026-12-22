import { RefreshCw, Search } from 'lucide-react';
import { useState } from 'react';
import { isApiError } from '@/api/client';
import { AdminTableSkeleton } from '@/components/admin/AdminTableSkeleton';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { Pagination } from '@/components/admin/Pagination';
import { SpeakButton } from '@/components/audio/SpeakButton';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { controlClasses } from '@/components/ui/field';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Select } from '@/components/ui/Select';
import { useAdminAudio, useGenerateMissingAudio, useRegenerateAudio } from '@/hooks/queries/useAdminAudio';
import { useDebounce } from '@/hooks/useDebounce';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { toast } from '@/stores/toastStore';
import { AUDIO_STATUSES, type AudioStatus, type AudioWord } from '@/types/audio';
import { cn } from '@/utils/cn';

const PAGE_SIZE = 20;

const STATUS_LABELS: Record<AudioStatus, string> = {
  none: 'Chưa có',
  pending: 'Đang tạo',
  ready: 'Đã có',
  error: 'Lỗi',
};

const showError = (error: unknown) =>
  toast.error(isApiError(error) ? error.message : 'Chưa thực hiện được. Thử lại nhé.');

function AudioTable({ words, stale }: { words: AudioWord[]; stale: boolean }) {
  const regenerate = useRegenerateAudio();
  return (
    <div
      className={cn(
        // relative: chữ sr-only trong bảng không làm cả trang cuộn ngang.
        'relative overflow-x-auto rounded-[var(--radius-card)] border border-rule bg-surface',
        stale && 'opacity-60',
      )}
    >
      <table className="w-full min-w-[560px] text-left">
        <thead className="border-b border-rule bg-paper text-sm text-ink-muted">
          <tr>
            {['Từ', 'Cấp độ', 'Trạng thái', 'Nghe thử'].map((title) => (
              <th key={title} scope="col" className="px-4 py-2.5 font-medium">
                {title}
              </th>
            ))}
            <th scope="col">
              <span className="sr-only">Thao tác</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {words.map((word) => {
            const label = word.kanji ?? word.kana;
            return (
              <tr key={word.id} className="border-b border-rule last:border-0">
                <td lang="ja" className="px-4 py-2 font-jp">
                  <span className="block text-lg leading-tight">{label}</span>
                  {word.kanji && <span className="block text-xs text-ink-muted">{word.kana}</span>}
                </td>
                <td className="px-4 py-2 text-sm">{word.level}</td>
                <td className="px-4 py-2 text-sm">
                  <span className={cn(word.audio_status === 'error' && 'font-semibold text-son-ink')}>
                    {STATUS_LABELS[word.audio_status]}
                  </span>
                  {word.audio_error && <span className="block text-ink-muted">{word.audio_error}</span>}
                </td>
                <td className="px-2 py-1">
                  <SpeakButton url={word.audio_url} word={label} />
                </td>
                <td className="px-4 py-2 text-right">
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Tạo lại âm thanh của ${label}`}
                    disabled={word.audio_status === 'pending'}
                    loading={regenerate.isPending && regenerate.variables === word.id}
                    onClick={() => regenerate.mutate(word.id, { onError: showError })}
                  >
                    <RefreshCw aria-hidden="true" className="size-4" />
                    {word.audio_status === 'none' ? 'Tạo' : 'Tạo lại'}
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** /quan-tri/am-thanh (FR-087): trạng thái âm thanh của kho từ, nghe thử, tạo lại. */
export default function AdminAudioPage() {
  useDocumentTitle('Âm thanh');
  const [status, setStatus] = useState<AudioStatus | ''>('');
  const [searchText, setSearchText] = useState('');
  const q = useDebounce(searchText.trim(), 300);
  // Trang gắn với bộ lọc: đổi bộ lọc thì tự về trang 1.
  const filterKey = JSON.stringify([status, q]);
  const [paging, setPaging] = useState({ key: filterKey, page: 1 });
  const page = paging.key === filterKey ? paging.page : 1;

  const audio = useAdminAudio({ status: status || undefined, q: q || undefined, page, page_size: PAGE_SIZE });
  const generate = useGenerateMissingAudio();
  const { data } = audio;

  let content;
  if (audio.isPending) {
    content = <AdminTableSkeleton label="Đang tải trạng thái âm thanh" />;
  } else if (!data) {
    content = (
      <ErrorState
        title="Chưa tải được trạng thái âm thanh"
        onRetry={() => void audio.refetch()}
        retrying={audio.isRefetching}
      />
    );
  } else {
    const { counts } = data;
    const total = AUDIO_STATUSES.reduce((sum, s) => sum + counts[s], 0);
    content = (
      <>
        <div className="flex flex-col gap-2">
          <ProgressBar
            value={counts.ready}
            max={total}
            label="Số từ đã có âm thanh"
            valueText={`${counts.ready} trên ${total} từ`}
          />
          <p className="text-sm tabular-nums text-ink-muted" role="status">
            Đã có {counts.ready}/{total} từ · Đang tạo {counts.pending} · Lỗi {counts.error} · Chưa có {counts.none}
          </p>
        </div>
        {audio.isError && (
          <ErrorState
            title="Chưa tải được trang này"
            message="Bảng đang hiện dữ liệu cũ."
            onRetry={() => void audio.refetch()}
            retrying={audio.isRefetching}
          />
        )}
        {data.total === 0 ? (
          <EmptyState mark="無" title="Không có từ nào khớp" description="Thử từ khóa hoặc trạng thái khác." />
        ) : (
          <>
            <AudioTable words={data.items} stale={audio.isPlaceholderData} />
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={data.total}
              onPageChange={(next) => setPaging({ key: filterKey, page: next })}
            />
          </>
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Quản trị"
        description="Âm thanh cách đọc của từng từ, tạo tự động khi thêm từ hoặc sửa cách đọc."
        actions={
          <Button
            size="sm"
            loading={generate.isPending}
            onClick={() =>
              generate.mutate(undefined, {
                onSuccess: ({ queued }) =>
                  toast.success(queued > 0 ? `Đã xếp ${queued} từ vào hàng đợi` : 'Mọi từ đã có âm thanh hoặc đang được tạo'),
                onError: showError,
              })
            }
          >
            Tạo âm thanh còn thiếu
          </Button>
        }
      />
      <AdminTabs />
      <section aria-label="Âm thanh của từ" className="flex flex-col gap-4">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="relative">
            <label htmlFor="audio-search" className="sr-only">
              Tìm từ
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-ink-muted"
            />
            <input
              id="audio-search"
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm theo chữ Nhật, romaji hoặc nghĩa"
              autoComplete="off"
              maxLength={100}
              className={cn(controlClasses, 'pl-10')}
            />
          </div>
          <Select
            label="Trạng thái"
            hideLabel
            value={status}
            onChange={(e) => setStatus(e.target.value as AudioStatus | '')}
            options={[
              { value: '', label: 'Mọi trạng thái' },
              ...AUDIO_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
            ]}
          />
        </div>
        {content}
      </section>
    </>
  );
}
