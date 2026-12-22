import { Router } from 'express';
import { currentUser, requireAuth } from '../../middleware/requireAuth.ts';
import { requireFeature } from '../../middleware/requireFeature.ts';
import { listeningAnswerSchema } from './schemas.ts';
import { answerListening, getHint, getListeningToday } from './service.ts';

/** Luyện nghe: GET /listening/today, /listening/hint/:wordId, POST /listening/answers. */
export const listeningRouter = Router();

listeningRouter.use('/listening', requireAuth, requireFeature('listening'));

listeningRouter.get('/listening/today', async (req, res) => {
  res.json(await getListeningToday(currentUser(req).user));
});

listeningRouter.get('/listening/hint/:wordId', async (req, res) => {
  res.json(await getHint(currentUser(req).user, req.params.wordId));
});

listeningRouter.post('/listening/answers', async (req, res) => {
  res.json(await answerListening(currentUser(req).user, listeningAnswerSchema.parse(req.body)));
});
