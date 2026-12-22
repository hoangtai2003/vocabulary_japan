import { Router } from 'express';
import { currentUser, requireAuth } from '../../middleware/requireAuth.ts';
import { requireFeature } from '../../middleware/requireFeature.ts';
import { kanjiReviewSchema } from './schemas.ts';
import { getDueCount, getSession, reviewKanji } from './service.ts';

/** Luyện viết chữ Hán: GET /kanji/session, /kanji/due-count, POST /kanji/:character/review. Cần đăng nhập. */
export const kanjiRouter = Router();

kanjiRouter.use('/kanji', requireAuth, requireFeature('writing'));

kanjiRouter.get('/kanji/session', async (req, res) => {
  res.json(await getSession(currentUser(req).user));
});

kanjiRouter.get('/kanji/due-count', async (req, res) => {
  res.json(await getDueCount(currentUser(req).user.id));
});

kanjiRouter.post('/kanji/:character/review', async (req, res) => {
  const input = kanjiReviewSchema.parse(req.body);
  res.json(await reviewKanji(currentUser(req).user.id, req.params.character, input));
});
