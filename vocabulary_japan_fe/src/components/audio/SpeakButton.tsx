import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { playAudio, SLOW_RATE, useAudioStore } from '@/stores/audioStore';
import { cn } from '@/utils/cn';

/** Giữ nút lâu hơn mức này là nghe chậm. */
const HOLD_MS = 450;
const NO_AUDIO = 'Chưa có âm thanh cho từ này';

interface SpeakButtonProps {
  url: string | null;
  /** Chữ Nhật của từ, cho nhãn "Nghe cách đọc 家族" */
  word: string;
  /** Kèm nút Chậm và chữ báo lỗi; chỗ hẹp thì chỉ có loa, giữ để nghe chậm. */
  withSlow?: boolean;
  /** Phím tắt nghe lại của trang, để trình đọc màn hình báo. */
  hotkey?: string;
  className?: string;
}

/** Nút loa dùng chung ở mọi nơi có từ (FR-088). Bấm để nghe, giữ để nghe chậm. */
export function SpeakButton({ url, word, withSlow = false, hotkey, className }: SpeakButtonProps) {
  const status = useAudioStore((s) => (url !== null && s.url === url ? s.status : 'idle'));
  const holdTimer = useRef<number>();
  const held = useRef(false);
  const cancelHold = () => window.clearTimeout(holdTimer.current);
  useEffect(() => cancelHold, []);

  const failed = status === 'error';
  const Icon = failed || !url ? VolumeX : Volume2;
  const label = `Nghe cách đọc ${word}`;
  const note = !url ? NO_AUDIO : failed ? 'Chưa tải được âm thanh. Bấm loa để thử lại.' : null;

  return (
    // Nằm trong thẻ và hàng bấm được: không để bấm loa thành lật thẻ.
    <span className={cn('inline-flex items-center gap-1', className)} onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        aria-label={note ? `${label}. ${note}` : label}
        aria-disabled={!url || undefined}
        aria-keyshortcuts={hotkey}
        title={note ?? 'Bấm để nghe, giữ để nghe chậm'}
        onPointerDown={(event) => {
          held.current = false;
          if (!url || event.button !== 0) return;
          cancelHold();
          holdTimer.current = window.setTimeout(() => {
            held.current = true;
            playAudio(url, SLOW_RATE);
          }, HOLD_MS);
        }}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        // Giữ lâu trên điện thoại mở menu ngữ cảnh.
        onContextMenu={(event) => event.preventDefault()}
        onClick={() => {
          // Lần bấm ngay sau khi giữ đã phát chậm rồi.
          if (held.current) held.current = false;
          else if (url) playAudio(url);
        }}
        className={cn(
          'flex size-11 shrink-0 select-none items-center justify-center rounded-[var(--radius-control)]',
          !url ? 'cursor-not-allowed text-ink-muted opacity-55' : 'hover:bg-ink/5',
          url && (status === 'idle' ? 'text-ink-muted hover:text-ink' : 'text-son-ink'),
        )}
      >
        <Icon aria-hidden="true" className="size-5" />
      </button>
      {withSlow && url && (
        <button
          type="button"
          aria-label={`Nghe chậm cách đọc ${word}`}
          onClick={() => playAudio(url, SLOW_RATE)}
          className="h-11 rounded-[var(--radius-control)] px-2 text-sm font-medium text-ink-muted hover:bg-ink/5 hover:text-ink"
        >
          Chậm
        </button>
      )}
      {withSlow && note && (
        <span aria-hidden="true" className="text-sm text-ink-muted">
          {note}
        </span>
      )}
    </span>
  );
}
