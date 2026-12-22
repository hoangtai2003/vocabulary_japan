import type { Word } from '../generated/prisma/client.ts';

/** Phần URL đứng trước tên file âm thanh; route tương ứng ở modules/audio/routes.ts. */
const AUDIO_URL_PREFIX = '/api/audio/words/';

/**
 * Đường dẫn âm thanh của từ cho trình duyệt. Đang tạo lại thì vẫn trả file cũ (BR-238); trạng thái
 * Lỗi thì null, vì file cũ có thể đọc theo cách đọc đã bị sửa.
 */
export const audioUrl = (word: Pick<Word, 'audioPath' | 'audioStatus'>): string | null =>
  word.audioPath && word.audioStatus !== 'error' ? `${AUDIO_URL_PREFIX}${word.audioPath}` : null;

/** Điều kiện Prisma tương ứng với audioUrl(word) !== null. */
export const HAS_AUDIO = { audioPath: { not: null }, audioStatus: { not: 'error' } } as const;
