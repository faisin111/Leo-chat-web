import { Button } from '@/shared/ui/button';
import {
  Phone,
  Video,
  Info,
  Smile,
  Paperclip,
  Send,
  Loader2,
  UserPlus,
  Trash2,
  ArrowLeft,
  MoreVertical,
  Pin,
  Bell,
  BellOff,
  Archive,
  Edit3,
  Users,
  Search,
  CornerUpLeft,
  Pencil,
  Check,
  CheckCheck,
  Clock,
  AlertCircle,
  X,
  FileText,
  ExternalLink,
  HardDrive,
  UploadCloud,
  Image as ImageIcon,
  Mic,
  EyeOff,
  PhoneIncoming,
  PhoneOutgoing,
  RefreshCw,
  Forward,
} from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { Skeleton } from '@/shared/ui/skeleton';
import { Avatar } from '@/shared/ui/avatar';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef, useMemo } from 'react';
import type { KeyboardEvent, DragEvent, ChangeEvent, ClipboardEvent } from 'react';
import {
  conversationsApi,
  useSendMessage,
  useMessages,
  useSearchMessages,
  useDeleteMessage,
  useEditMessage,
  useMessageReactions,
  useConversations,
  useConversationDetails,
  useConversationMembers,
  useMuteConversation,
  usePinConversation,
  useArchiveConversation,
  useHideConversation,
  useTypingStore,
} from '@/features/chat';
import type {
  Message,
  MessageType,
  MessageReaction,
  MessageReactionUser,
  SendMessageRequest,
} from '@/features/chat';
import { useSession } from '@/features/auth';
import { format } from 'date-fns';
import { AddMembersModal } from './components/AddMembersModal';
import { EditGroupModal } from './components/EditGroupModal';
import { AttachmentModal, formatFileSize } from './components/AttachmentModal';
import type { AttachmentData } from './components/AttachmentModal';
import { UserProfileSidebar } from './components/UserProfileSidebar';
import { MessageDeliveryModal } from './components/MessageDeliveryModal';
import { VoiceMessagePlayer } from './components/VoiceMessagePlayer';
import { VoiceRecorderBar } from './components/VoiceRecorderBar';
import { mediaApi, useMediaDownloadUrl } from '@/features/media';
import { AiRotatingIcon, useAiChat } from '@/features/ai';
import { showApiError, formatApiError } from '@/shared/api/api-error';
import { useUserById, useSearchUsers, usePresence, usePrivacySettings } from '@/features/users';
import { wsService } from '@/shared/api/websocket';
import { useRealtimeStatus } from '@/shared/api/use-realtime-status';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useCallStore } from '@/features/calls';

const QUICK_REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

const normalizeMessageReactions = (
  reactions?: MessageReaction[] | Record<string, string[]>,
): MessageReaction[] => {
  if (!reactions) return [];
  if (Array.isArray(reactions)) return reactions;
  if (typeof reactions === 'object') {
    return Object.entries(reactions).map(([emoji, userIds]) => ({
      emoji,
      count: userIds.length,
      users: userIds.map((id) => ({ id, username: null, displayName: null })),
    }));
  }
  return [];
};

const ChatMessageImage = ({
  msg,
  onPreview,
}: {
  msg: Message;
  onPreview: (url: string) => void;
}) => {
  const attachment = msg.attachments?.[0];
  const fallbackUrl = (msg.content || '').split('\n')[0] || '';
  const { url, isLoading } = useMediaDownloadUrl(attachment?.storageKey, fallbackUrl || null);
  const caption = msg.attachments?.length
    ? msg.content
    : msg.content?.includes('\n')
      ? msg.content.substring(msg.content.indexOf('\n') + 1)
      : null;

  const displayUrl = msg.localPreviewUrl || url || fallbackUrl;
  const isSending = msg.status === 'sending';

  return (
    <div className="space-y-1">
      {isLoading && !displayUrl ? (
        <div className="w-56 h-36 rounded-xl bg-muted/70 animate-pulse flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : displayUrl ? (
        <div className="relative inline-block overflow-hidden rounded-xl">
          <button
            type="button"
            onClick={() => onPreview(displayUrl)}
            className="block p-0 bg-transparent border-none cursor-pointer rounded-xl overflow-hidden hover:opacity-95 transition-opacity"
            title="Click to view full image"
          >
            <img
              src={displayUrl}
              alt={attachment?.fileName || 'Shared attachment'}
              className="max-w-xs sm:max-w-sm rounded-xl object-cover max-h-60"
            />
          </button>
          {isSending && (
            <div className="absolute inset-0 bg-black/35 backdrop-blur-[1px] flex items-center justify-center rounded-xl pointer-events-none transition-all">
              <div className="bg-black/60 text-white rounded-full p-2 flex items-center justify-center shadow-md">
                <Loader2 className="w-5 h-5 animate-spin text-white" />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-xs italic text-muted-foreground">Image unavailable</div>
      )}
      {caption && <p className="text-xs pt-1 break-words">{caption}</p>}
    </div>
  );
};

const ChatMessageVoice = ({ msg, isOwn }: { msg: Message; isOwn: boolean }) => {
  const attachment = msg.attachments?.[0];
  const fallbackUrl = (msg.content || '').split('\n')[0] || '';
  const { url, isLoading } = useMediaDownloadUrl(attachment?.storageKey, fallbackUrl || null);
  const caption = msg.attachments?.length
    ? msg.content
    : msg.content?.includes('\n')
      ? msg.content.substring(msg.content.indexOf('\n') + 1)
      : null;

  const audioUrl = msg.localPreviewUrl || url || fallbackUrl;

  return (
    <VoiceMessagePlayer
      audioUrl={audioUrl}
      storageKey={attachment?.storageKey}
      isOwn={isOwn}
      caption={caption}
      isLoadingUrl={isLoading && !audioUrl}
    />
  );
};

const ChatMessageFile = ({ msg, isOwn }: { msg: Message; isOwn: boolean }) => {
  const attachment = msg.attachments?.[0];
  const [rawFileUrl, ...captionParts] = (msg.content || '').split('\n');
  const fallbackUrl = rawFileUrl && rawFileUrl.startsWith('http') ? rawFileUrl : '#';
  const { url, isLoading } = useMediaDownloadUrl(
    attachment?.storageKey,
    fallbackUrl !== '#' ? fallbackUrl : null,
  );

  const cleanFileName =
    attachment?.fileName ||
    decodeURIComponent((fallbackUrl.split('?')[0] || '').split('/').pop() || 'Document');
  const fileCaption = attachment ? msg.content : captionParts.join('\n');
  const sizeText = attachment?.sizeBytes ? formatFileSize(attachment.sizeBytes) : null;
  const targetHref = msg.localPreviewUrl || url || fallbackUrl;
  const isSending = msg.status === 'sending';

  return (
    <div className="space-y-1.5">
      <a
        href={targetHref}
        target="_blank"
        rel="noreferrer"
        download={cleanFileName}
        className={`flex items-center space-x-2.5 p-2 rounded-xl transition-colors ${
          isOwn
            ? 'bg-white/15 hover:bg-white/25 text-white'
            : 'bg-card hover:bg-muted text-card-foreground border border-border shadow-2xs'
        }`}
      >
        {isSending ? (
          <Loader2
            className={`w-6 h-6 shrink-0 animate-spin ${isOwn ? 'text-white' : 'text-primary'}`}
          />
        ) : (
          <FileText className={`w-6 h-6 shrink-0 ${isOwn ? 'text-white' : 'text-primary'}`} />
        )}
        <div className="min-w-0 pr-2">
          <span className="text-xs font-semibold block truncate max-w-[170px]">
            {cleanFileName}
          </span>
          <span className="text-[10px] opacity-75">
            {isSending
              ? 'Uploading...'
              : isLoading
                ? 'Loading link...'
                : sizeText
                  ? `${sizeText} • Click to download`
                  : 'Click to view or download'}
          </span>
        </div>
        {isSending ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin opacity-60 shrink-0" />
        ) : isLoading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin opacity-60 shrink-0" />
        ) : (
          <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
        )}
      </a>
      {fileCaption && <p className="text-xs pt-0.5 px-0.5 break-words">{fileCaption}</p>}
    </div>
  );
};

export const ConversationPage = () => {
  const { conversationId } = useParams<{ conversationId: string }>();
  const [content, setContent] = useState('');
  const [isAddMembersOpen, setIsAddMembersOpen] = useState(false);
  const [isEditGroupOpen, setIsEditGroupOpen] = useState(false);
  const [isAttachmentModalOpen, setIsAttachmentModalOpen] = useState(false);
  const [pendingAttachmentFile, setPendingAttachmentFile] = useState<File | null>(null);
  const [isAttachmentMenuOpen, setIsAttachmentMenuOpen] = useState(false);
  const [isWindowDragOver, setIsWindowDragOver] = useState(false);
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const [isProfileSidebarOpen, setIsProfileSidebarOpen] = useState(false);
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [isVoiceUploading, setIsVoiceUploading] = useState(false);

  const imageFileInputRef = useRef<HTMLInputElement>(null);
  const docFileInputRef = useRef<HTMLInputElement>(null);
  const attachmentMenuRef = useRef<HTMLDivElement>(null);

  // In-chat search state
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [messageSearchQuery, setMessageSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [searchTypeFilter, setSearchTypeFilter] = useState<string>('ALL');
  const [searchSenderFilter, setSearchSenderFilter] = useState<string>('ALL');
  const [searchDateRange, setSearchDateRange] = useState<'ALL' | '24H' | '7D' | '30D'>('ALL');
  const [deliveryModalMessageId, setDeliveryModalMessageId] = useState<string | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<Message | null>(null);
  const [forwardDestinationIds, setForwardDestinationIds] = useState<string[]>([]);
  const [isForwarding, setIsForwarding] = useState(false);
  const [retryingClientId, setRetryingClientId] = useState<string | null>(null);
  const deliveredIdsRef = useRef<Set<string>>(new Set());
  const failedPayloadsRef = useRef<Map<string, SendMessageRequest>>(new Map());

  // Reply and Edit state
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');

  // Image preview modal state
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  // Optimistic reaction overrides: messageId -> MessageReaction[]
  const [reactionOverrides, setReactionOverrides] = useState<Record<string, MessageReaction[]>>({});

  const typingUsersRecord = useTypingStore((s) =>
    conversationId ? s.typingByConversation[conversationId] : undefined,
  );
  const typingUsers = typingUsersRecord || {};
  const [liveMessages, setLiveMessages] = useState<Message[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // In-chat search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(messageSearchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [messageSearchQuery]);

  const sendMessage = useSendMessage(conversationId || '');
  const deleteMessage = useDeleteMessage(conversationId || '');
  const editMessage = useEditMessage(conversationId || '');
  const aiChat = useAiChat(conversationId || '');
  const { addReaction, removeReaction } = useMessageReactions(conversationId || '');

  const {
    data,
    isLoading,
    isError: isMessagesError,
    error: messagesError,
    refetch: refetchMessages,
    isRefetching: isMessagesRefetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useMessages(conversationId || '');

  const searchTimeBounds = useMemo(() => {
    if (searchDateRange === 'ALL') return { from: undefined, to: undefined };
    const now = Date.now();
    const hours = searchDateRange === '24H' ? 24 : searchDateRange === '7D' ? 24 * 7 : 24 * 30;
    return {
      from: new Date(now - hours * 60 * 60 * 1000).toISOString(),
      to: new Date(now + 60_000).toISOString(),
    };
  }, [searchDateRange]);

  const isAdvancedSearchActive = Boolean(
    isSearchOpen &&
    (debouncedSearchQuery.trim() ||
      searchTypeFilter !== 'ALL' ||
      searchSenderFilter !== 'ALL' ||
      searchDateRange !== 'ALL'),
  );

  const {
    data: searchMessagesData,
    isLoading: isSearchLoading,
    hasNextPage: hasMoreSearch,
    fetchNextPage: fetchMoreSearch,
    isFetchingNextPage: isFetchingMoreSearch,
  } = useSearchMessages(
    conversationId || '',
    {
      q: debouncedSearchQuery,
      type: searchTypeFilter,
      senderId: searchSenderFilter,
      from: searchTimeBounds.from,
      to: searchTimeBounds.to,
    },
    isAdvancedSearchActive,
  );

  const isRealtimeConnected = useRealtimeStatus();
  const { data: privacySettings } = usePrivacySettings();
  const currentUser = useSession((s) => s.user);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: conversationsData } = useConversations();
  const { data: conversationDetail } = useConversationDetails(conversationId);
  const { data: members } = useConversationMembers(conversationId);

  const { pin, unpin, isLoading: isPinLoading } = usePinConversation();
  const { mute, unmute, isLoading: isMuteLoading } = useMuteConversation();
  const { archive, unarchive, isLoading: isArchiveLoading } = useArchiveConversation();
  const { hide: hideConversation, isHiding: isHideLoading } = useHideConversation();

  const conversation =
    conversationDetail ||
    conversationsData?.pages.flatMap((p) => p.items).find((c) => c.id === conversationId);
  const isGroup = conversation?.type === 'GROUP';

  const currentMember = members?.find((m) => m.userId === currentUser?.id);
  const isPinned = currentMember?.pinnedAt != null;
  const isMuted =
    currentMember?.mutedUntil != null && new Date(currentMember.mutedUntil) > new Date();
  const isArchived = currentMember?.archivedAt != null;
  const isGroupAdmin = currentMember?.role === 'OWNER' || currentMember?.role === 'ADMIN';

  // Target member for read receipts in direct messages
  const targetMember = members?.find((m) => m.userId !== currentUser?.id);

  // Clear live messages & reset state when changing conversations
  useEffect(() => {
    setLiveMessages([]);
    setIsProfileSidebarOpen(false);
    setReplyingTo(null);
    setEditingMessageId(null);
    setIsSearchOpen(false);
    setMessageSearchQuery('');
    setSearchTypeFilter('ALL');
    setSearchSenderFilter('ALL');
    setSearchDateRange('ALL');
    setDeliveryModalMessageId(null);
    deliveredIdsRef.current.clear();
    failedPayloadsRef.current.clear();
    setIsAttachmentMenuOpen(false);
    setPendingAttachmentFile(null);
    setIsWindowDragOver(false);
    setIsVoiceRecording(false);
    setIsVoiceUploading(false);
  }, [conversationId]);

  // Close attachment menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (attachmentMenuRef.current && !attachmentMenuRef.current.contains(e.target as Node)) {
        setIsAttachmentMenuOpen(false);
      }
    };
    if (isAttachmentMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isAttachmentMenuOpen]);

  useEffect(() => {
    // `fallbackConversationId` is only set for sources already scoped to this
    // conversation (its topic). Unscoped events (acks) must name their conversation.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleIncomingMessage = (rawMsg: any, fallbackConversationId?: string) => {
      const rawObj = rawMsg.payload || rawMsg;
      let msg = rawObj;
      if (typeof rawObj === 'string') {
        try {
          msg = JSON.parse(rawObj);
        } catch {
          msg = { content: rawObj };
        }
      }

      if (!msg) return;

      // Intercept typing events
      if (msg.type === 'TYPING' || msg.isTyping || msg.action === 'TYPING') {
        const uid = msg.userId || msg.senderId;
        if (uid && uid !== currentUser?.id && conversationId) {
          useTypingStore.getState().setTyping(conversationId, {
            userId: uid,
            username: msg.username,
            isTyping: true,
          });
        }
        return;
      }

      const targetId = msg.conversationId || msg.groupId || msg.chatId || fallbackConversationId;

      if (conversationId && targetId === conversationId) {
        const normalizedMsg: Message = {
          ...msg,
          id: msg.id || msg.messageId || crypto.randomUUID(),
          conversationId: targetId,
          content: msg.content != null ? msg.content || msg.text || msg.message || '' : null,
          senderId: msg.senderId || msg.sender_id || msg.userId || '',
          senderUsername: msg.senderUsername || null,
          senderDisplayName: msg.senderDisplayName || null,
          createdAt:
            msg.createdAt ||
            msg.timestamp ||
            msg.created_at ||
            msg.sentAt ||
            new Date().toISOString(),
          type: msg.type || 'TEXT',
          clientMessageId: msg.clientMessageId || null,
          replyToId: msg.replyToId || null,
          replyTo: msg.replyTo || null,
          reactions: msg.reactions || [],
          editedAt: msg.editedAt || null,
          deletedAt: msg.deletedAt || null,
          deleted: !!msg.deleted || msg.deletedAt != null,
          seq: typeof msg.seq === 'number' && msg.seq < 1000000000 ? msg.seq : 0,
          attachments: msg.attachments || [],
        };

        setLiveMessages((prev) => {
          const index = prev.findIndex(
            (m) =>
              m.id === normalizedMsg.id ||
              (normalizedMsg.clientMessageId &&
                m.clientMessageId === normalizedMsg.clientMessageId),
          );
          if (index !== -1) {
            const next = [...prev];
            next[index] = normalizedMsg;
            return next;
          }
          return [normalizedMsg, ...prev];
        });

        // Acknowledge receipt for incoming messages from other users
        if (
          normalizedMsg.senderId &&
          normalizedMsg.senderId !== currentUser?.id &&
          normalizedMsg.id &&
          !deliveredIdsRef.current.has(normalizedMsg.id)
        ) {
          deliveredIdsRef.current.add(normalizedMsg.id);
          conversationsApi.markMessageDelivered(normalizedMsg.id).catch(() => {});
        }
      }

      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
    };

    const cleanupMessages = wsService.subscribe(
      `/topic/conversations.${conversationId}`,
      (rawMsg: unknown) => handleIncomingMessage(rawMsg, conversationId),
    );

    const cleanupTypingSub = wsService.subscribe(
      `/topic/conversations.${conversationId}.typing`,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (rawMsg: any) => {
        const msg = rawMsg.payload || rawMsg;
        const uid = msg.userId || msg.senderId || 'typing';

        if (
          uid === currentUser?.id ||
          (currentUser?.username && msg.username === currentUser.username)
        ) {
          return;
        }

        if (conversationId) {
          useTypingStore.getState().setTyping(conversationId, {
            userId: uid,
            username: msg.username,
            isTyping: !!msg.isTyping,
          });
        }
      },
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cleanupAcks = wsService.addAckListener((ack: any) => {
      const ackConvId = ack?.conversationId || ack?.chatId;
      if (ackConvId && ackConvId === conversationId) {
        if (ack?.id && ack?.clientMessageId) {
          handleIncomingMessage(ack);
        }
        queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      } else if (!ackConvId) {
        // Ack names no conversation: never insert it here, just resync from the server.
        queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      }
    });

    const cleanupErrors = wsService.addErrorListener((err) => {
      toast.error('Chat Error', {
        description: err.message || 'An error occurred during real-time messaging',
        duration: 5000,
      });
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cleanupNotifications = wsService.addNotificationListener((notif: any) => {
      if (notif?.message) {
        toast.info(notif.message);
      }
    });

    return () => {
      cleanupMessages();
      cleanupTypingSub();
      cleanupAcks();
      cleanupErrors();
      cleanupNotifications();
    };
  }, [conversationId, queryClient, currentUser?.id, currentUser?.username]);

  // Stop typing indicator on conversation switch or unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (conversationId) {
        wsService.sendChatTyping(conversationId, false);
      }
    };
  }, [conversationId]);

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Combine live and historical messages, deduplicating carefully
  const historicalMessages = useMemo(() => data?.pages.flatMap((p) => p.items) || [], [data]);
  const allMessagesMap = useMemo(() => {
    const map = new Map<string, Message>();
    historicalMessages.forEach((m) => {
      const key = m.id || m.clientMessageId || Math.random().toString();
      map.set(key, m);
    });
    liveMessages.forEach((m) => {
      if (m.id && map.has(m.id)) {
        map.set(m.id, { ...map.get(m.id), ...m });
        return;
      }
      if (m.clientMessageId && map.has(m.clientMessageId)) {
        map.set(m.clientMessageId, { ...map.get(m.clientMessageId), ...m });
        return;
      }
      const key = m.id || m.clientMessageId || Math.random().toString();
      const isDuplicateFallback = Array.from(map.values()).some(
        (existing) =>
          existing.senderId === m.senderId &&
          existing.content === m.content &&
          Math.abs(new Date(existing.createdAt).getTime() - new Date(m.createdAt).getTime()) < 5000,
      );
      if (!map.has(key) && !isDuplicateFallback) {
        map.set(key, m);
      }
    });
    return map;
  }, [historicalMessages, liveMessages]);

  const allMessages = useMemo(() => {
    return Array.from(allMessagesMap.values()).sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : Date.now();
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : Date.now();
      return timeB - timeA;
    });
  }, [allMessagesMap]);

  const searchedMessages = useMemo(
    () => searchMessagesData?.pages.flatMap((p) => p.items) ?? [],
    [searchMessagesData],
  );
  const searchTotal = searchMessagesData?.pages[0]?.total ?? searchedMessages.length;
  const displayedMessages = isAdvancedSearchActive ? searchedMessages : allMessages;

  // Derive other user's ID for 1-on-1 direct conversation
  const directKeyUserId = useMemo(() => {
    if (!conversation?.directKey) return undefined;
    const uuids = conversation.directKey.match(
      /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g,
    );
    if (!uuids) return undefined;
    return uuids.find((id) => id.toLowerCase() !== currentUser?.id?.toLowerCase());
  }, [conversation?.directKey, currentUser?.id]);

  const targetUsername = conversation?.targetUsername;
  const knownOtherUserId = conversation?.targetUserId || directKeyUserId || targetMember?.userId;
  const { data: searchResults } = useSearchUsers(targetUsername || '', {
    enabled: Boolean(targetUsername && !knownOtherUserId),
  });
  const usernameMatchedUser = targetUsername
    ? searchResults?.find((u) => u.username?.toLowerCase() === targetUsername.toLowerCase())
    : undefined;

  const otherUserId = !isGroup
    ? knownOtherUserId ||
      usernameMatchedUser?.id ||
      allMessages.find((m) => m.senderId && m.senderId !== currentUser?.id)?.senderId ||
      (conversation?.createdBy && conversation.createdBy !== currentUser?.id
        ? conversation.createdBy
        : undefined)
    : undefined;

  const { data: targetUserProfile, isLoading: isTargetUserLoading } = useUserById(otherUserId);
  const presenceUserIds = useMemo(
    () => (!isGroup && otherUserId ? [otherUserId] : []),
    [isGroup, otherUserId],
  );
  const { isOnline: isPresenceOnline, getLastSeenText } = usePresence(presenceUserIds);
  const isOtherUserOnline = !isGroup && Boolean(otherUserId && isPresenceOnline(otherUserId));
  const otherUserPresenceText = !isGroup && otherUserId ? getLastSeenText(otherUserId) : 'Offline';

  const headerName = isGroup
    ? conversation?.title || 'Group Conversation'
    : conversation?.targetDisplayName ||
      conversation?.targetUsername ||
      targetUserProfile?.displayName ||
      targetUserProfile?.username ||
      'Direct Message';

  const headerAvatar = isGroup
    ? conversation?.avatarUrl
    : conversation?.targetAvatarUrl ||
      targetUserProfile?.profilePictureUrl ||
      conversation?.avatarUrl;

  const headerInitials = (headerName || 'U').substring(0, 2).toUpperCase();

  const isUserTyping = otherUserId && typingUsers[otherUserId];

  const headerSubtitle = isGroup
    ? `${members?.length || 0} members`
    : isUserTyping
      ? 'typing...'
      : isOtherUserOnline
        ? targetUserProfile?.username
          ? `Active now · @${targetUserProfile.username}`
          : 'Active now'
        : otherUserPresenceText !== 'Offline'
          ? targetUserProfile?.username
            ? `${otherUserPresenceText} · @${targetUserProfile.username}`
            : otherUserPresenceText
          : targetUserProfile?.username
            ? `@${targetUserProfile.username}${targetUserProfile.region ? ` · ${targetUserProfile.region}` : ''}`
            : conversation?.targetUsername
              ? `@${conversation.targetUsername}`
              : 'Click to view profile';

  // Initiate WebRTC Call
  const handleStartCall = (isVideo: boolean) => {
    if (isGroup) {
      toast.info('Calling is currently supported for direct 1-on-1 conversations');
      return;
    }
    if (!conversationId || !otherUserId) {
      toast.error('Unable to initiate call: participant not found');
      return;
    }
    useCallStore
      .getState()
      .startCall(conversationId, otherUserId, headerName, headerAvatar, isVideo);
  };

  // Sending text message
  const handleSend = () => {
    const trimmed = content.trim();
    if (!trimmed || !conversationId) return;

    // Check for /ai prompt shortcut to chat directly with Gemini assistant
    if (trimmed.toLowerCase().startsWith('/ai')) {
      const aiPrompt = trimmed.replace(/^\/ai\s*/i, '').trim();
      if (!aiPrompt) {
        toast.info('Please enter a question or instruction after /ai');
        return;
      }
      setContent('');
      setReplyingTo(null);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (conversationId) {
        wsService.sendChatTyping(conversationId, false);
      }
      const clientMessageId = `ai-prompt-${Date.now()}`;
      aiChat.mutate({ prompt: aiPrompt, clientMessageId });
      toast.info('Asking Leo AI...');
      return;
    }

    const optimisticId = crypto.randomUUID();
    const replyId = replyingTo?.id || null;

    const optimisticMsg: Message = {
      id: optimisticId,
      conversationId,
      senderId: currentUser?.id || '',
      seq: 0,
      clientMessageId: optimisticId,
      type: 'TEXT',
      content: trimmed,
      replyToId: replyId,
      createdAt: new Date().toISOString(),
      editedAt: null,
      deletedAt: null,
    };

    setLiveMessages((prev) => [optimisticMsg, ...prev]);
    setContent('');
    setReplyingTo(null);

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    if (conversationId) {
      wsService.sendChatTyping(conversationId, false);
    }

    const sentViaWs = wsService.sendChatMessage({
      conversationId,
      clientMessageId: optimisticId,
      content: trimmed,
      type: 'TEXT',
      replyToId: replyId,
    });

    if (!sentViaWs) {
      const payload: SendMessageRequest = {
        conversationId,
        content: trimmed,
        type: 'TEXT',
        clientMessageId: optimisticId,
        replyToId: replyId,
      };
      sendMessage.mutate(payload, {
        onError: () => {
          failedPayloadsRef.current.set(optimisticId, payload);
          setLiveMessages((prev) =>
            prev.map((m) =>
              m.id === optimisticId || m.clientMessageId === optimisticId
                ? { ...m, status: 'failed' }
                : m,
            ),
          );
        },
      });
    }
  };

  const handleRetryFailedMessage = async (msg: Message) => {
    if (!conversationId) return;
    const key = msg.clientMessageId || msg.id;
    const payload: SendMessageRequest = failedPayloadsRef.current.get(key) ?? {
      conversationId,
      clientMessageId: key,
      type: msg.type,
      content: msg.content ?? null,
      replyToId: msg.replyToId ?? null,
      storageKey: msg.attachments?.[0]?.storageKey ?? null,
      fileName: msg.attachments?.[0]?.fileName ?? null,
      mimeType: msg.attachments?.[0]?.mimeType ?? null,
      sizeBytes: msg.attachments?.[0]?.sizeBytes ?? null,
    };

    setRetryingClientId(key);
    setLiveMessages((prev) =>
      prev.map((m) =>
        m.id === msg.id || m.clientMessageId === key ? { ...m, status: 'sending' } : m,
      ),
    );

    try {
      const saved = await conversationsApi.retryMessage(conversationId, payload);
      failedPayloadsRef.current.delete(key);
      setLiveMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id || m.clientMessageId === key ? { ...saved, status: 'sent' } : m,
        ),
      );
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    } catch (err) {
      failedPayloadsRef.current.set(key, payload);
      setLiveMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id || m.clientMessageId === key ? { ...m, status: 'failed' } : m,
        ),
      );
      showApiError(err, 'Retry failed');
    } finally {
      setRetryingClientId(null);
    }
  };

  // Quick file picked from internal storage via hidden file inputs
  const handleQuickFilePicked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPendingAttachmentFile(file);
      setIsAttachmentModalOpen(true);
      setIsAttachmentMenuOpen(false);
    }
    e.target.value = '';
  };

  // Drag and drop files from desktop/storage onto conversation
  const handleChatDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isWindowDragOver) setIsWindowDragOver(true);
  };

  const handleChatDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsWindowDragOver(false);
  };

  const handleChatDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsWindowDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setPendingAttachmentFile(file);
      setIsAttachmentModalOpen(true);
    }
  };

  // Paste image / file from clipboard / storage
  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item && item.kind === 'file') {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          setPendingAttachmentFile(file);
          setIsAttachmentModalOpen(true);
          return;
        }
      }
    }
  };

  // Sending image or file attachment
  const handleSendAttachment = (
    type: MessageType,
    attachment: AttachmentData,
    caption?: string,
  ) => {
    if (!conversationId) return;
    const optimisticId = crypto.randomUUID();
    const trimmedCaption = caption?.trim() || null;
    const replyId = replyingTo?.id || null;

    // Pre-populate query cache with immediate download url
    queryClient.setQueryData(['media-download', attachment.storageKey], {
      bucket: 'images',
      storageKey: attachment.storageKey,
      url: attachment.url,
      expiresIn: 900,
    });

    const optimisticMsg: Message = {
      id: optimisticId,
      conversationId,
      senderId: currentUser?.id || '',
      seq: 0,
      clientMessageId: optimisticId,
      type,
      content: trimmedCaption,
      replyToId: replyId,
      createdAt: new Date().toISOString(),
      editedAt: null,
      deletedAt: null,
      attachments: [
        {
          id: crypto.randomUUID(),
          storageKey: attachment.storageKey,
          fileName: attachment.fileName,
          mimeType: attachment.mimeType,
          sizeBytes: attachment.sizeBytes,
        },
      ],
    };

    setLiveMessages((prev) => [optimisticMsg, ...prev]);
    setReplyingTo(null);

    const sentViaWs = wsService.sendChatMessage({
      conversationId,
      clientMessageId: optimisticId,
      content: trimmedCaption,
      type,
      replyToId: replyId,
      storageKey: attachment.storageKey,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      sizeBytes: attachment.sizeBytes,
    });

    if (!sentViaWs) {
      sendMessage.mutate({
        content: trimmedCaption,
        type,
        clientMessageId: optimisticId,
        replyToId: replyId,
        storageKey: attachment.storageKey,
        fileName: attachment.fileName,
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes,
      });
    }
  };

  // Sending image or file attachment asynchronously in background (WhatsApp style)
  const handleSendAttachmentFile = async (file: File, type: MessageType, caption?: string) => {
    if (!conversationId) return;
    const optimisticId = crypto.randomUUID();
    const trimmedCaption = caption?.trim() || null;
    const replyId = replyingTo?.id || null;
    const localUrl = URL.createObjectURL(file);

    const optimisticMsg: Message = {
      id: optimisticId,
      conversationId,
      senderId: currentUser?.id || '',
      seq: 0,
      clientMessageId: optimisticId,
      type,
      content: trimmedCaption,
      replyToId: replyId,
      createdAt: new Date().toISOString(),
      editedAt: null,
      deletedAt: null,
      status: 'sending',
      localPreviewUrl: localUrl,
      attachments: [
        {
          id: crypto.randomUUID(),
          storageKey: `local-${optimisticId}`,
          fileName: file.name,
          mimeType: file.type || (type === 'IMAGE' ? 'image/jpeg' : 'application/octet-stream'),
          sizeBytes: file.size,
        },
      ],
    };

    setLiveMessages((prev) => [optimisticMsg, ...prev]);
    setReplyingTo(null);

    try {
      const confirmData = await mediaApi.uploadFile(file);

      // Pre-populate query cache with immediate download url
      queryClient.setQueryData(['media-download', confirmData.storageKey], {
        bucket: confirmData.bucket || 'images',
        storageKey: confirmData.storageKey,
        url: confirmData.url || localUrl,
        expiresIn: confirmData.expiresIn || 900,
      });

      setLiveMessages((prev) =>
        prev.map((m) =>
          m.id === optimisticId
            ? {
                ...m,
                status: 'sent',
                attachments: [
                  {
                    id: m.attachments?.[0]?.id || crypto.randomUUID(),
                    storageKey: confirmData.storageKey,
                    fileName: file.name,
                    mimeType: confirmData.contentType || file.type,
                    sizeBytes: file.size,
                  },
                ],
              }
            : m,
        ),
      );

      const sentViaWs = wsService.sendChatMessage({
        conversationId,
        clientMessageId: optimisticId,
        content: trimmedCaption,
        type,
        replyToId: replyId,
        storageKey: confirmData.storageKey,
        fileName: file.name,
        mimeType: confirmData.contentType || file.type,
        sizeBytes: file.size,
      });

      if (!sentViaWs) {
        sendMessage.mutate({
          content: trimmedCaption,
          type,
          clientMessageId: optimisticId,
          replyToId: replyId,
          storageKey: confirmData.storageKey,
          fileName: file.name,
          mimeType: confirmData.contentType || file.type,
          sizeBytes: file.size,
        });
      }
    } catch (err: unknown) {
      showApiError(err, 'Failed to upload attachment');
      setLiveMessages((prev) =>
        prev.map((m) => (m.id === optimisticId ? { ...m, status: 'failed' } : m)),
      );
    }
  };

  // Sending voice message asynchronously in background (WhatsApp style)
  const handleSendVoiceMessage = async (audioFile: File) => {
    if (!conversationId) return;

    const optimisticId = crypto.randomUUID();
    const replyId = replyingTo?.id || null;
    const localUrl = URL.createObjectURL(audioFile);

    const optimisticMsg: Message = {
      id: optimisticId,
      conversationId,
      senderId: currentUser?.id || '',
      seq: 0,
      clientMessageId: optimisticId,
      type: 'VOICE',
      content: null,
      replyToId: replyId,
      createdAt: new Date().toISOString(),
      editedAt: null,
      deletedAt: null,
      status: 'sending',
      localPreviewUrl: localUrl,
      attachments: [
        {
          id: crypto.randomUUID(),
          storageKey: `local-${optimisticId}`,
          fileName: audioFile.name,
          mimeType: audioFile.type || 'audio/webm',
          sizeBytes: audioFile.size,
        },
      ],
    };

    setLiveMessages((prev) => [optimisticMsg, ...prev]);
    setReplyingTo(null);
    setIsVoiceRecording(false);

    try {
      const confirmData = await mediaApi.uploadFile(audioFile);

      // Seed query cache with immediate playback URL
      queryClient.setQueryData(['media-download', confirmData.storageKey], {
        bucket: confirmData.bucket || 'images',
        storageKey: confirmData.storageKey,
        url: confirmData.url || localUrl,
        expiresIn: confirmData.expiresIn || 900,
      });

      setLiveMessages((prev) =>
        prev.map((m) =>
          m.id === optimisticId
            ? {
                ...m,
                status: 'sent',
                attachments: [
                  {
                    id: m.attachments?.[0]?.id || crypto.randomUUID(),
                    storageKey: confirmData.storageKey,
                    fileName: audioFile.name,
                    mimeType: audioFile.type || confirmData.contentType || 'audio/webm',
                    sizeBytes: audioFile.size,
                  },
                ],
              }
            : m,
        ),
      );

      const sentViaWs = wsService.sendChatMessage({
        conversationId,
        clientMessageId: optimisticId,
        content: null,
        type: 'VOICE',
        replyToId: replyId,
        storageKey: confirmData.storageKey,
        fileName: audioFile.name,
        mimeType: audioFile.type || confirmData.contentType || 'audio/webm',
        sizeBytes: audioFile.size,
      });

      if (!sentViaWs) {
        sendMessage.mutate({
          content: null,
          type: 'VOICE',
          clientMessageId: optimisticId,
          replyToId: replyId,
          storageKey: confirmData.storageKey,
          fileName: audioFile.name,
          mimeType: audioFile.type || confirmData.contentType || 'audio/webm',
          sizeBytes: audioFile.size,
        });
      }
    } catch (err: unknown) {
      showApiError(err, 'Failed to send voice message');
      setLiveMessages((prev) =>
        prev.map((m) => (m.id === optimisticId ? { ...m, status: 'failed' } : m)),
      );
    }
  };

  // Save edited message
  const handleSaveEdit = (messageId: string) => {
    if (!editingContent.trim() || !conversationId) return;

    editMessage.mutate(
      {
        messageId,
        content: editingContent.trim(),
        conversationId,
      },
      {
        onSuccess: (updated) => {
          setEditingMessageId(null);
          setEditingContent('');
          setLiveMessages((prev) =>
            prev.map((m) =>
              m.id === messageId
                ? { ...m, content: updated.content, editedAt: updated.editedAt }
                : m,
            ),
          );
        },
      },
    );
  };

  // Reactions toggle (instant WhatsApp-style optimistic updates)
  const handleToggleReaction = (messageId: string, emoji: string) => {
    if (!currentUser?.id || !conversationId) return;

    const targetMsg = allMessagesMap.get(messageId);
    const currentReactions: MessageReaction[] =
      reactionOverrides[messageId] ?? normalizeMessageReactions(targetMsg?.reactions);

    const existingIndex = currentReactions.findIndex((r) => r.emoji === emoji);
    const existing = existingIndex >= 0 ? currentReactions[existingIndex] : undefined;
    const hasReacted = existing?.users.some((u) => u.id === currentUser.id) ?? false;

    let nextReactions: MessageReaction[];
    if (hasReacted) {
      const remainingUsers = (existing?.users || []).filter((u) => u.id !== currentUser.id);
      if (remainingUsers.length === 0) {
        nextReactions = currentReactions.filter((r) => r.emoji !== emoji);
      } else {
        nextReactions = currentReactions.map((r) =>
          r.emoji === emoji ? { ...r, count: remainingUsers.length, users: remainingUsers } : r,
        );
      }
    } else {
      const userObj: MessageReactionUser = {
        id: currentUser.id,
        username: currentUser.username || null,
        displayName: currentUser.displayName || null,
      };
      if (existing) {
        nextReactions = currentReactions.map((r) =>
          r.emoji === emoji
            ? {
                ...r,
                count: r.users.some((u) => u.id === currentUser.id) ? r.count : r.count + 1,
                users: r.users.some((u) => u.id === currentUser.id)
                  ? r.users
                  : [...r.users, userObj],
              }
            : r,
        );
      } else {
        nextReactions = [...currentReactions, { emoji, count: 1, users: [userObj] }];
      }
    }

    // Update locally in < 1ms
    setReactionOverrides((prev) => ({ ...prev, [messageId]: nextReactions }));
    setLiveMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, reactions: nextReactions } : m)),
    );

    // Asynchronously call API with rollback on error
    if (hasReacted) {
      removeReaction(
        { messageId, emoji, conversationId },
        {
          onError: () => {
            setReactionOverrides((prev) => ({ ...prev, [messageId]: currentReactions }));
            setLiveMessages((prev) =>
              prev.map((m) => (m.id === messageId ? { ...m, reactions: currentReactions } : m)),
            );
          },
        },
      );
    } else {
      addReaction(
        { messageId, emoji, conversationId },
        {
          onError: () => {
            setReactionOverrides((prev) => ({ ...prev, [messageId]: currentReactions }));
            setLiveMessages((prev) =>
              prev.map((m) => (m.id === messageId ? { ...m, reactions: currentReactions } : m)),
            );
          },
        },
      );
    }
  };

  // Mark messages as read up to the latest sequence
  const latestSeq = useMemo(() => {
    let max = 0;
    for (const msg of allMessages) {
      if (typeof msg.seq === 'number' && msg.seq > max && msg.seq < 1000000000) {
        max = msg.seq;
      }
    }
    return max;
  }, [allMessages]);

  const lastReportedReadSeq = useRef<number>(0);
  const prevConnectedRef = useRef<boolean>(isRealtimeConnected);

  // Sync missed messages after reconnecting from offline state
  useEffect(() => {
    const syncMissedMessages = async () => {
      if (!conversationId || latestSeq <= 0) return;
      try {
        const res = await conversationsApi.syncMessages(conversationId, latestSeq, 100);
        if (res.items && res.items.length > 0) {
          setLiveMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const fresh = res.items.filter((m) => !existingIds.has(m.id));
            return fresh.length > 0 ? [...fresh.reverse(), ...prev] : prev;
          });
          res.items.forEach((m) => {
            if (
              m.senderId &&
              m.senderId !== currentUser?.id &&
              m.id &&
              !deliveredIdsRef.current.has(m.id)
            ) {
              deliveredIdsRef.current.add(m.id);
              conversationsApi.markMessageDelivered(m.id).catch(() => {});
            }
          });
          queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
        }
      } catch {
        // Silent fallback: normal query refetch will catch up
      }
    };

    if (!prevConnectedRef.current && isRealtimeConnected) {
      syncMissedMessages();
    }
    prevConnectedRef.current = isRealtimeConnected;

    const handleOnline = () => {
      syncMissedMessages();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [conversationId, isRealtimeConnected, latestSeq, currentUser?.id, queryClient]);

  // Acknowledge delivery for loaded incoming messages from other users
  useEffect(() => {
    const incomingToMark = historicalMessages
      .slice(0, 15)
      .filter(
        (m) =>
          m.senderId &&
          m.senderId !== currentUser?.id &&
          m.id &&
          !m.deleted &&
          !deliveredIdsRef.current.has(m.id),
      );
    incomingToMark.forEach((m) => {
      deliveredIdsRef.current.add(m.id);
      conversationsApi.markMessageDelivered(m.id).catch(() => {});
    });
  }, [historicalMessages, currentUser?.id]);

  useEffect(() => {
    if (
      conversationId &&
      latestSeq > 0 &&
      latestSeq < 1000000000 &&
      latestSeq > lastReportedReadSeq.current &&
      privacySettings?.readReceiptsEnabled !== false
    ) {
      lastReportedReadSeq.current = latestSeq;
      wsService.sendChatRead(conversationId, latestSeq);
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
    }
  }, [conversationId, latestSeq, privacySettings?.readReceiptsEnabled, queryClient]);

  const handleTyping = (val: string) => {
    setContent(val);

    if (val.trim() && conversationId) {
      wsService.sendChatTyping(conversationId, true);

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        wsService.sendChatTyping(conversationId, false);
      }, 2000);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleDeleteMessage = (messageId: string) => {
    setDeletingId(messageId);
    deleteMessage.mutate(messageId, {
      onSuccess: () => {
        setLiveMessages((prev) => prev.filter((m) => m.id !== messageId));
      },
      onSettled: () => {
        setDeletingId(null);
      },
    });
  };

  const handleForward = async () => {
    if (!forwardingMessage || forwardDestinationIds.length === 0) return;

    setIsForwarding(true);
    try {
      await conversationsApi.forwardMessage(forwardingMessage.id, {
        destinationConversationIds: forwardDestinationIds,
        clientMessageId: `forward-${crypto.randomUUID()}`,
      });
      toast.success(
        `Message forwarded to ${forwardDestinationIds.length} conversation${
          forwardDestinationIds.length === 1 ? '' : 's'
        }`,
      );
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setForwardingMessage(null);
      setForwardDestinationIds([]);
    } catch (error) {
      showApiError(error, 'Unable to forward message');
    } finally {
      setIsForwarding(false);
    }
  };

  return (
    <div
      className="flex-1 flex h-full bg-background relative overflow-hidden"
      onDragOver={handleChatDragOver}
      onDragLeave={handleChatDragLeave}
      onDrop={handleChatDrop}
    >
      {/* Drag & Drop Visual Indicator */}
      {isWindowDragOver && (
        <div className="absolute inset-0 z-50 bg-primary/10 backdrop-blur-xs border-2 border-dashed border-primary rounded-2xl m-3 flex flex-col items-center justify-center pointer-events-none">
          <div className="w-16 h-16 rounded-3xl bg-card shadow-xl flex items-center justify-center text-primary mb-3">
            <UploadCloud className="w-8 h-8 animate-bounce" />
          </div>
          <p className="font-bold text-base text-primary">Drop file here to send</p>
          <p className="text-xs text-muted-foreground mt-1">Image or document from your device</p>
        </div>
      )}

      {/* Main Chat Column */}
      <div className="flex-1 flex flex-col h-full min-w-0 bg-background">
        <AddMembersModal
          isOpen={isAddMembersOpen}
          onClose={() => setIsAddMembersOpen(false)}
          conversationId={conversationId || ''}
        />
        <EditGroupModal
          isOpen={isEditGroupOpen}
          onClose={() => setIsEditGroupOpen(false)}
          conversationId={conversationId || ''}
          initialTitle={headerName}
          initialAvatarUrl={headerAvatar}
        />
        <AttachmentModal
          isOpen={isAttachmentModalOpen}
          onClose={() => {
            setIsAttachmentModalOpen(false);
            setPendingAttachmentFile(null);
          }}
          onSendAttachment={handleSendAttachment}
          onSendAttachmentFile={handleSendAttachmentFile}
          isSending={sendMessage.isPending}
          initialFile={pendingAttachmentFile}
        />

        {/* Header */}
        <header className="h-16 border-b border-border bg-card/90 backdrop-blur-md flex items-center justify-between px-3 sm:px-6 shrink-0 z-20">
          <div className="flex items-center min-w-0 space-x-1 sm:space-x-3">
            <Link
              to="/app"
              className="md:hidden flex items-center justify-center w-10 h-10 -ml-1 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors shrink-0"
              aria-label="Back to conversations"
              title="Back to conversations"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>

            <button
              type="button"
              onClick={() => setIsProfileSidebarOpen((prev) => !prev)}
              className="flex items-center space-x-2.5 sm:space-x-3 text-left rounded-2xl p-1 -ml-1 transition-colors hover:bg-muted/60 cursor-pointer group/header min-w-0"
              title="View details"
            >
              <div className="relative shrink-0">
                <Avatar
                  src={headerAvatar}
                  alt={headerName}
                  className="w-10 h-10 bg-muted text-foreground font-bold text-xs shrink-0 border border-border"
                  fallback={
                    isGroup && !headerAvatar ? (
                      <Users className="w-5 h-5 text-muted-foreground" />
                    ) : isTargetUserLoading && !headerAvatar ? (
                      <Skeleton className="w-full h-full rounded-full" />
                    ) : (
                      headerInitials
                    )
                  }
                />
                {isOtherUserOnline && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-card rounded-full ring-2 ring-emerald-500/20"
                    title="Active now"
                  />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5 min-w-0">
                  <h2 className="font-semibold text-sm text-foreground group-hover/header:text-primary transition-colors truncate max-w-[130px] xs:max-w-[180px] sm:max-w-xs md:max-w-sm flex items-center gap-1.5">
                    {isTargetUserLoading && !headerName ? (
                      <Skeleton className="h-4 w-28 rounded-md" />
                    ) : (
                      <>
                        <span className="truncate">{headerName}</span>
                        {isPinned && (
                          <Pin className="w-3 h-3 text-primary fill-primary/20 shrink-0" />
                        )}
                        {isMuted && <BellOff className="w-3 h-3 text-muted-foreground shrink-0" />}
                      </>
                    )}
                  </h2>
                </div>
                <p
                  className={`text-[11px] font-medium truncate max-w-[130px] xs:max-w-[180px] sm:max-w-xs md:max-w-sm ${
                    isUserTyping
                      ? 'text-primary'
                      : isOtherUserOnline
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-muted-foreground'
                  }`}
                >
                  {headerSubtitle}
                </p>
              </div>
            </button>
          </div>
          <div className="flex items-center space-x-1 sm:space-x-2 shrink-0">
            {isGroup && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsAddMembersOpen(true)}
                  className="text-muted-foreground hover:text-foreground hover:bg-muted rounded-full h-9 w-9 min-h-[36px] min-w-[36px] cursor-pointer"
                  title="Add members"
                >
                  <UserPlus className="w-4 h-4" />
                </Button>
                <div className="hidden sm:block w-px h-4 bg-border mx-1"></div>
              </>
            )}

            {/* In-Chat Search Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsSearchOpen((prev) => !prev)}
              className={`rounded-full h-9 w-9 min-h-[36px] min-w-[36px] cursor-pointer ${
                isSearchOpen
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
              title="Search messages"
            >
              <Search className="w-4 h-4" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => handleStartCall(false)}
              className="hidden sm:inline-flex text-muted-foreground hover:text-foreground hover:bg-muted rounded-full h-9 w-9 cursor-pointer"
              title="Start voice call"
            >
              <Phone className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => handleStartCall(true)}
              className="hidden sm:inline-flex text-muted-foreground hover:text-foreground hover:bg-muted rounded-full h-9 w-9 cursor-pointer"
              title="Start video call"
            >
              <Video className="w-4 h-4" />
            </Button>
            <div className="hidden sm:block w-px h-4 bg-border mx-1"></div>

            {/* Conversation Actions Menu */}
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsHeaderMenuOpen((prev) => !prev)}
                className="text-muted-foreground hover:text-foreground hover:bg-muted rounded-full h-9 w-9 min-h-[36px] min-w-[36px] cursor-pointer"
                title="Conversation actions"
              >
                <MoreVertical className="w-4 h-4" />
              </Button>

              {isHeaderMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setIsHeaderMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 top-full mt-1.5 w-48 bg-card rounded-2xl shadow-xl border border-border py-1.5 z-40 animate-in fade-in zoom-in-95 backdrop-blur-md">
                    <button
                      type="button"
                      disabled={isPinLoading}
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        if (conversationId) {
                          if (isPinned) unpin(conversationId);
                          else pin(conversationId);
                        }
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-foreground hover:bg-muted flex items-center gap-2.5 cursor-pointer font-medium transition-colors"
                    >
                      <Pin
                        className={`w-3.5 h-3.5 ${isPinned ? 'fill-primary text-primary' : 'text-muted-foreground'}`}
                      />
                      <span>{isPinned ? 'Unpin Conversation' : 'Pin Conversation'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isMuteLoading}
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        if (conversationId) {
                          if (isMuted) {
                            unmute(conversationId);
                          } else {
                            const eightHours = new Date(
                              Date.now() + 8 * 60 * 60 * 1000,
                            ).toISOString();
                            mute({ id: conversationId, mutedUntil: eightHours });
                          }
                        }
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-foreground hover:bg-muted flex items-center gap-2.5 cursor-pointer font-medium transition-colors"
                    >
                      {isMuted ? (
                        <>
                          <Bell className="w-3.5 h-3.5 text-muted-foreground" />
                          <span>Unmute Notifications</span>
                        </>
                      ) : (
                        <>
                          <BellOff className="w-3.5 h-3.5 text-muted-foreground" />
                          <span>Mute Notifications (8h)</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isArchiveLoading}
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        if (conversationId) {
                          if (isArchived) unarchive(conversationId);
                          else archive(conversationId);
                        }
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-foreground hover:bg-muted flex items-center gap-2.5 cursor-pointer font-medium transition-colors"
                    >
                      <Archive className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>{isArchived ? 'Unarchive Conversation' : 'Archive Conversation'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isHideLoading}
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        if (
                          conversationId &&
                          window.confirm(
                            'Hide this conversation from your chat list? Your chat history will be hidden for you without deleting messages for others.',
                          )
                        ) {
                          hideConversation(
                            { scope: 'CONVERSATION', conversationId },
                            {
                              onSuccess: () => {
                                navigate('/app');
                              },
                            },
                          );
                        }
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-foreground hover:bg-muted flex items-center gap-2.5 cursor-pointer font-medium transition-colors"
                    >
                      <EyeOff className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>Hide Conversation</span>
                    </button>

                    {isGroup && isGroupAdmin && (
                      <>
                        <div className="h-px bg-border my-1" />
                        <button
                          type="button"
                          onClick={() => {
                            setIsHeaderMenuOpen(false);
                            setIsEditGroupOpen(true);
                          }}
                          className="w-full text-left px-3.5 py-2 text-xs text-foreground hover:bg-muted flex items-center gap-2.5 cursor-pointer font-medium transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-primary" />
                          <span>Edit Group</span>
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsProfileSidebarOpen((prev) => !prev)}
              className={`text-slate-400 hover:text-slate-600 rounded-full h-9 w-9 min-h-[36px] min-w-[36px] cursor-pointer ${
                isProfileSidebarOpen ? 'bg-slate-100 text-primary' : ''
              }`}
              title="View details"
            >
              <Info className="w-4 h-4" />
            </Button>
          </div>
        </header>

        {/* In-Chat Message Search Bar */}
        {isSearchOpen && (
          <div className="px-4 py-3 bg-muted/50 border-b border-border space-y-2.5 animate-in slide-in-from-top-2 duration-150 shrink-0">
            <div className="flex items-center gap-2.5">
              <Search className="w-4 h-4 text-muted-foreground shrink-0" />
              <Input
                value={messageSearchQuery}
                onChange={(e) => setMessageSearchQuery(e.target.value)}
                placeholder="Search by text in conversation..."
                className="h-9 bg-card border-border/80 text-xs rounded-xl flex-1 text-foreground"
              />
              {messageSearchQuery && (
                <button
                  type="button"
                  onClick={() => setMessageSearchQuery('')}
                  className="text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                  title="Clear query"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsSearchOpen(false);
                  setMessageSearchQuery('');
                  setSearchTypeFilter('ALL');
                  setSearchSenderFilter('ALL');
                  setSearchDateRange('ALL');
                }}
                className="text-xs font-semibold text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>

            {/* Structured Search Filters: Type, Date Range, Sender */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 overflow-x-auto hide-scrollbar">
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'TEXT', label: 'Text' },
                    { id: 'IMAGE', label: 'Images' },
                    { id: 'FILE', label: 'Files' },
                    { id: 'VOICE', label: 'Voice' },
                    { id: 'CALL', label: 'Calls' },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setSearchTypeFilter(chip.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer border ${
                      searchTypeFilter === chip.id
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-card text-muted-foreground border-border hover:text-foreground'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Search date range"
                value={searchDateRange}
                onChange={(e) => setSearchDateRange(e.target.value as 'ALL' | '24H' | '7D' | '30D')}
                className="h-7 rounded-lg border border-border bg-card px-2 text-[11px] text-foreground cursor-pointer"
              >
                <option value="ALL">Any time</option>
                <option value="24H">Last 24h</option>
                <option value="7D">Last 7 days</option>
                <option value="30D">Last 30 days</option>
              </select>

              <select
                aria-label="Search sender"
                value={searchSenderFilter}
                onChange={(e) => setSearchSenderFilter(e.target.value)}
                className="h-7 rounded-lg border border-border bg-card px-2 text-[11px] text-foreground cursor-pointer"
              >
                <option value="ALL">Any sender</option>
                {currentUser?.id && <option value={currentUser.id}>You</option>}
                {otherUserId && <option value={otherUserId}>{headerName}</option>}
              </select>

              {isAdvancedSearchActive && (
                <span className="ml-auto text-[11px] font-medium text-muted-foreground">
                  {isSearchLoading
                    ? 'Searching…'
                    : `${searchTotal} match${searchTotal === 1 ? '' : 'es'}`}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 flex flex-col-reverse gap-4 sm:gap-6 pb-4">
          {(
            isAdvancedSearchActive ? isSearchLoading : isLoading && displayedMessages.length === 0
          ) ? (
            <ChatMessagesSkeleton />
          ) : !isAdvancedSearchActive && isMessagesError && displayedMessages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
              <div className="w-12 h-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mb-3 border border-destructive/20">
                <AlertCircle className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-foreground">Unable to load messages</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                {formatApiError(messagesError, 'The server took too long to respond.')}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => refetchMessages()}
                disabled={isMessagesRefetching}
                className="mt-4 rounded-xl cursor-pointer"
              >
                {isMessagesRefetching ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Retrying…
                  </>
                ) : (
                  'Try again'
                )}
              </Button>
            </div>
          ) : displayedMessages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground py-12">
              <p className="text-sm font-semibold text-foreground">
                {isAdvancedSearchActive ? 'No matching messages found.' : 'No messages yet.'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {isAdvancedSearchActive
                  ? 'Try adjusting your search keywords or filters.'
                  : 'Send a message to start the conversation!'}
              </p>
            </div>
          ) : (
            <>
              {displayedMessages.map((msg) => {
                const isAi = !!msg.aiGenerated;
                const isOwn = !isAi && msg.senderId === currentUser?.id;
                const isDeleted = !isAi && (!!msg.deleted || msg.deletedAt != null);
                const isEdited = msg.editedAt != null;
                const isEditingThis = editingMessageId === msg.id;

                const senderAvatar = isOwn
                  ? currentUser?.profilePictureUrl
                  : !isGroup
                    ? conversation?.targetAvatarUrl || targetUserProfile?.profilePictureUrl
                    : undefined;

                const senderName = isAi
                  ? 'Leo AI'
                  : isOwn
                    ? currentUser?.displayName || currentUser?.username || 'You'
                    : msg.senderDisplayName ||
                      msg.senderUsername ||
                      (!isGroup
                        ? conversation?.targetDisplayName ||
                          conversation?.targetUsername ||
                          targetUserProfile?.displayName ||
                          targetUserProfile?.username
                        : undefined) ||
                      (msg.senderId ? `User ${msg.senderId.substring(0, 6)}` : 'Leo AI');

                const senderInitials = (senderName || 'U').substring(0, 2).toUpperCase();
                const color = isOwn ? 'bg-primary/10 text-primary' : 'bg-slate-100 text-slate-700';
                const msgDate = msg.createdAt ? new Date(msg.createdAt) : new Date();
                const time = isNaN(msgDate.getTime())
                  ? format(new Date(), 'h:mm a')
                  : format(msgDate, 'h:mm a');

                const replyInfo = msg.replyTo;
                const parentReplyMsg = msg.replyToId
                  ? allMessagesMap.get(msg.replyToId)
                  : undefined;
                const replySenderName = replyInfo
                  ? replyInfo.senderId === currentUser?.id
                    ? 'You'
                    : replyInfo.senderDisplayName || replyInfo.senderUsername || 'Reply'
                  : parentReplyMsg
                    ? parentReplyMsg.senderId === currentUser?.id
                      ? 'You'
                      : parentReplyMsg.senderDisplayName || parentReplyMsg.senderUsername || 'Reply'
                    : 'Reply';
                const replyContent = replyInfo
                  ? replyInfo.deleted
                    ? 'This message was deleted'
                    : replyInfo.content || ''
                  : parentReplyMsg
                    ? parentReplyMsg.deleted || parentReplyMsg.deletedAt != null
                      ? 'This message was deleted'
                      : parentReplyMsg.content || ''
                    : '';

                // Render SYSTEM messages as centered compact pills
                if (msg.type === 'SYSTEM' && !isDeleted) {
                  return (
                    <div key={msg.id} className="flex justify-center my-2">
                      <span className="text-[11px] font-medium text-muted-foreground bg-muted/70 px-3 py-1 rounded-full border border-border/50">
                        {msg.content}
                      </span>
                    </div>
                  );
                }

                // Determine read receipt status for own message
                const isRead =
                  typeof msg.seq === 'number' &&
                  targetMember?.lastReadSeq != null &&
                  msg.seq <= targetMember.lastReadSeq;

                const normalizedReactions =
                  reactionOverrides[msg.id] ?? normalizeMessageReactions(msg.reactions);

                return (
                  <div
                    key={msg.id}
                    className={`group flex items-start space-x-2.5 sm:space-x-3 ${
                      isOwn ? 'flex-row-reverse space-x-reverse' : ''
                    } relative`}
                  >
                    {isAi ? (
                      <div className="w-8 h-8 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 flex items-center justify-center shrink-0 mt-1 shadow-sm border border-zinc-200 dark:border-zinc-800">
                        <AiRotatingIcon size="sm" />
                      </div>
                    ) : (
                      <Avatar
                        src={senderAvatar}
                        alt={senderName}
                        className={`w-8 h-8 font-bold text-xs shrink-0 mt-1 ${color}`}
                        fallback={senderInitials}
                      />
                    )}

                    <div
                      className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} max-w-[85%] sm:max-w-[75%]`}
                    >
                      {/* Name and time header */}
                      <div className="flex items-center space-x-2 mb-1">
                        {isAi ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1">
                              <AiRotatingIcon size="sm" />
                              Leo AI
                            </span>
                            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-primary/10 text-primary border border-primary/20 font-mono font-bold uppercase tracking-wider">
                              Gemini
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-foreground">
                            {senderName}
                          </span>
                        )}
                        <span className="text-[10px] text-muted-foreground">{time}</span>
                        {msg.forwarded && !isDeleted && (
                          <span className="text-[9px] text-muted-foreground italic">Forwarded</span>
                        )}
                        {isEdited && !isDeleted && (
                          <span className="text-[9px] text-muted-foreground italic">(edited)</span>
                        )}
                      </div>

                      {/* Main Message Bubble & Action Bar */}
                      <div className="relative group/bubble flex items-center gap-1.5">
                        {/* Hover Actions Toolbar */}
                        {!isDeleted && !isAi && (
                          <div
                            className={`opacity-0 group-hover/bubble:opacity-100 transition-opacity absolute -top-8 ${
                              isOwn ? 'right-0' : 'left-0'
                            } bg-card shadow-md border border-border rounded-full px-2 py-0.5 flex items-center space-x-1 z-20`}
                          >
                            {/* Quick Reactions */}
                            {QUICK_REACTION_EMOJIS.slice(0, 4).map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => handleToggleReaction(msg.id, emoji)}
                                className="hover:scale-125 transition-transform text-xs p-1 cursor-pointer"
                                title={`React ${emoji}`}
                              >
                                {emoji}
                              </button>
                            ))}

                            <div className="w-px h-3 bg-border mx-0.5" />

                            {/* Reply button */}
                            <button
                              type="button"
                              onClick={() => setReplyingTo(msg)}
                              className="p-1 text-slate-400 hover:text-primary transition-colors cursor-pointer"
                              title="Reply"
                            >
                              <CornerUpLeft className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setForwardingMessage(msg);
                                setForwardDestinationIds([]);
                              }}
                              className="p-1 text-slate-400 hover:text-primary transition-colors cursor-pointer"
                              title="Forward message"
                            >
                              <Forward className="w-3.5 h-3.5" />
                            </button>

                            {/* Edit button (own text/caption messages, not CALL entries) */}
                            {isOwn && msg.type !== 'CALL' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMessageId(msg.id);
                                  setEditingContent(msg.content || '');
                                }}
                                className="p-1 text-slate-400 hover:text-primary transition-colors cursor-pointer"
                                title="Edit message"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {/* Delete button (own or admin) */}
                            {(isOwn || isGroupAdmin) && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(msg.id)}
                                disabled={deletingId === msg.id}
                                className="p-1 text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                                title="Delete message"
                              >
                                {deletingId === msg.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-red-500" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        )}

                        {/* Bubble Content */}
                        <div
                          className={`px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl text-sm break-words [overflow-wrap:anywhere] shadow-xs transition-all ${
                            isAi
                              ? 'bg-card text-card-foreground border border-primary/30 shadow-md shadow-primary/5 rounded-tl-xs'
                              : isOwn
                                ? 'bg-gradient-to-br from-primary to-[hsl(var(--primary-gradient-to,var(--primary)))] text-primary-foreground shadow-md shadow-primary/20 rounded-tr-xs'
                                : 'bg-muted text-foreground border border-border/60 rounded-tl-xs'
                          }`}
                        >
                          {/* Replied Parent Message Quote */}
                          {(replyInfo || parentReplyMsg) && !isDeleted && (
                            <div
                              className={`text-[11px] mb-2 p-1.5 pl-2.5 rounded-lg border-l-2 max-w-full truncate ${
                                isOwn
                                  ? 'bg-black/15 text-white/95 border-white/70'
                                  : 'bg-background/80 text-foreground/80 border-primary'
                              }`}
                            >
                              <span className="font-semibold block truncate">
                                {replySenderName}
                              </span>
                              <span className="truncate block opacity-90">{replyContent}</span>
                            </div>
                          )}

                          {/* Message Body */}
                          {isDeleted ? (
                            <span className="italic opacity-70 text-xs flex items-center gap-1.5 py-0.5">
                              <Trash2 className="w-3.5 h-3.5 opacity-60" />
                              This message was deleted
                            </span>
                          ) : isEditingThis ? (
                            /* Inline Edit Mode */
                            <div className="space-y-2 py-1">
                              <textarea
                                value={editingContent}
                                onChange={(e) => setEditingContent(e.target.value)}
                                className="w-full bg-background text-foreground rounded-xl p-2 text-xs border border-border focus:outline-none resize-none"
                                rows={2}
                              />
                              <div className="flex justify-end space-x-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingMessageId(null)}
                                  className="text-[11px] px-2 py-1 rounded-md bg-white/20 hover:bg-white/30 text-white font-medium cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(msg.id)}
                                  disabled={editMessage.isPending}
                                  className="text-[11px] px-2.5 py-1 rounded-md bg-primary text-primary-foreground font-bold hover:opacity-90 cursor-pointer shadow-xs"
                                >
                                  {editMessage.isPending ? 'Saving...' : 'Save'}
                                </button>
                              </div>
                            </div>
                          ) : msg.type === 'CALL' ? (
                            /* Persistent Call History Entry */
                            <div className="flex items-center gap-3 py-0.5 min-w-[175px]">
                              <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                                  isOwn
                                    ? 'bg-white/20 text-primary-foreground'
                                    : 'bg-primary/10 text-primary'
                                }`}
                              >
                                {isOwn ? (
                                  <PhoneOutgoing className="w-4 h-4" />
                                ) : (
                                  <PhoneIncoming className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold leading-tight">
                                  {isOwn ? 'Outgoing call' : 'Incoming call'}
                                </p>
                                <p
                                  className={`text-[10px] mt-0.5 ${
                                    isOwn ? 'text-primary-foreground/80' : 'text-muted-foreground'
                                  }`}
                                >
                                  {time}
                                </p>
                              </div>
                              {!isGroup && (
                                <button
                                  type="button"
                                  onClick={() => handleStartCall(false)}
                                  className={`p-1.5 rounded-full transition-colors cursor-pointer shrink-0 ${
                                    isOwn
                                      ? 'hover:bg-white/20 text-primary-foreground'
                                      : 'hover:bg-primary/10 text-primary'
                                  }`}
                                  title="Call again"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ) : msg.type === 'IMAGE' ? (
                            /* Image Attachment Message */
                            <ChatMessageImage
                              msg={msg}
                              onPreview={(url) => setPreviewImageUrl(url)}
                            />
                          ) : msg.type === 'VOICE' ||
                            (msg.type === 'FILE' &&
                              (msg.attachments?.[0]?.mimeType?.startsWith('audio/') ||
                                (msg.content || '')
                                  .split('\n')[0]
                                  ?.match(/\.(mp3|wav|ogg|webm|m4a|aac)(\?.*)?$/i))) ? (
                            /* Voice / Audio Message */
                            <ChatMessageVoice msg={msg} isOwn={isOwn} />
                          ) : msg.type === 'FILE' ? (
                            /* Document / File Message */
                            <ChatMessageFile msg={msg} isOwn={isOwn} />
                          ) : (
                            /* Standard Text Message */
                            msg.content || ''
                          )}

                          {/* Own Read & Delivery Status Icon */}
                          {isOwn && !isDeleted && (
                            <span className="inline-flex items-center gap-1 ml-2 float-right mt-1 opacity-85">
                              {msg.status === 'sending' ? (
                                <Clock
                                  className="w-3 h-3 text-white/70 animate-pulse"
                                  aria-label="Sending"
                                />
                              ) : msg.status === 'failed' ? (
                                <button
                                  type="button"
                                  onClick={() => handleRetryFailedMessage(msg)}
                                  disabled={retryingClientId === (msg.clientMessageId || msg.id)}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-100 bg-red-500/40 hover:bg-red-500/60 px-1.5 py-0.5 rounded-md cursor-pointer"
                                  title="Retry sending message"
                                >
                                  <RefreshCw className="w-2.5 h-2.5" />
                                  Retry
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setDeliveryModalMessageId(msg.id)}
                                  className="inline-flex items-center hover:opacity-100 cursor-pointer"
                                  title={
                                    isRead
                                      ? 'Read — click for delivery receipts'
                                      : 'Sent/Delivered — click for delivery receipts'
                                  }
                                  aria-label="View delivery status"
                                >
                                  {isRead ? (
                                    <CheckCheck className="w-3 h-3 text-white" />
                                  ) : (
                                    <Check className="w-3 h-3 text-white/75" />
                                  )}
                                </button>
                              )}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Reactions Pill Display */}
                      {normalizedReactions.length > 0 && !isDeleted && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {normalizedReactions.map((reaction) => {
                            const hasUserReacted =
                              !!currentUser?.id &&
                              reaction.users.some((u) => u.id === currentUser.id);
                            const userNames = reaction.users
                              .map((u) =>
                                u.id === currentUser?.id
                                  ? 'You'
                                  : u.displayName || u.username || 'User',
                              )
                              .join(', ');

                            return (
                              <button
                                key={reaction.emoji}
                                type="button"
                                onClick={() => handleToggleReaction(msg.id, reaction.emoji)}
                                title={
                                  userNames
                                    ? `${reaction.emoji} by ${userNames}`
                                    : `${reaction.count} reaction${reaction.count > 1 ? 's' : ''}`
                                }
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border transition-all cursor-pointer active:scale-95 ${
                                  hasUserReacted
                                    ? 'bg-primary/15 border-primary/40 text-primary shadow-xs font-bold'
                                    : 'bg-muted border-border text-muted-foreground hover:bg-muted/80 hover:text-foreground'
                                }`}
                              >
                                <span className="mr-1">{reaction.emoji}</span>
                                <span className="text-[10px]">{reaction.count}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {isAdvancedSearchActive
                ? hasMoreSearch && (
                    <div className="text-center pt-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => fetchMoreSearch()}
                        disabled={isFetchingMoreSearch}
                        className="text-xs text-primary"
                      >
                        {isFetchingMoreSearch ? 'Loading more matches...' : 'Load more matches'}
                      </Button>
                    </div>
                  )
                : hasNextPage && (
                    <div className="text-center pt-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => fetchNextPage()}
                        disabled={isFetchingNextPage}
                        className="text-xs text-primary"
                      >
                        {isFetchingNextPage ? 'Loading older...' : 'Load older messages'}
                      </Button>
                    </div>
                  )}
            </>
          )}
        </div>

        {/* Input Area */}
        <div className="p-3 sm:p-4 bg-card/90 backdrop-blur-md border-t border-border pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          {/* Replying Banner */}
          {replyingTo && (
            <div className="flex items-center justify-between bg-primary/10 border border-primary/20 px-3.5 py-1.5 rounded-xl mb-2 animate-in slide-in-from-bottom-2">
              <div className="flex items-center space-x-2 min-w-0 pr-2">
                <CornerUpLeft className="w-3.5 h-3.5 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-primary truncate">
                    Replying to {replyingTo.senderId === currentUser?.id ? 'yourself' : 'message'}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">{replyingTo.content}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="text-muted-foreground hover:text-foreground p-0.5 rounded-full cursor-pointer transition-colors"
                title="Cancel reply"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Typing Indicator */}
          {Object.keys(typingUsers).length > 0 && (
            <div className="flex items-center space-x-2 text-xs text-muted-foreground mb-2 px-2">
              <div className="flex space-x-1">
                <span
                  className="w-1.5 h-1.5 bg-primary/40 rounded-full animate-bounce"
                  style={{ animationDelay: '0ms' }}
                ></span>
                <span
                  className="w-1.5 h-1.5 bg-primary/60 rounded-full animate-bounce"
                  style={{ animationDelay: '150ms' }}
                ></span>
                <span
                  className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce"
                  style={{ animationDelay: '300ms' }}
                ></span>
              </div>
              <span>
                {Object.keys(typingUsers).length === 1
                  ? `${Object.values(typingUsers)[0]?.username || 'Someone'} is typing...`
                  : 'Several people are typing...'}
              </span>
            </div>
          )}

          {/* Input Box / Voice Recording Bar */}
          {isVoiceRecording ? (
            <VoiceRecorderBar
              onCancel={() => setIsVoiceRecording(false)}
              onSendVoice={handleSendVoiceMessage}
              isSending={isVoiceUploading}
            />
          ) : (
            <div className="flex items-end bg-muted/60 dark:bg-muted/30 rounded-2xl border border-border/80 p-1 pl-3 sm:pl-4 focus-within:ring-2 focus-within:ring-primary/25 focus-within:border-primary/50 transition-all">
              <textarea
                className="flex-1 bg-transparent border-none focus:ring-0 resize-none py-2.5 sm:py-3 max-h-32 text-base md:text-sm focus:outline-none text-foreground placeholder:text-muted-foreground"
                placeholder="Write a message..."
                rows={1}
                value={content}
                onChange={(e) => handleTyping(e.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                disabled={sendMessage.isPending}
              />

              {/* Hidden Inputs for Direct Picking from Internal Storage */}
              <input
                ref={imageFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className="hidden"
                onChange={handleQuickFilePicked}
              />
              <input
                ref={docFileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.json,application/*,text/*"
                className="hidden"
                onChange={handleQuickFilePicked}
              />

              <div className="flex items-center space-x-1 p-1 sm:p-2 shrink-0">
                {/* Attachment Popover & Trigger */}
                <div className="relative" ref={attachmentMenuRef}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsAttachmentMenuOpen((prev) => !prev)}
                    className={`rounded-full h-8 w-8 min-h-[36px] min-w-[36px] cursor-pointer transition-colors ${
                      isAttachmentMenuOpen
                        ? 'text-primary bg-primary/10'
                        : 'text-slate-400 hover:text-slate-600'
                    }`}
                    title="Attach photo or document from internal storage"
                  >
                    <Paperclip className="w-4 h-4" />
                  </Button>

                  {/* Popover Menu */}
                  {isAttachmentMenuOpen && (
                    <div className="absolute bottom-12 left-0 z-40 bg-card rounded-2xl shadow-2xl border border-border p-1.5 w-52 flex flex-col space-y-1 animate-in fade-in zoom-in-95 duration-100 backdrop-blur-md">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachmentMenuOpen(false);
                          imageFileInputRef.current?.click();
                        }}
                        className="flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-foreground hover:bg-muted hover:text-primary transition-colors cursor-pointer text-left w-full"
                      >
                        <div className="w-8 h-8 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
                          <ImageIcon className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="block font-medium">Photos & Videos</span>
                          <span className="text-[10px] text-muted-foreground font-normal">
                            Pick from device
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachmentMenuOpen(false);
                          docFileInputRef.current?.click();
                        }}
                        className="flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-foreground hover:bg-muted hover:text-primary transition-colors cursor-pointer text-left w-full"
                      >
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-500 dark:text-indigo-400 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="block font-medium">Document / File</span>
                          <span className="text-[10px] text-muted-foreground font-normal">
                            PDF, doc, sheet, zip
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachmentMenuOpen(false);
                          setIsVoiceRecording(true);
                        }}
                        className="flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-foreground hover:bg-muted hover:text-primary transition-colors cursor-pointer text-left w-full"
                      >
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <Mic className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="block font-medium">Voice Message</span>
                          <span className="text-[10px] text-muted-foreground font-normal">
                            Record audio note
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachmentMenuOpen(false);
                          setPendingAttachmentFile(null);
                          setIsAttachmentModalOpen(true);
                        }}
                        className="flex items-center space-x-2 px-3 py-2 rounded-xl text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer text-left w-full border-t border-border mt-1"
                      >
                        <HardDrive className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <span>Browse internal storage</span>
                      </button>
                    </div>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setContent((prev) => `${prev} 😊`);
                  }}
                  className="text-muted-foreground hover:text-foreground hover:bg-muted rounded-full h-8 w-8 min-h-[36px] min-w-[36px] cursor-pointer"
                  title="Add emoji"
                >
                  <Smile className="w-4 h-4" />
                </Button>

                {/* Ask Leo AI quick trigger */}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    const trimmed = content.trim();
                    if (!trimmed) {
                      setContent('/ai ');
                    } else if (!trimmed.toLowerCase().startsWith('/ai')) {
                      setContent((prev) => `/ai ${prev.trim()}`);
                    }
                  }}
                  className={`rounded-full h-8 w-8 min-h-[36px] min-w-[36px] cursor-pointer transition-colors ${
                    content.trim().toLowerCase().startsWith('/ai')
                      ? 'text-primary bg-primary/15 hover:bg-primary/20 ring-1 ring-primary/40'
                      : 'text-muted-foreground hover:text-primary hover:bg-muted'
                  }`}
                  title="Ask Leo AI (/ai)"
                >
                  <AiRotatingIcon size="sm" />
                </Button>

                {content.trim().length > 0 ? (
                  <Button
                    size="icon"
                    className="rounded-full h-9 w-9 min-h-[36px] min-w-[36px] bg-gradient-to-r from-primary to-[hsl(var(--primary-gradient-to,var(--primary)))] text-primary-foreground hover:brightness-105 ml-1 sm:ml-2 shadow-md shadow-primary/25 cursor-pointer active:scale-95 transition-all"
                    onClick={handleSend}
                    disabled={sendMessage.isPending || aiChat.isPending}
                    title="Send message"
                  >
                    {sendMessage.isPending || aiChat.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4 ml-0.5" />
                    )}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="icon"
                    onClick={() => setIsVoiceRecording(true)}
                    className="rounded-full h-9 w-9 min-h-[36px] min-w-[36px] bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground transition-all ml-1 sm:ml-2 shadow-xs cursor-pointer active:scale-95"
                    title="Record voice message"
                  >
                    <Mic className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          )}
          <p className="hidden sm:block text-[10px] text-slate-400 text-center mt-2 font-medium">
            <strong>Return</strong> to send, <strong>Shift + Return</strong> for new line
          </p>
        </div>
      </div>

      {/* Side View Layout Panel for User Details */}
      {isProfileSidebarOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-30 lg:hidden animate-in fade-in duration-200"
            onClick={() => setIsProfileSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="fixed inset-y-0 right-0 z-40 w-full sm:w-80 lg:relative lg:inset-auto lg:w-96 lg:z-auto h-full shrink-0">
            <UserProfileSidebar
              onClose={() => setIsProfileSidebarOpen(false)}
              conversationId={conversationId}
              userId={otherUserId}
              fallbackName={headerName}
              fallbackUsername={conversation?.targetUsername || usernameMatchedUser?.username}
              fallbackAvatar={headerAvatar}
              isGroup={isGroup}
              onOpenAddMembers={() => setIsAddMembersOpen(true)}
            />
          </div>
        </>
      )}

      <MessageDeliveryModal
        messageId={deliveryModalMessageId}
        onClose={() => setDeliveryModalMessageId(null)}
      />

      {forwardingMessage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="forward-message-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            className="fixed inset-0 cursor-default border-none bg-transparent"
            onClick={() => {
              if (!isForwarding) {
                setForwardingMessage(null);
                setForwardDestinationIds([]);
              }
            }}
            aria-label="Close forward message dialog"
          />
          <div className="relative z-10 flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl border border-border bg-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 id="forward-message-title" className="text-base font-semibold text-foreground">
                  Forward message
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Choose one or more conversations.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setForwardingMessage(null);
                  setForwardDestinationIds([]);
                }}
                disabled={isForwarding}
                className="rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-3">
              {(conversationsData?.pages.flatMap((page) => page.items) || [])
                .filter((item) => item.id !== conversationId)
                .map((item) => {
                  const selected = forwardDestinationIds.includes(item.id);
                  const label =
                    item.title || item.targetDisplayName || item.targetUsername || 'Conversation';
                  return (
                    <label
                      key={item.id}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 hover:bg-muted"
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() =>
                          setForwardDestinationIds((current) =>
                            selected
                              ? current.filter((id) => id !== item.id)
                              : [...current, item.id],
                          )
                        }
                        className="h-4 w-4 accent-[hsl(var(--primary))]"
                      />
                      <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                        {label}
                      </span>
                      <span className="text-[10px] uppercase text-muted-foreground">
                        {item.type === 'GROUP' ? 'Group' : 'Chat'}
                      </span>
                    </label>
                  );
                })}
              {(conversationsData?.pages.flatMap((page) => page.items) || []).filter(
                (item) => item.id !== conversationId,
              ).length === 0 && (
                <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                  No other conversations available.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-border px-5 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setForwardingMessage(null);
                  setForwardDestinationIds([]);
                }}
                disabled={isForwarding}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleForward}
                disabled={isForwarding || forwardDestinationIds.length === 0}
              >
                {isForwarding && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Forward
                {forwardDestinationIds.length > 0 ? ` (${forwardDestinationIds.length})` : ''}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Image Preview Lightbox Modal */}
      {previewImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in"
        >
          <button
            type="button"
            className="fixed inset-0 w-full h-full bg-transparent cursor-default border-none p-0"
            onClick={() => setPreviewImageUrl(null)}
            aria-label="Close image preview overlay"
          />
          <div className="relative max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl shadow-2xl z-10">
            <button
              type="button"
              onClick={() => setPreviewImageUrl(null)}
              className="absolute top-3 right-3 text-white/80 hover:text-white bg-black/40 hover:bg-black/60 p-2 rounded-full cursor-pointer z-10"
              title="Close image preview"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImageUrl}
              alt="Full preview"
              className="w-full h-full object-contain max-h-[85vh] rounded-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};

function ChatMessagesSkeleton() {
  return (
    <div className="flex flex-col-reverse gap-6 w-full py-2">
      <div className="flex items-start flex-row-reverse space-x-reverse space-x-3 max-w-[75%] self-end">
        <Skeleton className="w-8 h-8 rounded-full shrink-0 mt-1" />
        <div className="flex flex-col items-end space-y-1.5">
          <div className="flex items-center space-x-2">
            <Skeleton className="h-2.5 w-10 rounded-md" />
            <Skeleton className="h-3 w-12 rounded-md" />
          </div>
          <Skeleton className="h-10 w-52 rounded-2xl rounded-tr-sm bg-primary/20" />
        </div>
      </div>

      <div className="flex items-start space-x-3 max-w-[75%]">
        <Skeleton className="w-8 h-8 rounded-full shrink-0 mt-1" />
        <div className="flex flex-col items-start space-y-1.5">
          <div className="flex items-center space-x-2">
            <Skeleton className="h-3 w-20 rounded-md" />
            <Skeleton className="h-2.5 w-12 rounded-md" />
          </div>
          <Skeleton className="h-16 w-72 rounded-2xl rounded-tl-sm" />
        </div>
      </div>

      <div className="flex items-start flex-row-reverse space-x-reverse space-x-3 max-w-[75%] self-end">
        <Skeleton className="w-8 h-8 rounded-full shrink-0 mt-1" />
        <div className="flex flex-col items-end space-y-1.5">
          <div className="flex items-center space-x-2">
            <Skeleton className="h-2.5 w-10 rounded-md" />
            <Skeleton className="h-3 w-12 rounded-md" />
          </div>
          <Skeleton className="h-14 w-60 rounded-2xl rounded-tr-sm bg-primary/20" />
        </div>
      </div>

      <div className="flex items-start space-x-3 max-w-[75%]">
        <Skeleton className="w-8 h-8 rounded-full shrink-0 mt-1" />
        <div className="flex flex-col items-start space-y-1.5">
          <div className="flex items-center space-x-2">
            <Skeleton className="h-3 w-16 rounded-md" />
            <Skeleton className="h-2.5 w-10 rounded-md" />
          </div>
          <Skeleton className="h-10 w-44 rounded-2xl rounded-tl-sm" />
        </div>
      </div>

      <div className="flex items-start space-x-3 max-w-[75%]">
        <Skeleton className="w-8 h-8 rounded-full shrink-0 mt-1" />
        <div className="flex flex-col items-start space-y-1.5">
          <div className="flex items-center space-x-2">
            <Skeleton className="h-3 w-24 rounded-md" />
            <Skeleton className="h-2.5 w-10 rounded-md" />
          </div>
          <Skeleton className="h-20 w-80 rounded-2xl rounded-tl-sm" />
        </div>
      </div>
    </div>
  );
}
