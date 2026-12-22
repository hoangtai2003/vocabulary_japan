import { z } from 'zod';
import { DAILY_GOALS, KANJI_PROMPTS, LISTENING_NEW_PER_DAY, NEW_KANJI_PER_DAY, THEME_PREFERENCES } from '@/types/user';
import { JLPT_LEVELS } from '@/types/word';
import { displayNameSchema, newPasswordSchema } from './auth';

export const NOTE_MAX_LENGTH = 500;

export const settingsUpdateSchema = z
  .object({
    daily_goal: z.union(
      DAILY_GOALS.map((goal) => z.literal(goal)),
      { error: 'Số từ mỗi ngày là 5, 10 hoặc 20' },
    ),
    level: z.enum(JLPT_LEVELS, { error: 'Cấp độ không hợp lệ' }),
    theme: z.enum(THEME_PREFERENCES, { error: 'Giao diện không hợp lệ' }),
    new_kanji_per_day: z.union(
      NEW_KANJI_PER_DAY.map((count) => z.literal(count)),
      { error: 'Số chữ mới mỗi ngày là 3, 5 hoặc 10' },
    ),
    kanji_prompt: z.enum(KANJI_PROMPTS, { error: 'Kiểu đề không hợp lệ' }),
    auto_play_audio: z.boolean({ error: 'Giá trị phải là true hoặc false' }),
    listening_new_per_day: z.union(
      LISTENING_NEW_PER_DAY.map((count) => z.literal(count)),
      { error: 'Số từ nghe mới mỗi ngày là 5, 10 hoặc 20' },
    ),
  })
  .partial()
  .strict();

export const profileUpdateSchema = z.object({ display_name: displayNameSchema });

export const passwordChangeRequestSchema = z.object({
  current_password: z.string().min(1, 'Nhập mật khẩu hiện tại'),
  new_password: newPasswordSchema,
});

export const passwordChangeFormSchema = passwordChangeRequestSchema
  .extend({ confirm_password: z.string().min(1, 'Nhập lại mật khẩu mới') })
  .refine((v) => v.new_password === v.confirm_password, {
    path: ['confirm_password'],
    message: 'Mật khẩu nhập lại không khớp',
  });
export type PasswordChangeFormValues = z.input<typeof passwordChangeFormSchema>;

export const noteSchema = z.object({
  note: z.string().max(NOTE_MAX_LENGTH, `Ghi chú tối đa ${NOTE_MAX_LENGTH} ký tự`),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Nhập mật khẩu'),
});
