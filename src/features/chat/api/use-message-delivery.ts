import { useQuery } from '@tanstack/react-query';
import { conversationsApi, type MessageDeliveryStatus } from './conversations-api';

export function useMessageDeliveryStatus(messageId: string | null) {
  return useQuery<MessageDeliveryStatus[]>({
    queryKey: ['message-delivery', messageId],
    queryFn: () => conversationsApi.getMessageDeliveryStatus(messageId!),
    enabled: Boolean(messageId),
    staleTime: 5_000,
  });
}
