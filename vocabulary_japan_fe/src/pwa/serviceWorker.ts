import { usePwaStore } from '@/stores/pwaStore';

/** Khoảng cách tối thiểu giữa hai lần hỏi bản mới khi quay lại app từ nền. */
const CHECK_GAP_MS = 60_000;
/** Vừa tải lại vì bản quá cũ trong khoảng này mà vẫn quá cũ: server chưa có bản mới, không tải lại nữa. */
const OUTDATED_GAP_MS = 5 * 60_000;
/** Đủ để đọc lý do trước khi trang tải lại. */
const REASON_MS = 1500;
const WORKER_TIMEOUT_MS = 20_000;
const OUTDATED_KEY = 'jpvocab:outdated-reload';

let registration: ServiceWorkerRegistration | undefined;
let reloading = false;
let recovering = false;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Chờ service worker tới một trong các trạng thái; quá lâu thì thôi chờ. */
function reached(worker: ServiceWorker, states: ServiceWorkerState[]): Promise<void> {
  const done = new Promise<void>((resolve) => {
    const check = () => {
      if (!states.includes(worker.state) && worker.state !== 'redundant') return;
      worker.removeEventListener('statechange', check);
      resolve();
    };
    worker.addEventListener('statechange', check);
    check();
  });
  return Promise.race([done, wait(WORKER_TIMEOUT_MS)]);
}

/** App đang tự tải lại trang (người dùng đã bấm, hoặc bản quá cũ). */
export const isReloading = () => reloading;

/**
 * Đăng ký service worker (chỉ có ở bản build). Bản mới tải xong thì nằm chờ: người dùng bấm Tải lại
 * mới kích hoạt (BR-265), hoặc trình duyệt tự kích hoạt khi app đã đóng hẳn.
 */
export async function startServiceWorker(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const { setUpdateReady } = usePwaStore.getState();

  // Tab khác vừa chuyển sang bản mới: tab này không tự tải lại, chỉ hỏi.
  let hadController = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloading) setUpdateReady(true);
    hadController = true;
  });

  try {
    registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    return; // Trình duyệt chặn service worker: app vẫn chạy như trang web thường.
  }
  const current = registration;

  const watch = (worker: ServiceWorker | null) => {
    if (!worker) return;
    void reached(worker, ['installed', 'activating', 'activated']).then(() => {
      // Lần cài đầu tiên không có bản cũ (active) nên không phải bản cập nhật.
      if (current.waiting && current.active) setUpdateReady(true);
    });
  };
  if (current.waiting && current.active) setUpdateReady(true);
  watch(current.installing);
  current.addEventListener('updatefound', () => watch(current.installing));

  let checkedAt = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - checkedAt < CHECK_GAP_MS) return;
    checkedAt = Date.now();
    void current.update().catch(() => undefined);
  });
}

/** Kích hoạt bản đang chờ (nếu có) rồi tải lại đúng trang đang xem. */
export async function applyUpdate(): Promise<void> {
  reloading = true;
  const waiting = registration?.waiting;
  if (waiting) {
    waiting.postMessage({ type: 'SKIP_WAITING' });
    await reached(waiting, ['activated']);
  }
  window.location.reload();
}

function reloadedRecently(): boolean {
  try {
    return Date.now() - Number(sessionStorage.getItem(OUTDATED_KEY) ?? 0) < OUTDATED_GAP_MS;
  } catch {
    return true; // Không ghi nhớ được thì không tự tải lại, tránh lặp vô hạn.
  }
}

/**
 * API trả CLIENT_OUTDATED (BR-266): báo lý do rồi tải bản mới ngay. Server chưa có bản mới thì dừng ở
 * trạng thái stuck, chờ người dùng bấm thử lại (`byUser`).
 */
export async function recoverOutdated(byUser = false): Promise<void> {
  const { outdated, setOutdated } = usePwaStore.getState();
  if (recovering || (outdated === 'stuck' && !byUser)) return;
  recovering = true;
  setOutdated('updating');
  try {
    const shown = wait(REASON_MS);
    await registration?.update().catch(() => undefined);
    if (registration?.installing) await reached(registration.installing, ['installed', 'activating', 'activated']);
    await shown;
    if (registration?.waiting || byUser || !reloadedRecently()) {
      try {
        sessionStorage.setItem(OUTDATED_KEY, String(Date.now()));
      } catch {
        // bỏ qua
      }
      await applyUpdate();
      // Còn chạy tới đây sau 2 giây nghĩa là người dùng chọn ở lại trang trong hộp hỏi của trình duyệt.
      await wait(2000);
    }
    reloading = false;
    setOutdated('stuck');
  } finally {
    recovering = false;
  }
}
