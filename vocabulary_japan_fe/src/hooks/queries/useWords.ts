import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { wordsApi } from '@/api/wordsApi';
import type { WordsQuery } from '@/types/api';
import type { JlptLevel, WordWithState } from '@/types/word';

export const WORDS_PAGE_SIZE = 20;

export type WordFilters = Omit<WordsQuery, 'page' | 'page_size'>;

/** GET /words với cuộn vô hạn. Mỗi bộ lọc là một cache riêng. */
export function useInfiniteWords(filters: WordFilters) {
  return useInfiniteQuery({
    queryKey: queryKeys.words.list(filters),
    queryFn: ({ pageParam, signal }) =>
      wordsApi.list({ ...filters, page: pageParam, page_size: WORDS_PAGE_SIZE }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.page_size < last.total ? last.page + 1 : undefined,
    placeholderData: keepPreviousData,
  });
}

/**
 * Tổng số từ của một cấp độ (GET /words?level=…&page_size=1, chỉ đọc `total`). Dùng để phân
 * biệt "đã học hết" với "cấp độ chưa có từ nào" khi danh sách hôm nay rỗng.
 */
export function useLevelWordCount(level: JlptLevel, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.words.levelCount(level),
    queryFn: ({ signal }) => wordsApi.list({ level, page: 1, page_size: 1 }, signal),
    select: (page) => page.total,
    enabled,
  });
}

/** GET /words/:id */
export function useWord(id: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.words.detail(id ?? ''),
    queryFn: ({ signal }) => wordsApi.detail(id ?? '', signal),
    enabled: Boolean(id),
  });
}

/** GET /topics — gần như không đổi, giữ cache cả phiên. */
export function useTopics() {
  return useQuery({
    queryKey: queryKeys.topics,
    queryFn: ({ signal }) => wordsApi.topics(signal),
    staleTime: Infinity,
  });
}

/** Chi tiết một từ; dùng bản trong danh sách để hiện ngay trong lúc tải bản mới nhất. */
export function useWordDetail(wordId: string, fromList: WordWithState | undefined) {
  const query = useWord(wordId);
  return { ...query, word: query.data ?? fromList };
}
