import type { KanjiReviewRequest, KanjiReviewResponse, KanjiSession } from '@/types/kanji';
import { apiClient } from './client';

export const kanjiApi = {
  session: (signal?: AbortSignal) => apiClient.get<KanjiSession>('/kanji/session', undefined, signal),

  dueCount: (signal?: AbortSignal) => apiClient.get<{ total: number }>('/kanji/due-count', undefined, signal),

  review: (character: string, body: KanjiReviewRequest) =>
    apiClient.post<KanjiReviewResponse>(`/kanji/${encodeURIComponent(character)}/review`, body),
};
