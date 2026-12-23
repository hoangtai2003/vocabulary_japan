import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useOnline } from '@/hooks/useOnline';

/** Vừa có mạng lại thì request đầu vẫn có thể lỗi (sóng chưa ổn định): thử thêm vài lần. */
const RETRY_DELAYS_MS = [0, 2000, 6000];

/**
 * Dải báo ngoại tuyến (FR-093). Có mạng lại thì tự tắt và tải lại những dữ liệu đang lỗi; dữ liệu cũ
 * và request đang chờ do TanStack Query tự tải tiếp.
 */
export function OfflineBanner() {
  const online = useOnline();
  const queryClient = useQueryClient();

  // Chừa chỗ cho dải báo (biến --strip trong index.css), để không che đồng hồ và nút.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-offline', !online);
  }, [online]);

  useEffect(() => {
    if (!online) return;
    const timers = RETRY_DELAYS_MS.map((delay) =>
      setTimeout(
        () =>
          void queryClient.refetchQueries({ type: 'active', predicate: (query) => query.state.status === 'error' }),
        delay,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [online, queryClient]);

  return (
    <div role="status">
      {!online && (
        <p className="fixed inset-x-0 top-0 z-[55] flex h-[var(--strip)] items-center justify-center border-b border-rule-strong bg-ink px-2 pt-[env(safe-area-inset-top)] text-center text-xs font-medium text-paper sm:text-sm">
          Bạn đang ngoại tuyến. Kết nối mạng để học tiếp.
        </p>
      )}
    </div>
  );
}
