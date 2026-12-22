import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { applyUpdate, recoverOutdated } from '@/pwa/serviceWorker';
import { usePwaStore } from '@/stores/pwaStore';

/**
 * Thông báo bản mới (FR-094). Không tự tải lại, và chờ lượt đang làm xong mới hiện. Riêng khi API từ
 * chối vì bản quá cũ thì hiện ngay kèm lý do.
 */
export function UpdateNotice() {
  const updateReady = usePwaStore((s) => s.updateReady);
  const busy = usePwaStore((s) => s.busyCount > 0);
  const outdated = usePwaStore((s) => s.outdated);
  const setUpdateReady = usePwaStore((s) => s.setUpdateReady);
  const [loading, setLoading] = useState(false);

  let message: string | null = null;
  let actions = null;
  if (outdated === 'updating') {
    message = 'Bản đang dùng đã quá cũ nên app đang tải bản mới…';
  } else if (outdated === 'stuck') {
    message = 'Bản đang dùng đã quá cũ và chưa tải được bản mới. Thử lại sau ít phút.';
    actions = (
      <Button size="sm" onClick={() => void recoverOutdated(true)}>
        Thử lại
      </Button>
    );
  } else if (updateReady && !busy) {
    message = 'Có bản mới của Sổ luyện chữ.';
    actions = (
      <>
        <Button
          size="sm"
          loading={loading}
          onClick={() => {
            setLoading(true);
            void applyUpdate();
          }}
        >
          Tải lại
        </Button>
        <Button size="sm" variant="ghost" disabled={loading} onClick={() => setUpdateReady(false)}>
          Để sau
        </Button>
      </>
    );
  }

  return (
    <div role="status" className="flex w-full justify-center empty:hidden md:justify-end">
      {message && (
        <div className="pointer-events-auto flex w-full max-w-sm animate-toast-in flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius-control)] border border-l-[3px] border-rule-strong border-l-ink bg-surface py-3 pl-4 pr-3 text-sm text-ink">
          <p className="min-w-40 flex-1">{message}</p>
          {actions && <div className="flex gap-1">{actions}</div>}
        </div>
      )}
    </div>
  );
}
