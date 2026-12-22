import { prisma } from '../../db/prisma.ts';
import { speechText } from '../../domain/reading.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import { logger } from '../../logger.ts';
import { deleteAudio, readingHash, saveAudio } from './storage.ts';
import { AudioError, synthesize } from './voicevox.ts';

/**
 * Hàng đợi tạo âm thanh (BR-239): một vòng lặp trong tiến trình API, xử lý lần lượt từng từ. Việc
 * nằm trong bảng audio_jobs, nên khởi động lại server thì làm tiếp.
 */

/** Chờ trước mỗi lần thử lại; hết ba lần thì báo Lỗi (FR-087 E1). */
const RETRY_DELAYS_MS = [5_000, 15_000, 60_000];
const POLL_MS = 5_000;

/** Đưa từ vào hàng đợi, trong cùng transaction với việc ghi từ. Trả về số từ đã xếp. */
export async function enqueueAudio(tx: Prisma.TransactionClient, words: { id: string; kana: string }[]) {
  const ready = words.filter((w) => speechText(w.kana)).map((w) => w.id);
  const unreadable = words.filter((w) => !speechText(w.kana)).map((w) => w.id);
  if (unreadable.length > 0) {
    await tx.word.updateMany({
      where: { id: { in: unreadable } },
      data: { audioStatus: 'error', audioError: 'Thiếu cách đọc' },
    });
  }
  if (ready.length === 0) return 0;
  await tx.word.updateMany({ where: { id: { in: ready } }, data: { audioStatus: 'pending', audioError: '' } });
  // Việc đang chờ thử lại thì chạy ngay, tính lại số lần thử.
  await tx.audioJob.updateMany({
    where: { wordId: { in: ready }, finishedAt: null },
    data: { attempts: 0, nextAttemptAt: new Date() },
  });
  await tx.audioJob.createMany({ data: ready.map((wordId) => ({ wordId })), skipDuplicates: true });
  return ready.length;
}

const nextJob = () =>
  prisma.audioJob.findFirst({
    where: { finishedAt: null, nextAttemptAt: { lte: new Date() } },
    include: { word: true },
    orderBy: [{ nextAttemptAt: 'asc' }, { createdAt: 'asc' }],
  });

type Job = NonNullable<Awaited<ReturnType<typeof nextJob>>>;

/**
 * Tạo âm thanh cho một việc. Cách đọc có thể bị sửa, hoặc từ bị xóa, trong lúc đang tạo: mọi lần
 * ghi đều kèm điều kiện kana chưa đổi. Đã đổi thì bỏ file vừa tạo, việc ở lại hàng đợi và làm lại.
 */
async function processJob({ id, attempts, word }: Job) {
  const unchanged = { id: word.id, kana: word.kana };
  const finish = { where: { id }, data: { finishedAt: new Date() } };
  try {
    const text = speechText(word.kana);
    if (!text) throw new AudioError('Thiếu cách đọc');
    const hash = readingHash(word.kana);
    const name = await saveAudio(word.id, hash, await synthesize(text));
    const saved = await prisma.$transaction(async (tx) => {
      const { count } = await tx.word.updateMany({
        where: unchanged,
        data: { audioStatus: 'ready', audioPath: name, audioReadingHash: hash, audioError: '' },
      });
      if (count > 0) await tx.audioJob.updateMany(finish);
      return count > 0;
    });
    if (!saved) await deleteAudio(name);
    else if (word.audioPath) await deleteAudio(word.audioPath); // BR-238: file cũ chỉ xóa sau khi có file mới
  } catch (error) {
    const reason = error instanceof AudioError ? error.message : 'Lỗi hệ thống khi tạo âm thanh';
    logger.warn({ err: error, wordId: word.id, attempts }, 'Tạo âm thanh thất bại');
    const delay = RETRY_DELAYS_MS[attempts];
    if (delay !== undefined) {
      // Có người bấm Tạo lại trong lúc đang chạy (attempts đã về 0) thì giữ lịch của họ.
      await prisma.audioJob.updateMany({
        where: { id, attempts },
        data: { attempts: attempts + 1, nextAttemptAt: new Date(Date.now() + delay) },
      });
      return;
    }
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.word.updateMany({
        where: unchanged,
        data: { audioStatus: 'error', audioError: reason },
      });
      if (count > 0) await tx.audioJob.updateMany(finish);
    });
  }
}

let started = false;
let running: Promise<void> | null = null;

async function drain() {
  try {
    for (let job = await nextJob(); job && started; job = await nextJob()) await processJob(job);
  } catch (error) {
    // Thường là mất kết nối database: chờ lần quét sau.
    logger.error({ err: error }, 'Hàng đợi âm thanh gặp lỗi');
  }
}

/** Báo có việc mới để làm ngay, không chờ lần quét kế tiếp. */
export function wakeAudioWorker() {
  if (!started || running) return;
  running = drain().finally(() => {
    running = null;
  });
}

let timer: NodeJS.Timeout | undefined;

export function startAudioWorker() {
  started = true;
  timer = setInterval(wakeAudioWorker, POLL_MS);
  timer.unref();
  wakeAudioWorker();
}

/** Ngừng nhận việc mới; việc đang dở ở lại hàng đợi cho lần khởi động sau. */
export function stopAudioWorker() {
  started = false;
  clearInterval(timer);
}
