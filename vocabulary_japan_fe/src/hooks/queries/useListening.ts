import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listeningApi } from '@/api/listeningApi';
import { queryKeys } from '@/api/queryKeys';

/** GET /listening/today, cho trang Luyện nghe và thẻ ở Hôm nay. */
export function useListeningToday() {
  return useQuery({
    queryKey: queryKeys.listening.today,
    queryFn: ({ signal }) => listeningApi.today(signal),
  });
}

/**
 * POST /listening/answers. Đang mất mạng thì TanStack Query giữ câu trả lời (isPaused) và tự gửi khi
 * có mạng lại. Danh sách hôm nay chỉ đánh dấu cũ, không tải lại giữa phiên.
 */
export function useAnswerListening() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: listeningApi.answer,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.listening.today, refetchType: 'none' });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stats.all });
    },
  });
}

/** GET /listening/hint/:wordId, chỉ gọi khi bấm Gợi ý. */
export function useListeningHint() {
  return useMutation({ mutationFn: listeningApi.hint });
}

/** Tên giọng đọc phải ghi công; không đổi trong lúc dùng app. */
export function useAudioCredit() {
  return useQuery({
    queryKey: queryKeys.audio.credit,
    queryFn: ({ signal }) => listeningApi.credit(signal),
    staleTime: Infinity,
  });
}
