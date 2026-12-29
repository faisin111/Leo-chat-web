import { useInfiniteQuery } from '@tanstack/react-query';
import { conversationsApi, type MessageSearchParams } from './conversations-api';

export function useSearchMessages(
  conversationId: string,
  filters: Omit<MessageSearchParams, 'page' | 'size'>,
  enabled: boolean,
) {
  const q = filters.q?.trim() || '';
  const type = filters.type || 'ALL';
  const senderId = filters.senderId || 'ALL';
  const from = filters.from || '';
  const to = filters.to || '';

  return useInfiniteQuery({
    queryKey: ['messages-search', conversationId, { q, type, senderId, from, to }],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      conversationsApi.searchMessages(conversationId, {
        q: q || undefined,
        type: type !== 'ALL' ? type : undefined,
        senderId: senderId !== 'ALL' ? senderId : undefined,
        from: from || undefined,
        to: to || undefined,
        page: pageParam,
        size: 30,
      }),
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.page + 1 : undefined),
    enabled: Boolean(conversationId && enabled),
    staleTime: 15_000,
  });
}
