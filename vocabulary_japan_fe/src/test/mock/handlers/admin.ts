import { zodFieldErrors } from '@/schemas/fieldErrors';
import { wordInputSchema } from '@/schemas/word';
import type { AdminSortField } from '@/types/api';
import { JLPT_LEVELS, type Word, type WordInput } from '@/types/word';
import { wordMatchesQuery } from '@/utils/normalize';
import { readDb, updateDb } from '../db';
import type { MockDb } from '../types';
import {
  api,
  errors,
  handle,
  http,
  HttpResponse,
  intParam,
  noContent,
  paginate,
  readJson,
  requireAdmin,
} from './http';

const SORT_FIELDS: AdminSortField[] = [
  'id',
  'kanji',
  'kana',
  'romaji',
  'level',
  'type',
  'topic_id',
];

function nextWordId(db: MockDb): string {
  const max = db.words.reduce((m, w) => Math.max(m, Number(w.id.replace(/\D/g, '')) || 0), 0);
  return `w${String(max + 1).padStart(3, '0')}`;
}

/** Thứ tự cấp độ khi sắp xếp: theo JLPT_LEVELS (dễ → khó), giống thứ tự enum ở backend. */
const LEVEL_ORDER: Record<string, number> = Object.fromEntries(JLPT_LEVELS.map((level, i) => [level, i]));

/**
 * Validate body tạo/sửa từ bằng schema dùng chung, kiểm tra chủ đề tồn tại và không trùng
 * (kanji, kana, cấp độ) với từ khác — giống backend (API_CONTRACT.md phụ lục C).
 */
function parseWordInput(db: MockDb, body: unknown, excludeId?: string): WordInput {
  const parsed = wordInputSchema.safeParse(body);
  if (!parsed.success) throw errors.validation(zodFieldErrors(parsed.error));
  const input = parsed.data;
  if (!db.topics.some((t) => t.id === input.topic_id)) {
    throw errors.validation({ topic_id: 'Chủ đề không tồn tại' });
  }
  const duplicate = db.words.some(
    (w) =>
      w.id !== excludeId &&
      w.kana === input.kana &&
      (w.kanji ?? null) === input.kanji &&
      w.level === input.level,
  );
  if (duplicate) {
    throw errors.validation({ kana: 'Từ này đã có trong dữ liệu' }, 'Từ này đã có trong dữ liệu');
  }
  return input;
}

export const adminHandlers = [
  http.get(
    api('/admin/words'),
    handle(({ request }) => {
      const db = readDb();
      requireAdmin(db);
      const url = new URL(request.url);
      const q = url.searchParams.get('q') ?? '';
      const level = url.searchParams.get('level');
      const topic = url.searchParams.get('topic');
      const sortParam = url.searchParams.get('sort') as AdminSortField | null;
      const sort: AdminSortField = sortParam && SORT_FIELDS.includes(sortParam) ? sortParam : 'id';
      const direction = url.searchParams.get('order') === 'desc' ? -1 : 1;

      if (level && !(JLPT_LEVELS as readonly string[]).includes(level)) {
        throw errors.validation({ level: 'Cấp độ không hợp lệ' });
      }

      const items = db.words
        .filter((w) => !level || w.level === level)
        .filter((w) => !topic || w.topic_id === topic)
        .filter((w) => wordMatchesQuery(w, q))
        .sort((a, b) => {
          const byValue =
            sort === 'level'
              ? (LEVEL_ORDER[a.level] ?? 0) - (LEVEL_ORDER[b.level] ?? 0)
              : (a[sort] ?? '').localeCompare(b[sort] ?? '', 'ja');
          return (byValue || a.id.localeCompare(b.id)) * direction;
        });

      return HttpResponse.json(
        paginate(items, intParam(url, 'page', 1), intParam(url, 'page_size', 20, 100)),
      );
    }),
  ),

  http.post(
    api('/admin/words'),
    handle(async ({ request }) => {
      const body = await readJson(request);
      const word = updateDb((db) => {
        requireAdmin(db);
        const created: Word = { id: nextWordId(db), audio_url: null, ...parseWordInput(db, body) };
        db.words.push(created);
        return created;
      });
      return HttpResponse.json(word, { status: 201 });
    }),
  ),

  http.put(
    api('/admin/words/:id'),
    handle(async ({ request, params }) => {
      const body = await readJson(request);
      const word = updateDb((db) => {
        requireAdmin(db);
        const index = db.words.findIndex((w) => w.id === params.id);
        if (index < 0) throw errors.notFound('Không tìm thấy từ này');
        const updated: Word = { id: String(params.id), audio_url: null, ...parseWordInput(db, body, String(params.id)) };
        db.words[index] = updated;
        return updated;
      });
      return HttpResponse.json(word);
    }),
  ),

  http.delete(
    api('/admin/words/:id'),
    handle(({ params }) => {
      updateDb((db) => {
        requireAdmin(db);
        const id = String(params.id);
        if (!db.words.some((w) => w.id === id)) throw errors.notFound('Không tìm thấy từ này');
        db.words = db.words.filter((w) => w.id !== id);
        for (const states of Object.values(db.states)) delete states[id];
        for (const daily of Object.values(db.daily))
          daily.word_ids = daily.word_ids.filter((w) => w !== id);
      });
      return noContent();
    }),
  ),
];
