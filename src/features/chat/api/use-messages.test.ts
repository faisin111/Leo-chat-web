import { createElement, type ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http } from '@/shared/api/http-client';
import { conversationsApi } from './conversations-api';
import { useMessages } from './use-messages';

describe('useMessages & conversationsApi.getMessages', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    vi.restoreAllMocks();
  });

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);

  it('requests message history with extended 35s timeout', async () => {
    const getSpy = vi.spyOn(http, 'get').mockResolvedValueOnce({
      data: { items: [], hasMore: false, nextCursor: null },
    });

    await conversationsApi.getMessages('conv-123');

    expect(getSpy).toHaveBeenCalledWith('/conversations/conv-123/messages?limit=25', {
      timeout: 35_000,
    });
  });

  it('fetches 25 messages per page and fails without infinite loading on error', async () => {
    const spy = vi
      .spyOn(conversationsApi, 'getMessages')
      .mockRejectedValueOnce(new Error('Request timed out'))
      .mockRejectedValueOnce(new Error('Request timed out'));

    const { result } = renderHook(() => useMessages('conv-123'), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 5000 });
    expect(result.current.isLoading).toBe(false);
    expect(spy).toHaveBeenCalledWith('conv-123', null, 25, null, undefined);
  });

  it('calls offline sync, retry, structured search, and delivery endpoints', async () => {
    const getSpy = vi
      .spyOn(http, 'get')
      .mockResolvedValueOnce({ data: { items: [], hasMore: false, nextCursor: null } })
      .mockResolvedValueOnce({
        data: { items: [], page: 0, size: 30, total: 0, hasMore: false },
      })
      .mockResolvedValueOnce({
        data: [
          {
            messageId: 'msg-1',
            userId: 'user-2',
            state: 'READ',
            sentAt: '2026-12-29T10:00:00Z',
            deliveredAt: '2026-12-29T10:00:05Z',
            readAt: '2026-12-29T10:00:10Z',
          },
        ],
      });
    const postSpy = vi
      .spyOn(http, 'post')
      .mockResolvedValueOnce({ data: { id: 'msg-1', clientMessageId: 'cid-1' } })
      .mockResolvedValueOnce({ data: undefined });

    await conversationsApi.syncMessages('conv-123', 42, 100);
    await conversationsApi.searchMessages('conv-123', {
      q: 'invoice',
      type: 'FILE',
      senderId: 'user-2',
      page: 0,
      size: 30,
    });
    const delivery = await conversationsApi.getMessageDeliveryStatus('msg-1');
    await conversationsApi.retryMessage('conv-123', {
      conversationId: 'conv-123',
      clientMessageId: 'cid-1',
      content: 'Hello',
      type: 'TEXT',
    });
    await conversationsApi.markMessageDelivered('msg-1');

    expect(getSpy).toHaveBeenNthCalledWith(1, '/conversations/conv-123/messages/sync', {
      params: { afterSeq: 42, limit: 100 },
    });
    expect(getSpy).toHaveBeenNthCalledWith(2, '/conversations/conv-123/messages/search', {
      params: { q: 'invoice', type: 'FILE', senderId: 'user-2', page: 0, size: 30 },
    });
    expect(getSpy).toHaveBeenNthCalledWith(3, '/messages/msg-1/delivery-status');
    expect(delivery[0]?.state).toBe('READ');
    expect(postSpy).toHaveBeenNthCalledWith(1, '/conversations/conv-123/messages/retry', {
      conversationId: 'conv-123',
      clientMessageId: 'cid-1',
      content: 'Hello',
      type: 'TEXT',
    });
    expect(postSpy).toHaveBeenNthCalledWith(2, '/messages/msg-1/delivered');
  });
});
