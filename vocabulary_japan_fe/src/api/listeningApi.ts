import type { ListeningAnswerRequest, ListeningHint, ListeningResult, ListeningToday } from '@/types/listening';
import { apiClient } from './client';

export const listeningApi = {
  today: (signal?: AbortSignal) => apiClient.get<ListeningToday>('/listening/today', undefined, signal),
  hint: (wordId: string) => apiClient.get<ListeningHint>(`/listening/hint/${encodeURIComponent(wordId)}`),
  answer: (body: ListeningAnswerRequest) => apiClient.post<ListeningResult>('/listening/answers', body),
  credit: (signal?: AbortSignal) => apiClient.get<{ credit: string }>('/audio/credit', undefined, signal),
};
