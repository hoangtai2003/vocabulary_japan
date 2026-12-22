import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { isReloading } from '@/pwa/serviceWorker';

/**
 * Hỏi xác nhận khi rời trang lúc `when` đúng: chặn điều hướng trong app (trả về blocker để
 * hiện hộp thoại) và cảnh báo của trình duyệt khi đóng tab/tải lại. `keepsDraft`: phần chưa lưu còn trên
 * máy sau khi tải lại, nên không hỏi khi app tự tải bản mới.
 */
export function useLeaveGuard(when: boolean, { keepsDraft = false } = {}) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!when) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (keepsDraft && isReloading()) return;
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [when, keepsDraft]);

  return blocker;
}
