import { create } from 'zustand';

/** updating: đang tải bản mới vì API từ chối bản này; stuck: server chưa có bản mới để tải. */
export type OutdatedState = 'none' | 'updating' | 'stuck';

interface PwaState {
  /** Có bản mới, chờ người dùng bấm Tải lại. */
  updateReady: boolean;
  /** Số lượt học, ôn, làm đề đang dở; > 0 thì chưa hiện thông báo bản mới (FR-094 E1). */
  busyCount: number;
  outdated: OutdatedState;
  setUpdateReady: (ready: boolean) => void;
  setOutdated: (outdated: OutdatedState) => void;
  /** Đánh dấu bắt đầu một lượt; trả về hàm kết thúc lượt. */
  beginBusy: () => () => void;
}

export const usePwaStore = create<PwaState>((set) => ({
  updateReady: false,
  busyCount: 0,
  outdated: 'none',
  setUpdateReady: (updateReady) => set({ updateReady }),
  setOutdated: (outdated) => set({ outdated }),
  beginBusy: () => {
    set((s) => ({ busyCount: s.busyCount + 1 }));
    return () => set((s) => ({ busyCount: s.busyCount - 1 }));
  },
}));
