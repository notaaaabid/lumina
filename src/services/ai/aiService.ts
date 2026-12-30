// ============================================================================
// LUMINA AI DOUBT ASSISTANT SERVICE
// Online-only educational assistant routed through the NestJS /v1/ai backend.
// Never uses the offline outbox queue; local storage is a read-only cache.
// ============================================================================

import { isDeviceOnline, request } from '../../lib/apiClient';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { LearningLevel } from '../../types';
import {
  extractDayAndTime,
  formatDisplayDayTime,
  getLocalDateKey,
  getLocalTimeKey,
  toIsoWithOffsetFromDayTime,
} from '../../utils/dateTime';
import {
  normalizeSubjectToBackend,
  resolveCanonicalLessonId,
} from '../../utils/learningMappings';
import { authService, DEFAULT_STUDENT_TIMEZONE } from '../auth/authService';
import { syncEngine } from '../sync/syncEngine';

export interface AiSuggestedAction {
  id: string;
  label: string;
  actionType?: string;
}

export interface AiChatMessage {
  id: string;
  conversationId?: string;
  sender: 'STUDENT' | 'LUMINA_AI';
  text: string;
  audioPrompt?: string;
  suggestedActions?: AiSuggestedAction[];
  subject?: string | null;
  lessonId?: string | null;
  blocked?: boolean;
  day?: string;
  time?: string;
  timestamp: string;
  createdAt?: string;
}

export interface AiConversationSummary {
  id: string;
  userId: string;
  title: string | null;
  subject: string | null;
  lessonId: string | null;
  topic: string | null;
  day: string | null;
  lastMessageAt: string | null;
  messages: AiChatMessage[];
}

export interface AiConversationContext {
  studentId?: string;
  conversationId?: string;
  learningLevel?: LearningLevel;
  subject?: string;
  lessonId?: string;
  topic?: string;
}

const MAX_QUERY_LENGTH = 1000;
const OFFLINE_NOTICE_TEXT = 'Lumina AI needs an internet connection.';

export interface AiQueryResult {
  conversationId?: string;
  message: AiChatMessage | null;
  error: string | null;
  conversation: AiChatMessage[];
}

interface BackendAiMessageDto {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  subject?: string | null;
  lessonId?: string | null;
  day: string;
  createdAt: string;
  suggestedActions?: AiSuggestedAction[];
}

interface BackendAiConversationSummaryDto {
  id: string;
  userId: string;
  title?: string | null;
  subject?: string | null;
  lessonId?: string | null;
  topic?: string | null;
  day?: string | null;
  lastMessageAt?: string | null;
  messages: BackendAiMessageDto[];
}

interface BackendAiConversationListResponseDto {
  items: BackendAiConversationSummaryDto[];
  nextCursor?: string | null;
  hasMore: boolean;
}

interface BackendAiChatResponseDto {
  conversationId: string;
  messageId: string;
  reply: string;
  blocked?: boolean;
  subject?: string | null;
  lessonId?: string | null;
  day: string;
  createdAt: string;
  suggestedActions?: AiSuggestedAction[];
}

interface CachedAiConversationStore {
  conversations: AiConversationSummary[];
}

type StoredConversationsMap = Record<string, CachedAiConversationStore | AiChatMessage[]>;

function formatAiTimestamp(day?: string | null, time?: string | null, iso?: string | null): string {
  return formatDisplayDayTime({ day, time, iso }, DEFAULT_STUDENT_TIMEZONE);
}

function mapBackendMessage(
  dto: BackendAiMessageDto,
  conversationId: string
): AiChatMessage {
  const dt = extractDayAndTime({ day: dto.day, time: dto.createdAt }, DEFAULT_STUDENT_TIMEZONE);
  const iso = toIsoWithOffsetFromDayTime(dt.day, dt.time, undefined, DEFAULT_STUDENT_TIMEZONE);
  const actions =
    Array.isArray(dto.suggestedActions) && dto.suggestedActions.length > 0
      ? dto.suggestedActions
      : undefined;

  return {
    id: dto.id,
    conversationId,
    sender: dto.role === 'USER' ? 'STUDENT' : 'LUMINA_AI',
    text: dto.content,
    subject: dto.subject ?? null,
    lessonId: dto.lessonId ?? null,
    ...(actions ? { suggestedActions: actions } : {}),
    day: dt.day || undefined,
    time: dt.time || undefined,
    timestamp: formatAiTimestamp(dt.day, dt.time, iso),
    createdAt: iso,
  };
}

function mapBackendConversation(
  dto: BackendAiConversationSummaryDto
): AiConversationSummary {
  return {
    id: dto.id,
    userId: dto.userId,
    title: dto.title ?? null,
    subject: dto.subject ?? null,
    lessonId: dto.lessonId ?? null,
    topic: dto.topic ?? null,
    day: dto.day ?? null,
    lastMessageAt: dto.lastMessageAt ?? null,
    messages: Array.isArray(dto.messages)
      ? dto.messages.map((m) => mapBackendMessage(m, dto.id))
      : [],
  };
}

function mapAiErrorMessage(status: number, rawError: string | null): string {
  if (status === 0) {
    return OFFLINE_NOTICE_TEXT;
  }
  if (status === 503) {
    return 'Lumina AI is busy. Try again in a minute.';
  }
  const lower = (rawError || '').toLowerCase();
  if (
    status === 429 ||
    lower.includes('daily ai chat limit') ||
    lower.includes('daily limit') ||
    lower.includes('rate limit')
  ) {
    return "You've asked a lot of questions today. Come back tomorrow!";
  }
  return "Lumina AI couldn't answer right now. Try again.";
}

class AiService {
  private signInPrefetchedUsers = new Set<string>();

  private getStorageKeyForStudent(studentId?: string): string {
    return studentId?.trim() || 'anonymous_student';
  }

  private async readCachedStore(studentId?: string): Promise<AiConversationSummary[]> {
    const key = this.getStorageKeyForStudent(studentId);
    const map = await getItem<StoredConversationsMap>(StorageKeys.CONVERSATIONS, {});
    const entry = map?.[key];
    if (!entry) return [];

    if (Array.isArray(entry)) {
      // Legacy cached flat message list fallback
      return entry.length > 0
        ? [
            {
              id: entry[0]?.conversationId || 'cached_latest',
              userId: key,
              title: null,
              subject: entry[0]?.subject ?? null,
              lessonId: entry[0]?.lessonId ?? null,
              topic: null,
              day: entry[0]?.day ?? null,
              lastMessageAt: entry[0]?.time ?? null,
              messages: entry,
            },
          ]
        : [];
    }

    if (typeof entry === 'object' && Array.isArray(entry.conversations)) {
      return entry.conversations;
    }
    return [];
  }

  private async writeCachedStore(
    studentId: string | undefined,
    conversations: AiConversationSummary[]
  ): Promise<void> {
    const key = this.getStorageKeyForStudent(studentId);
    const map = await getItem<StoredConversationsMap>(StorageKeys.CONVERSATIONS, {});
    map[key] = {
      conversations: conversations.slice(0, 20).map((c) => ({
        ...c,
        messages: c.messages.slice(-60),
      })),
    };
    await setItem(StorageKeys.CONVERSATIONS, map);
  }

  pickConversationForContext(
    conversations: AiConversationSummary[],
    lessonId?: string
  ): AiConversationSummary | null {
    if (!Array.isArray(conversations) || conversations.length === 0) return null;
    if (lessonId) {
      const canonical = resolveCanonicalLessonId(lessonId);
      return (
        conversations.find((c) => c.lessonId && resolveCanonicalLessonId(c.lessonId) === canonical) ||
        null
      );
    }
    return conversations[0] || null;
  }

  async getCachedConversations(studentId?: string): Promise<AiConversationSummary[]> {
    const resolvedStudentId = studentId || authService.getCurrentSession()?.user?.id;
    return this.readCachedStore(resolvedStudentId);
  }

  async getCachedConversationHistory(
    studentId?: string,
    lessonId?: string
  ): Promise<{ conversationId?: string; messages: AiChatMessage[] }> {
    const cached = await this.getCachedConversations(studentId);
    const match = this.pickConversationForContext(cached, lessonId);
    return {
      conversationId: match?.id,
      messages: match?.messages || [],
    };
  }

  async prefetchHistoryAfterSignIn(userId: string): Promise<void> {
    if (!userId || this.signInPrefetchedUsers.has(userId)) return;
    const online = await isDeviceOnline();
    if (!online) return;
    this.signInPrefetchedUsers.add(userId);
    await this.getConversationHistory(userId);
  }

  async getConversationHistory(
    studentId?: string,
    lessonId?: string
  ): Promise<{
    conversations: AiConversationSummary[];
    conversationId?: string;
    messages: AiChatMessage[];
    fromCache: boolean;
    error: string | null;
  }> {
    const session = authService.getCurrentSession();
    const resolvedStudentId = studentId || session?.user?.id;
    const online = await isDeviceOnline();

    if (resolvedStudentId && online) {
      const apiRes = await request<BackendAiConversationListResponseDto>('/ai/conversations?limit=20', {
        method: 'GET',
        timeoutMs: 10000,
      });

      if (!apiRes.error && apiRes.data && Array.isArray(apiRes.data.items)) {
        const mapped = apiRes.data.items.map(mapBackendConversation);
        await this.writeCachedStore(resolvedStudentId, mapped);
        const match = this.pickConversationForContext(mapped, lessonId);
        return {
          conversations: mapped,
          conversationId: match?.id,
          messages: match?.messages || [],
          fromCache: false,
          error: null,
        };
      }
    }

    const cached = await this.readCachedStore(resolvedStudentId);
    const match = this.pickConversationForContext(cached, lessonId);
    return {
      conversations: cached,
      conversationId: match?.id,
      messages: match?.messages || [],
      fromCache: true,
      error: null,
    };
  }

  async clearConversation(
    studentId?: string
  ): Promise<{ success: boolean; error: string | null }> {
    const session = authService.getCurrentSession();
    const resolvedStudentId = studentId || session?.user?.id;
    const online = await isDeviceOnline();

    if (!online) {
      return { success: false, error: OFFLINE_NOTICE_TEXT };
    }

    const res = await request<{ deletedCount?: number }>('/ai/conversations', {
      method: 'DELETE',
      timeoutMs: 10000,
    });

    if (res.error) {
      return {
        success: false,
        error: mapAiErrorMessage(res.status, res.error),
      };
    }

    const key = this.getStorageKeyForStudent(resolvedStudentId);
    const map = await getItem<StoredConversationsMap>(StorageKeys.CONVERSATIONS, {});
    delete map[key];
    await setItem(StorageKeys.CONVERSATIONS, map);

    return { success: true, error: null };
  }

  async sendQuery(
    queryText: string,
    options?: {
      context?: AiConversationContext;
      history?: AiChatMessage[];
      studentMessage?: AiChatMessage;
    }
  ): Promise<AiQueryResult> {
    const cleanQuery = queryText.trim();
    const session = authService.getCurrentSession();
    const studentId = options?.context?.studentId || session?.user?.id;
    const currentHistory = options?.history ?? [];

    if (!cleanQuery) {
      return {
        conversationId: options?.context?.conversationId,
        message: null,
        error: 'Please type a question first.',
        conversation: currentHistory,
      };
    }

    if (cleanQuery.length > MAX_QUERY_LENGTH) {
      return {
        conversationId: options?.context?.conversationId,
        message: null,
        error: `Please keep your question under ${MAX_QUERY_LENGTH} characters.`,
        conversation: currentHistory,
      };
    }

    const online = await isDeviceOnline();
    if (!online) {
      return {
        conversationId: options?.context?.conversationId,
        message: null,
        error: OFFLINE_NOTICE_TEXT,
        conversation: currentHistory,
      };
    }

    const tz = session?.studentProfile?.timezone || DEFAULT_STUDENT_TIMEZONE;
    const now = new Date();
    const nowDay = getLocalDateKey(now, tz);
    const nowTime = getLocalTimeKey(now, tz);

    const canonicalLessonId = options?.context?.lessonId?.trim()
      ? resolveCanonicalLessonId(options.context.lessonId.trim())
      : undefined;
    const backendSubject = options?.context?.subject?.trim()
      ? normalizeSubjectToBackend(options.context.subject.trim())
      : undefined;
    const cleanTopic = options?.context?.topic?.trim()
      ? options.context.topic.trim().slice(0, 120)
      : undefined;
    const cleanConversationId = options?.context?.conversationId?.trim() || undefined;

    const studentMessage: AiChatMessage = options?.studentMessage ?? {
      id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      conversationId: cleanConversationId,
      sender: 'STUDENT',
      text: cleanQuery,
      subject: backendSubject ?? null,
      lessonId: canonicalLessonId ?? null,
      day: nowDay,
      time: nowTime,
      timestamp: formatAiTimestamp(nowDay, nowTime),
      createdAt: now.toISOString(),
    };

    const body: Record<string, unknown> = {
      message: cleanQuery,
      ...(cleanConversationId ? { conversationId: cleanConversationId } : {}),
      ...(backendSubject ? { subject: backendSubject } : {}),
      ...(canonicalLessonId ? { lessonId: canonicalLessonId } : {}),
      ...(cleanTopic ? { topic: cleanTopic } : {}),
    };

    const apiRes = await request<BackendAiChatResponseDto>('/ai/chat', {
      method: 'POST',
      timeoutMs: 25000,
      body,
    });

    if (apiRes.error || !apiRes.data) {
      return {
        conversationId: cleanConversationId,
        message: null,
        error: mapAiErrorMessage(apiRes.status, apiRes.error),
        conversation: currentHistory,
      };
    }

    const raw = apiRes.data;
    const replyText = (raw.reply || '').trim();
    if (!replyText) {
      return {
        conversationId: raw.conversationId || cleanConversationId,
        message: null,
        error: "Lumina AI couldn't answer right now. Try again.",
        conversation: currentHistory,
      };
    }

    const dt = extractDayAndTime({ day: raw.day, time: raw.createdAt }, tz);
    const iso = toIsoWithOffsetFromDayTime(dt.day, dt.time, undefined, tz);
    const suggestedActions =
      Array.isArray(raw.suggestedActions) && raw.suggestedActions.length > 0
        ? raw.suggestedActions
        : undefined;

    const resolvedConvId = raw.conversationId || cleanConversationId;
    const aiMessage: AiChatMessage = {
      id: raw.messageId || `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      conversationId: resolvedConvId,
      sender: 'LUMINA_AI',
      text: replyText,
      audioPrompt: replyText,
      ...(suggestedActions ? { suggestedActions } : {}),
      blocked: Boolean(raw.blocked),
      subject: raw.subject ?? backendSubject ?? null,
      lessonId: raw.lessonId ?? canonicalLessonId ?? null,
      day: dt.day || undefined,
      time: dt.time || undefined,
      timestamp: formatAiTimestamp(dt.day, dt.time, iso),
      createdAt: iso,
    };

    const updatedConversation = [
      ...currentHistory.map((m) => ({
        ...m,
        conversationId: m.conversationId || resolvedConvId,
      })),
      { ...studentMessage, conversationId: resolvedConvId },
      aiMessage,
    ];

    if (studentId && resolvedConvId) {
      const existingCached = await this.readCachedStore(studentId);
      const nextSummary: AiConversationSummary = {
        id: resolvedConvId,
        userId: studentId,
        title: cleanTopic || cleanQuery.slice(0, 60),
        subject: aiMessage.subject ?? null,
        lessonId: aiMessage.lessonId ?? null,
        topic: cleanTopic ?? null,
        day: aiMessage.day ?? nowDay,
        lastMessageAt: aiMessage.time ?? nowTime,
        messages: updatedConversation,
      };
      const filtered = existingCached.filter((c) => c.id !== resolvedConvId);
      await this.writeCachedStore(studentId, [nextSummary, ...filtered]);
    }

    return {
      conversationId: resolvedConvId,
      message: aiMessage,
      error: null,
      conversation: updatedConversation,
    };
  }
}

export const aiService = new AiService();

syncEngine.registerPostSyncHook(async (userId) => {
  await aiService.prefetchHistoryAfterSignIn(userId);
});
