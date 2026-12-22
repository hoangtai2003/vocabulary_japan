import type { Prisma } from '../generated/prisma/client.ts';

/**
 * Ghi lần học gần nhất (BR-232): chấm thẻ, chấm chữ viết, trả lời câu nghe, nộp quiz, nộp bài làm đề. Chỉ tăng,
 * không lùi: phần thi hết giờ được nộp muộn với thời điểm đúng bằng hạn nộp.
 */
export async function touchLastStudied(tx: Prisma.TransactionClient, userId: string, at: Date) {
  await tx.user.updateMany({
    where: { id: userId, OR: [{ lastStudiedAt: null }, { lastStudiedAt: { lt: at } }] },
    data: { lastStudiedAt: at },
  });
}
