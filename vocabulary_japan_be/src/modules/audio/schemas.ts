import { z } from 'zod';
import { paginationSchema } from '../../utils/pagination.ts';

export const AUDIO_STATUSES = ['none', 'pending', 'ready', 'error'] as const;

/** GET /admin/audio */
export const audioListQuerySchema = paginationSchema.extend({
  status: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.enum(AUDIO_STATUSES, { error: 'Trạng thái không hợp lệ' }).optional(),
  ),
  q: z.string().trim().max(100, 'Từ khóa tối đa 100 ký tự').optional(),
});
export type AudioListQuery = z.infer<typeof audioListQuerySchema>;

/** POST /admin/audio/generate: đúng một trong hai trường. */
export const generateAudioSchema = z
  .object({
    word_ids: z.array(z.string().min(1).max(60)).min(1, 'Chọn ít nhất một từ').max(100, 'Tối đa 100 từ mỗi lần').optional(),
    all_missing: z.literal(true, { error: 'Giá trị phải là true' }).optional(),
  })
  .refine((v) => (v.word_ids === undefined) !== (v.all_missing === undefined), {
    path: ['word_ids'],
    message: 'Gửi word_ids hoặc all_missing',
  });
export type GenerateAudioInput = z.infer<typeof generateAudioSchema>;
