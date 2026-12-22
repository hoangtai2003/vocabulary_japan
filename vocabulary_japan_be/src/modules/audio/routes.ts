import { Router, type RequestHandler } from 'express';
import { env } from '../../config/env.ts';
import { requireAuth } from '../../middleware/requireAuth.ts';
import { ApiError } from '../../utils/ApiError.ts';
import { audioListQuerySchema, generateAudioSchema } from './schemas.ts';
import { generateAudio, listAudio, regenerateAudio } from './service.ts';
import { audioDir } from './storage.ts';

const FILE_NAME = /^[\w-]+\.mp3$/;

/**
 * GET /audio/words/:file, /audio/credit. Chỉ cần đăng nhập, không cần quyền riêng. Gắn trước hạn mức
 * chung của API, dùng hạn mức riêng: nghe nhiều không được làm người học bị chặn khi chấm thẻ.
 */
export function createAudioRouter(limiter: RequestHandler) {
  const router = Router();
  router.use('/audio', limiter, requireAuth);

  router.get('/audio/words/:file', (req, res, next) => {
    const { file } = req.params;
    if (!FILE_NAME.test(file)) throw ApiError.notFound('Không tìm thấy âm thanh');
    // Tên file đổi khi nội dung đổi nên lưu được lâu; private vì cần đăng nhập.
    res.set('Cache-Control', 'private, max-age=31536000, immutable');
    // sendFile hỗ trợ Range, Safari cần để phát âm thanh.
    res.sendFile(file, { root: audioDir() }, (error) => {
      if (!error || res.headersSent) return;
      res.removeHeader('Cache-Control');
      next(ApiError.notFound('Không tìm thấy âm thanh'));
    });
  });

  router.get('/audio/credit', (_req, res) => {
    res.json({ credit: env.VOICEVOX_CREDIT });
  });
  return router;
}

/** Quản lý âm thanh (FR-087); gắn trong adminRouter nên đã qua requireAuth, requireAdmin. */
export const audioAdminRouter = Router();

audioAdminRouter.get('/admin/audio', async (req, res) => {
  res.json(await listAudio(audioListQuerySchema.parse(req.query)));
});

audioAdminRouter.post('/admin/audio/generate', async (req, res) => {
  res.json(await generateAudio(generateAudioSchema.parse(req.body)));
});

audioAdminRouter.post('/admin/words/:id/audio', async (req, res) => {
  res.json(await regenerateAudio(req.params.id));
});
