import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { audioAdminApi } from '@/api/audioAdminApi';
import { queryKeys } from '@/api/queryKeys';
import type { AdminAudioQuery } from '@/types/audio';

const POLL_MS = 3_000;

/** GET /admin/audio. Còn từ đang tạo thì tự tải lại để thấy tiến độ. */
export function useAdminAudio(params: AdminAudioQuery) {
  return useQuery({
    queryKey: queryKeys.admin.audio.list(params),
    queryFn: ({ signal }) => audioAdminApi.list(params, signal),
    placeholderData: keepPreviousData,
    refetchInterval: (query) => ((query.state.data?.counts.pending ?? 0) > 0 ? POLL_MS : false),
  });
}

function useInvalidateAudio() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.audio.all });
}

export function useGenerateMissingAudio() {
  return useMutation({ mutationFn: audioAdminApi.generateMissing, onSuccess: useInvalidateAudio() });
}

export function useRegenerateAudio() {
  return useMutation({ mutationFn: audioAdminApi.regenerate, onSuccess: useInvalidateAudio() });
}
