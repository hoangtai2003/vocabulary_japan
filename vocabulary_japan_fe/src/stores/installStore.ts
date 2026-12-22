import { create } from 'zustand';

/** Sự kiện của Chrome, Edge; chưa có trong kiểu DOM chuẩn. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallState {
  promptEvent: BeforeInstallPromptEvent | null;
  installed: boolean;
  /** Mở hộp cài của trình duyệt. Chỉ gọi khi người dùng bấm (BR-259). */
  install: () => Promise<void>;
}

export const useInstallStore = create<InstallState>((set, get) => ({
  promptEvent: null,
  installed: false,
  install: async () => {
    const event = get().promptEvent;
    if (!event) return;
    // Mỗi sự kiện chỉ mở hộp cài được một lần; bấm Để sau thì trình duyệt có thể gửi sự kiện mới.
    set({ promptEvent: null });
    await event.prompt().catch(() => undefined);
  },
}));

/** Gọi trước khi React render: trình duyệt gửi sự kiện một lần, rất sớm. Không chặn lời mời của Chrome. */
export function watchInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) =>
    useInstallStore.setState({ promptEvent: event as BeforeInstallPromptEvent, installed: false }),
  );
  window.addEventListener('appinstalled', () => useInstallStore.setState({ promptEvent: null, installed: true }));
}
