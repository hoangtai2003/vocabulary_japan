import type { UserWithGroup } from '../utils/features.ts';

declare global {
  namespace Express {
    interface Request {
      /** Người dùng đang đăng nhập kèm nhóm quyền, gắn bởi requireAuth. */
      user?: UserWithGroup;
      /** SHA-256 của token phiên hiện tại (id bản ghi sessions), gắn bởi requireAuth. */
      sessionId?: string;
    }
  }
}

export {};
