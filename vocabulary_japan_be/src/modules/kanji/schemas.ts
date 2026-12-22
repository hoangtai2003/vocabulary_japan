import { z } from 'zod';

export const MAX_STROKES = 60;
export const MAX_POINTS_PER_STROKE = 100;

const coordinate = z.number().min(-1000).max(1000);
const point = z.tuple([coordinate, coordinate]);

/** POST /kanji/:character/review */
export const kanjiReviewSchema = z.object({
  strokes: z
    .array(z.array(point).min(1).max(MAX_POINTS_PER_STROKE), { error: 'Viết chữ vào ô trước' })
    .min(1, 'Viết chữ vào ô trước')
    .max(MAX_STROKES, `Tối đa ${MAX_STROKES} nét`),
  hint_used: z.boolean().default(false),
  revealed: z.boolean().default(false),
});
