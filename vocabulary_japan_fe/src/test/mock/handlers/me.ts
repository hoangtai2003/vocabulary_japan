import {
  deleteAccountSchema,
  passwordChangeRequestSchema,
  profileUpdateSchema,
  settingsUpdateSchema,
} from '@/schemas/account';
import { zodFieldErrors } from '@/schemas/fieldErrors';
import { sha256Hex } from '../crypto';
import { clearSession, readDb, updateDb } from '../db';
import {
  api,
  errors,
  handle,
  http,
  HttpResponse,
  MockHttpError,
  noContent,
  publicUser,
  readJson,
  requireUser,
} from './http';

/**
 * Sai mật khẩu hiện tại trả 400 VALIDATION_ERROR kèm fields, không trả 401, vì 401 ở các
 * endpoint này sẽ bị client hiểu là phiên hết hạn và đăng xuất người dùng.
 */
async function assertPassword(userHash: string, password: string, field: string) {
  if ((await sha256Hex(password)) !== userHash) {
    throw errors.validation({ [field]: 'Mật khẩu không đúng' });
  }
}

export const meHandlers = [
  http.put(
    api('/me/settings'),
    handle(async ({ request }) => {
      const parsed = settingsUpdateSchema.safeParse(await readJson(request));
      if (!parsed.success) throw errors.validation(zodFieldErrors(parsed.error));
      const user = updateDb((db) => {
        const current = requireUser(db);
        current.settings = { ...current.settings, ...parsed.data };
        return current;
      });
      return HttpResponse.json({ user: publicUser(user) });
    }),
  ),

  http.put(
    api('/me/profile'),
    handle(async ({ request }) => {
      const parsed = profileUpdateSchema.safeParse(await readJson(request));
      if (!parsed.success) throw errors.validation(zodFieldErrors(parsed.error));
      const user = updateDb((db) => {
        const current = requireUser(db);
        current.display_name = parsed.data.display_name;
        return current;
      });
      return HttpResponse.json({ user: publicUser(user) });
    }),
  ),

  http.put(
    api('/me/password'),
    handle(async ({ request }) => {
      const parsed = passwordChangeRequestSchema.safeParse(await readJson(request));
      if (!parsed.success) throw errors.validation(zodFieldErrors(parsed.error));
      const user = requireUser();
      await assertPassword(user.password_hash, parsed.data.current_password, 'current_password');
      const newHash = await sha256Hex(parsed.data.new_password);
      updateDb((db) => {
        const current = requireUser(db);
        current.password_hash = newHash;
      });
      return noContent();
    }),
  ),

  http.delete(
    api('/me'),
    handle(async ({ request }) => {
      const parsed = deleteAccountSchema.safeParse(await readJson(request));
      if (!parsed.success) throw errors.validation(zodFieldErrors(parsed.error));
      const user = requireUser();
      await assertPassword(user.password_hash, parsed.data.password, 'password');
      // Hệ thống luôn còn ít nhất một admin (FR-044, API_CONTRACT.md phụ lục B).
      if (user.role === 'admin' && !readDb().users.some((u) => u.role === 'admin' && u.id !== user.id)) {
        throw new MockHttpError(
          409,
          'LAST_ADMIN',
          'Bạn là quản trị viên duy nhất. Cần có thêm một quản trị viên khác trước khi xóa tài khoản này.',
        );
      }
      updateDb((db) => {
        db.users = db.users.filter((u) => u.id !== user.id);
        delete db.states[user.id];
        delete db.daily[user.id];
        db.reviews = db.reviews.filter((r) => r.user_id !== user.id);
        for (const [id, quiz] of Object.entries(db.quizzes)) {
          if (quiz.user_id === user.id) delete db.quizzes[id];
        }
      });
      clearSession();
      return noContent();
    }),
  ),
];
