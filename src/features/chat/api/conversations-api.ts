import { http } from '@/shared/api/http-client';

export type MessageType = 'TEXT' | 'IMAGE' | 'FILE' | 'VOICE' | 'CALL' | 'SYSTEM' | string;

export type LastMessage = {
  id: string;
  senderId: string | null;
  type: MessageType;
  content: string | null;
  createdAt: string;
  deleted: boolean;
};

export type Conversation = {
  id: string;
  type: 'DIRECT' | 'GROUP' | 'AI' | string;
  title: string | null;
  avatarUrl: string | null;
  directKey: string | null;
  createdBy: string;
  lastSeq: number;
  lastMessageAt: string | null;
  lastMessage?: LastMessage | null;
  createdAt: string;
  status: string;
  targetUserId?: string;
  targetUsername?: string;
  targetDisplayName?: string;
  targetAvatarUrl?: string;
};

export type ConversationMember = {
  conversationId: string;
  userId: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER' | string;
  lastReadSeq: number;
  mutedUntil: string | null;
  joinedAt: string;
  leftAt: string | null;
  pinnedAt: string | null;
  archivedAt: string | null;
  hiddenAt?: string | null;
};

export type HideScope = 'ALL' | 'USER' | 'CONVERSATION';

export type HideConversationsRequest = {
  scope: HideScope;
  conversationId?: string;
  userId?: string;
};

export type ConversationsResponse = {
  items: Conversation[];
  hasMore: boolean;
  nextCursor: string | null;
};

export type MessageReactionUser = {
  id: string;
  username: string | null;
  displayName: string | null;
};

export type MessageReaction = {
  emoji: string;
  count: number;
  users: MessageReactionUser[];
};

export type MessageReply = {
  id: string;
  senderId: string;
  senderUsername: string | null;
  senderDisplayName: string | null;
  content: string | null;
  deleted: boolean;
};

export type MessageAttachment = {
  id: string;
  storageKey: string;
  fileName?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
};

export type Message = {
  id: string;
  conversationId: string;
  senderId?: string | null;
  aiGenerated?: boolean;
  forwarded?: boolean;
  senderUsername?: string | null;
  senderDisplayName?: string | null;
  seq: number;
  clientMessageId: string | null;
  type: MessageType;
  content: string | null;
  replyToId: string | null;
  replyTo?: MessageReply | null;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  deleted?: boolean;
  reactions?: MessageReaction[] | Record<string, string[]>;
  attachments?: MessageAttachment[];
  status?: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  localPreviewUrl?: string;
};

export type SendMessageRequest = {
  conversationId: string;
  clientMessageId?: string;
  type?: MessageType;
  content?: string | null;
  replyToId?: string | null;
  storageKey?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
};

export type MessagesResponse = {
  items: Message[];
  hasMore: boolean;
  nextCursor: string | null;
};

export type DeliveryState = 'SENT' | 'DELIVERED' | 'READ';

export type MessageDeliveryStatus = {
  messageId: string;
  userId: string;
  state: DeliveryState;
  sentAt: string;
  deliveredAt: string | null;
  readAt: string | null;
};

export type MessageSearchParams = {
  q?: string;
  type?: string;
  senderId?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
};

export type MessageSearchPageResponse = {
  items: Message[];
  page: number;
  size: number;
  total: number;
  hasMore: boolean;
};

export type ForwardMessageRequest = {
  destinationConversationIds: string[];
  clientMessageId: string;
};

export const conversationsApi = {
  getConversations: async (
    cursor?: string | null,
    limit: number = 50,
    q?: string,
  ): Promise<ConversationsResponse> => {
    const params = new URLSearchParams();
    if (cursor) params.append('cursor', cursor);
    if (limit) params.append('limit', limit.toString());
    if (q && q.trim()) params.append('q', q.trim());

    const response = await http.get(`/conversations?${params.toString()}`);
    return response.data;
  },

  getConversation: async (id: string): Promise<Conversation> => {
    const response = await http.get(`/conversations/${id}`);
    return response.data;
  },

  startDirectMessage: async (targetUserId: string): Promise<Conversation> => {
    const response = await http.post('/conversations/direct', { targetUserId });
    return response.data;
  },

  createGroupMessage: async (data: {
    title: string;
    memberIds: string[];
  }): Promise<Conversation> => {
    const response = await http.post('/conversations/group', data);
    return response.data;
  },

  updateConversation: async (
    id: string,
    data: { title?: string; avatarUrl?: string },
  ): Promise<Conversation> => {
    const response = await http.patch(`/conversations/${id}`, data);
    return response.data;
  },

  getMembers: async (id: string): Promise<ConversationMember[]> => {
    const response = await http.get(`/conversations/${id}/members`);
    return response.data;
  },

  addGroupMembers: async (conversationId: string, memberIds: string[]): Promise<void> => {
    await http.post(`/conversations/${conversationId}/members`, { memberIds });
  },

  removeMember: async (conversationId: string, userId: string): Promise<void> => {
    await http.delete(`/conversations/${conversationId}/members/${userId}`);
  },

  leaveConversation: async (id: string): Promise<void> => {
    await http.delete(`/conversations/${id}`);
  },

  updateMemberRole: async (
    conversationId: string,
    userId: string,
    role: 'ADMIN' | 'MEMBER',
  ): Promise<void> => {
    await http.patch(`/conversations/${conversationId}/members/${userId}/role`, { role });
  },

  muteConversation: async (id: string, mutedUntil: string): Promise<void> => {
    await http.put(`/conversations/${id}/mute`, { mutedUntil });
  },

  unmuteConversation: async (id: string): Promise<void> => {
    await http.delete(`/conversations/${id}/mute`);
  },

  pinConversation: async (id: string): Promise<void> => {
    await http.put(`/conversations/${id}/pin`);
  },

  unpinConversation: async (id: string): Promise<void> => {
    await http.delete(`/conversations/${id}/pin`);
  },

  archiveConversation: async (id: string): Promise<void> => {
    await http.put(`/conversations/${id}/archive`);
  },

  unarchiveConversation: async (id: string): Promise<void> => {
    await http.delete(`/conversations/${id}/archive`);
  },

  hideConversations: async (data: HideConversationsRequest): Promise<number> => {
    const response = await http.put('/conversations/hide', data);
    return response.data;
  },

  unhideConversations: async (data: HideConversationsRequest): Promise<number> => {
    const response = await http.delete('/conversations/hide', { data });
    return response.data;
  },

  getUnreadCount: async (): Promise<{ unreadCount: number }> => {
    const response = await http.get('/conversations/unread-count');
    return response.data;
  },

  // Messages
  getMessages: async (
    conversationId: string,
    beforeSeq?: string | null,
    limit: number = 25,
    afterSeq?: string | null,
    q?: string,
  ): Promise<MessagesResponse> => {
    const params = new URLSearchParams();
    if (beforeSeq) params.append('beforeSeq', beforeSeq);
    if (afterSeq) params.append('afterSeq', afterSeq);
    if (limit) params.append('limit', limit.toString());
    if (q && q.trim()) params.append('q', q.trim());

    const response = await http.get(
      `/conversations/${conversationId}/messages?${params.toString()}`,
      { timeout: 35_000 },
    );
    return response.data;
  },

  sendMessage: async (conversationId: string, data: SendMessageRequest): Promise<Message> => {
    const response = await http.post(`/conversations/${conversationId}/messages`, data);
    return response.data;
  },

  syncMessages: async (
    conversationId: string,
    afterSeq: number = 0,
    limit: number = 100,
  ): Promise<MessagesResponse> => {
    const response = await http.get<MessagesResponse>(
      `/conversations/${conversationId}/messages/sync`,
      { params: { afterSeq, limit } },
    );
    return response.data;
  },

  retryMessage: async (conversationId: string, data: SendMessageRequest): Promise<Message> => {
    const response = await http.post<Message>(
      `/conversations/${conversationId}/messages/retry`,
      data,
    );
    return response.data;
  },

  forwardMessage: async (messageId: string, data: ForwardMessageRequest): Promise<Message[]> => {
    const response = await http.post<Message[]>(`/messages/${messageId}/forward`, data);
    return response.data;
  },

  searchMessages: async (
    conversationId: string,
    params: MessageSearchParams = {},
  ): Promise<MessageSearchPageResponse> => {
    const query: Record<string, string | number> = {
      page: params.page ?? 0,
      size: params.size ?? 30,
    };
    if (params.q && params.q.trim()) query.q = params.q.trim();
    if (params.type && params.type !== 'ALL') query.type = params.type;
    if (params.senderId && params.senderId !== 'ALL') query.senderId = params.senderId;
    if (params.from) query.from = params.from;
    if (params.to) query.to = params.to;

    const response = await http.get<MessageSearchPageResponse>(
      `/conversations/${conversationId}/messages/search`,
      { params: query },
    );
    return response.data;
  },

  markMessageDelivered: async (messageId: string): Promise<void> => {
    await http.post(`/messages/${messageId}/delivered`);
  },

  getMessageDeliveryStatus: async (messageId: string): Promise<MessageDeliveryStatus[]> => {
    const response = await http.get<MessageDeliveryStatus[]>(
      `/messages/${messageId}/delivery-status`,
    );
    return Array.isArray(response.data) ? response.data : [];
  },

  markConversationRead: async (conversationId: string, upToSeq: number): Promise<void> => {
    await http.post(`/conversations/${conversationId}/read`, { upToSeq });
  },

  getMessage: async (id: string): Promise<Message> => {
    const response = await http.get(`/messages/${id}`);
    return response.data;
  },

  editMessage: async (id: string, content: string): Promise<Message> => {
    const response = await http.patch(`/messages/${id}`, { content });
    return response.data;
  },

  deleteMessage: async (messageId: string): Promise<void> => {
    await http.delete(`/messages/${messageId}`);
  },

  addReaction: async (messageId: string, emoji: string): Promise<void> => {
    await http.post(`/messages/${messageId}/reactions`, { emoji });
  },

  removeReaction: async (messageId: string, emoji: string): Promise<void> => {
    await http.delete(`/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`);
  },
};
