import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { wordsApi } from '@/api/wordsApi';

/** GET /words/today: từ mới hôm nay và tiến độ trong ngày. Không có quyền flashcard thì không gọi. */
export function useToday(enabled = true) {
  return useQuery({
    queryKey: queryKeys.words.today,
    queryFn: ({ signal }) => wordsApi.today(signal),
    enabled,
  });
}
