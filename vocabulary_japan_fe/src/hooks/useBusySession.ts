import { useEffect } from 'react';
import { usePwaStore } from '@/stores/pwaStore';

/** Đang trong một lượt (học, ôn, viết, nghe, quiz, làm đề): thông báo bản mới chờ lượt xong mới hiện. */
export function useBusySession(active: boolean) {
  const beginBusy = usePwaStore((s) => s.beginBusy);
  useEffect(() => (active ? beginBusy() : undefined), [active, beginBusy]);
}
