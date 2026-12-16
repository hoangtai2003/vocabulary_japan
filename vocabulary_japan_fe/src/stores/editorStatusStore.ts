import { create } from 'zustand';

/**
 * Trạng thái tự lưu của từng ô/form đang mở trong trình soạn đề (FR-CMS-12). `error` là lỗi mạng
 * hoặc lỗi máy chủ (sẽ gửi lại); `invalid` là máy chủ từ chối dữ liệu (ví dụ tên đề để trống), phải
 * sửa ô đó mới lưu được.
 */
export type FieldSaveState = 'idle' | 'pending' | 'saving' | 'error' | 'invalid';

interface EditorStatusState {
  states: Record<string, FieldSaveState>;
  set: (key: string, state: FieldSaveState) => void;
  remove: (key: string) => void;
}

export const useEditorStatusStore = create<EditorStatusState>((set) => ({
  states: {},
  set: (key, state) => set((s) => (s.states[key] === state ? s : { states: { ...s.states, [key]: state } })),
  remove: (key) =>
    set((s) => {
      if (!(key in s.states)) return s;
      const { [key]: _removed, ...rest } = s.states;
      return { states: rest };
    }),
}));

export type EditorSaveSummary = 'saved' | 'saving' | 'unsaved' | 'invalid';

/** Tổng hợp cho thanh trên cùng: "Đã lưu", "Đang lưu…", "Chưa lưu" (mạng) hoặc dữ liệu chưa hợp lệ. */
export function useEditorSaveSummary(): EditorSaveSummary {
  return useEditorStatusStore((s) => {
    const values = Object.values(s.states);
    if (values.includes('error')) return 'unsaved';
    if (values.includes('invalid')) return 'invalid';
    if (values.includes('saving') || values.includes('pending')) return 'saving';
    return 'saved';
  });
}
