// ============================================================================
// LUMINA MESSAGING SERVICE
// Online-only Student <-> Teacher conversations matching ConversationsController DTOs.
// ============================================================================

import { Conversation, Message, UserRole } from '../../types';
import { isDeviceOnline, request } from '../../lib/apiClient';

function mapConversationDto(raw: Record<string, any>): Conversation {
  return {
    id: String(raw.id || ''),
    participantId: String(raw.participantId || ''),
    participantName: raw.participantName ?? null,
    participantRole: (raw.participantRole || null) as UserRole | null,
    lastMessageBody: raw.lastMessageBody ?? null,
    lastMessageDay: raw.lastMessageDay ?? null,
    lastMessageTime: raw.lastMessageTime ?? null,
    unreadCount: typeof raw.unreadCount === 'number' ? raw.unreadCount : 0,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

function mapMessageDto(raw: Record<string, any>): Message {
  return {
    id: String(raw.id || ''),
    conversationId: String(raw.conversationId || ''),
    senderId: String(raw.senderId || ''),
    body: String(raw.body || ''),
    day: String(raw.day || ''),
    createdTime: String(raw.createdTime || ''),
    createdAt: String(raw.createdAt || ''),
    readAt: raw.readAt ?? null,
    status: raw.readAt ? 'READ' : 'SENT',
  };
}

class MessagingService {
  async getConversations(): Promise<{ items: Conversation[]; totalUnread: number }> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error('Messages need an internet connection. Connect to view your chats.');
    }

    const apiRes = await request<{
      items?: Record<string, any>[];
      totalUnread?: number;
    }>('/conversations', {
      method: 'GET',
      timeoutMs: 8000,
    });

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not load conversations.');
    }

    const rawItems = Array.isArray(apiRes.data.items) ? apiRes.data.items : [];
    const items = rawItems.map(mapConversationDto).filter((c) => Boolean(c.id));
    const totalUnread =
      typeof apiRes.data.totalUnread === 'number'
        ? apiRes.data.totalUnread
        : items.reduce((sum, c) => sum + c.unreadCount, 0);

    return { items, totalUnread };
  }

  async getOrCreateConversationWith(userId: string): Promise<Conversation> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error('Messaging needs an internet connection. Connect to start a chat.');
    }

    const apiRes = await request<Record<string, any>>(
      `/conversations/with/${encodeURIComponent(userId)}`,
      {
        method: 'POST',
        timeoutMs: 8000,
      }
    );

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not open this conversation.');
    }

    return mapConversationDto(apiRes.data);
  }

  async getMessages(
    conversationId: string,
    cursor?: string,
    limit: number = 50
  ): Promise<{ items: Message[]; nextCursor: string | null; hasMore: boolean }> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error('Loading messages needs an internet connection.');
    }

    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set('cursor', cursor);

    const apiRes = await request<{
      items?: Record<string, any>[];
      nextCursor?: string | null;
      hasMore?: boolean;
    }>(`/conversations/${encodeURIComponent(conversationId)}/messages?${params.toString()}`, {
      method: 'GET',
      timeoutMs: 8000,
    });

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not load messages.');
    }

    const rawItems = Array.isArray(apiRes.data.items) ? apiRes.data.items : [];
    return {
      items: rawItems.map(mapMessageDto).filter((m) => Boolean(m.id)),
      nextCursor: apiRes.data.nextCursor ?? null,
      hasMore: Boolean(apiRes.data.hasMore),
    };
  }

  async sendMessage(conversationId: string, body: string): Promise<Message> {
    const online = await isDeviceOnline();
    if (!online) {
      throw new Error('Messaging needs an internet connection. Connect to send a message.');
    }

    const trimmed = body.trim();
    if (!trimmed) {
      throw new Error('Please write a message first.');
    }

    const apiRes = await request<Record<string, any>>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'POST',
        body: { body: trimmed },
        timeoutMs: 8000,
      }
    );

    if (apiRes.error || !apiRes.data) {
      throw new Error(apiRes.error || 'Could not send message.');
    }

    return mapMessageDto(apiRes.data);
  }

  async markConversationRead(
    conversationId: string
  ): Promise<{ markedCount: number; conversationId: string }> {
    const online = await isDeviceOnline();
    if (!online) {
      return { markedCount: 0, conversationId };
    }

    const apiRes = await request<{
      markedCount?: number;
      conversationId?: string;
    }>(`/conversations/${encodeURIComponent(conversationId)}/read`, {
      method: 'POST',
      timeoutMs: 8000,
    });

    if (apiRes.error || !apiRes.data) {
      return { markedCount: 0, conversationId };
    }

    return {
      markedCount:
        typeof apiRes.data.markedCount === 'number' ? apiRes.data.markedCount : 0,
      conversationId: String(apiRes.data.conversationId || conversationId),
    };
  }
}

export const messagingService = new MessagingService();
