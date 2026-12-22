import { createHash, randomBytes } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env.ts';

/** File âm thanh nằm chung volume với ảnh đề thi (đặc tả mục 4). */
export const audioDir = () => path.resolve(env.UPLOAD_DIR, 'audio', 'words');

/** Mã băm của cách đọc và giọng: khác mã đang lưu nghĩa là file không còn đúng. */
export const readingHash = (kana: string) =>
  createHash('sha256').update(`${env.VOICEVOX_SPEAKER}|${kana}`).digest('hex').slice(0, 12);

/**
 * Lưu MP3 và trả tên file. Tên có thêm phần ngẫu nhiên, để tạo lại cùng một cách đọc cũng ra URL mới
 * (trình duyệt lưu file rất lâu). Ghi file tạm rồi đổi tên: không bao giờ có file dở dang.
 */
export async function saveAudio(wordId: string, hash: string, mp3: Buffer): Promise<string> {
  const name = `${wordId}-${hash}-${randomBytes(3).toString('hex')}.mp3`;
  await mkdir(audioDir(), { recursive: true });
  const target = path.join(audioDir(), name);
  await writeFile(`${target}.tmp`, mp3);
  await rename(`${target}.tmp`, target);
  return name;
}

export const deleteAudio = (name: string) => rm(path.join(audioDir(), name), { force: true });
