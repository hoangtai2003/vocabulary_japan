import { useAudioCredit } from '@/hooks/queries/useListening';

/** Ghi công giọng đọc, bắt buộc theo điều khoản VOICEVOX (đặc tả mục 1.2). */
export function AudioCredit({ className }: { className?: string }) {
  const { data } = useAudioCredit();
  return (
    <p className={className ?? 'text-sm text-ink-muted'}>
      Âm thanh cách đọc được tạo bằng{' '}
      <a href="https://voicevox.hiroshiba.jp" target="_blank" rel="noreferrer" className="underline">
        VOICEVOX
      </a>
      {data && (
        <>
          . Giọng đọc: <span lang="ja">{data.credit}</span>
        </>
      )}
      .
    </p>
  );
}
