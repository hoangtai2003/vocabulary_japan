import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { kanjiApi } from '@/api/kanjiApi';
import { queryKeys } from '@/api/queryKeys';
import type { KanjiReviewRequest, KanjiReviewResponse } from '@/types/kanji';

/**
 * GET /kanji/session. Không giữ cache sau khi rời trang: phiên viết chụp lại danh sách lúc bắt đầu,
 * nên dữ liệu cũ sẽ làm hiện lại chữ đã viết.
 */
export function useKanjiSession() {
  return useQuery({
    queryKey: queryKeys.kanji.session,
    queryFn: ({ signal }) => kanjiApi.session(signal),
    gcTime: 0,
    staleTime: Infinity,
  });
}

/** GET /kanji/due-count, cho huy hiệu menu */
export function useKanjiDueCount() {
  return useQuery({
    queryKey: queryKeys.kanji.dueCount,
    queryFn: ({ signal }) => kanjiApi.dueCount(signal),
  });
}

/** POST /kanji/:character/review. Thành công thì làm mới huy hiệu và thống kê. */
export function useReviewKanji() {
  const queryClient = useQueryClient();
  return useMutation<KanjiReviewResponse, Error, { character: string; body: KanjiReviewRequest }>({
    mutationFn: ({ character, body }) => kanjiApi.review(character, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.kanji.dueCount });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stats.all });
    },
  });
}
