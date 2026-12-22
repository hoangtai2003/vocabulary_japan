import { z } from 'zod';

/** POST /listening/answers. Chuỗi rỗng là bỏ qua câu, chấm sai. */
export const listeningAnswerSchema = z.object({
  word_id: z.string({ error: 'Thiếu từ' }).min(1, 'Thiếu từ').max(60),
  kind: z.enum(['meaning', 'dictation'], { error: 'Dạng câu không hợp lệ' }),
  answer: z.string({ error: 'Thiếu câu trả lời' }).max(100, 'Câu trả lời tối đa 100 ký tự'),
  used_hint: z.boolean({ error: 'Giá trị phải là true hoặc false' }).default(false),
});
export type ListeningAnswer = z.infer<typeof listeningAnswerSchema>;
