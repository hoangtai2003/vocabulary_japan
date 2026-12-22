import type { RequestHandler } from 'express';
import { prisma } from '../../db/prisma.ts';
import { currentUser } from '../../middleware/requireAuth.ts';
import { featureDisabled } from '../../middleware/requireFeature.ts';
import { featuresOf } from '../../utils/features.ts';
import { freshAttempt } from './attempts.ts';

/**
 * Người mất quyền luyện đề giữa chừng (FR-084 E1, BR-230): vẫn làm nốt và nộp được lượt đang dở,
 * xem được kết quả trong 24 giờ sau khi nộp. Bắt đầu lượt mới thuộc /exams, /practice nên bị chặn.
 */
const RESULT_WINDOW_MS = 24 * 60 * 60 * 1000;

const canUseExams = (req: Express.Request) => featuresOf(currentUser(req).user).includes('exams');

/** /attempts/:id/*: lượt của người khác hoặc không tồn tại vẫn là 404 như thường. */
export const attemptAccess: RequestHandler<{ id: string }> = async (req, _res, next) => {
  if (!canUseExams(req)) {
    const now = new Date();
    const attempt = await freshAttempt(currentUser(req).user.id, req.params.id, now);
    const recent = attempt.submittedAt !== null && now.getTime() - attempt.submittedAt.getTime() < RESULT_WINDOW_MS;
    if (attempt.status !== 'in_progress' && !(attempt.status === 'submitted' && recent)) throw featureDisabled('exams');
  }
  next();
};

/** /uploads/:id: ảnh của bài đọc, mở khi còn lượt đang dở hoặc kết quả còn xem được. */
export const uploadAccess: RequestHandler<{ id: string }> = async (req, _res, next) => {
  if (!canUseExams(req)) {
    const open = await prisma.attempt.findFirst({
      where: {
        userId: currentUser(req).user.id,
        OR: [
          { status: 'in_progress' },
          { status: 'submitted', submittedAt: { gt: new Date(Date.now() - RESULT_WINDOW_MS) } },
        ],
      },
      select: { id: true },
    });
    if (!open) throw featureDisabled('exams');
  }
  next();
};
