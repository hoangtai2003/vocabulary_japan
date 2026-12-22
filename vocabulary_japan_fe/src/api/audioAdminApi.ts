import type { AdminAudioList, AdminAudioQuery, AudioWord } from '@/types/audio';
import { apiClient } from './client';

export const audioAdminApi = {
  list: ({ status, q, page, page_size }: AdminAudioQuery, signal?: AbortSignal) =>
    apiClient.get<AdminAudioList>('/admin/audio', { status, q, page, page_size }, signal),
  generateMissing: () => apiClient.post<{ queued: number }>('/admin/audio/generate', { all_missing: true }),
  regenerate: (wordId: string) => apiClient.post<AudioWord>(`/admin/words/${encodeURIComponent(wordId)}/audio`),
};
