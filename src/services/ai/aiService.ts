// ============================================================================
// LUMINA AI DOUBT ASSISTANT SERVICE
// Personalized, sensory-safe educational assistant routed through the backend
// ============================================================================

import { request } from '../../lib/apiClient';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { LearningLevel } from '../../types';
import { authService } from '../auth/authService';

export interface AiSuggestedAction {
  id: string;
  label: string;
  actionType: string;
}

export interface AiChatMessage {
  id: string;
  sender: 'STUDENT' | 'LUMINA_AI';
  text: string;
  audioPrompt?: string;
  suggestedActions?: AiSuggestedAction[];
  subject?: string;
  timestamp: string;
  createdAt?: string;
}

export interface AiConversationContext {
  studentId?: string;
  learningLevel?: LearningLevel;
  subject?: string;
  topic?: string;
  actionType?: string;
}

const MAX_QUERY_LENGTH = 2000;

export interface AiQueryResult {
  message: AiChatMessage | null;
  error: string | null;
  conversation: AiChatMessage[];
}

export interface ExampleDoubtPrompt {
  id: string;
  subject: 'Mathematics' | 'English' | 'General Knowledge' | 'Life Skills';
  prompt: string;
  color: string;
}

export const EXAMPLE_DOUBT_PROMPTS: ExampleDoubtPrompt[] = [
  {
    id: 'prompt_math',
    subject: 'Mathematics',
    prompt: 'Can you explain how fractions work step by step with an everyday example?',
    color: '#DDF2FE',
  },
  {
    id: 'prompt_english',
    subject: 'English',
    prompt: 'What is the difference between a noun and a verb in a sentence?',
    color: '#EAE6FF',
  },
  {
    id: 'prompt_gk',
    subject: 'General Knowledge',
    prompt: 'Why do we have seasons like summer and winter?',
    color: '#FFF4C7',
  },
  {
    id: 'prompt_lifeskills',
    subject: 'Life Skills',
    prompt: 'What steps should I follow to plan my morning routine calmly?',
    color: '#FFE5D8',
  },
];

const DEFAULT_FOLLOWUP_ACTIONS: AiSuggestedAction[] = [
  { id: 'act_steps', label: 'Break Into Steps', actionType: 'STEP_BY_STEP' },
  { id: 'act_example', label: 'Give an Example', actionType: 'EXAMPLE' },
  { id: 'act_simpler', label: 'Simpler Words', actionType: 'SIMPLIFY' },
];

type StoredConversationsMap = Record<string, AiChatMessage[]>;

interface BackendAiChatResponse {
  reply?: string;
  text?: string;
  audioPrompt?: string;
  audio_prompt?: string;
  message?: Partial<AiChatMessage>;
  suggestedActions?: AiSuggestedAction[];
  suggested_actions?: AiSuggestedAction[];
}

function formatMessageTime(date = new Date()): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

class AiService {
  private getStorageKeyForStudent(studentId?: string): string {
    return studentId?.trim() || 'anonymous_student';
  }

  async getCachedConversationHistory(studentId?: string): Promise<AiChatMessage[]> {
    const resolvedStudentId = studentId || authService.getCurrentSession()?.user?.id;
    return this.getLocalHistory(resolvedStudentId);
  }

  private async getLocalHistory(studentId?: string): Promise<AiChatMessage[]> {
    const key = this.getStorageKeyForStudent(studentId);
    const map = await getItem<StoredConversationsMap>(StorageKeys.CONVERSATIONS, {});
    return Array.isArray(map[key]) ? map[key] : [];
  }

  private async saveLocalHistory(studentId: string | undefined, messages: AiChatMessage[]): Promise<void> {
    const key = this.getStorageKeyForStudent(studentId);
    const map = await getItem<StoredConversationsMap>(StorageKeys.CONVERSATIONS, {});
    map[key] = messages.slice(-60);
    await setItem(StorageKeys.CONVERSATIONS, map);
  }

  async getConversationHistory(studentId?: string): Promise<{
    messages: AiChatMessage[];
    error: string | null;
  }> {
    const session = authService.getCurrentSession();
    const resolvedStudentId = studentId || session?.user?.id;
    const token = session?.token;

    if (resolvedStudentId) {
      const apiRes = await request<AiChatMessage[] | { messages?: AiChatMessage[] }>(
        `/ai/conversations?studentId=${encodeURIComponent(resolvedStudentId)}`,
        {
          method: 'GET',
          token,
          timeoutMs: 4000,
        }
      );

      if (!apiRes.error && apiRes.data) {
        const remoteMessages = Array.isArray(apiRes.data)
          ? apiRes.data
          : Array.isArray(apiRes.data.messages)
            ? apiRes.data.messages
            : null;

        if (remoteMessages) {
          await this.saveLocalHistory(resolvedStudentId, remoteMessages);
          return { messages: remoteMessages, error: null };
        }
      }
    }

    const cached = await this.getLocalHistory(resolvedStudentId);
    return { messages: cached, error: null };
  }

  async clearConversation(studentId?: string): Promise<void> {
    const session = authService.getCurrentSession();
    const resolvedStudentId = studentId || session?.user?.id;
    const token = session?.token;

    if (resolvedStudentId) {
      await request(
        `/ai/conversations?studentId=${encodeURIComponent(resolvedStudentId)}`,
        {
          method: 'DELETE',
          token,
          timeoutMs: 4000,
        }
      );
    }

    const key = this.getStorageKeyForStudent(resolvedStudentId);
    const map = await getItem<StoredConversationsMap>(StorageKeys.CONVERSATIONS, {});
    delete map[key];
    await setItem(StorageKeys.CONVERSATIONS, map);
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
    const learningLevel =
      options?.context?.learningLevel || session?.studentProfile?.learningLevel || 'BEGINNER';
    const currentHistory = options?.history ?? (await this.getLocalHistory(studentId));

    if (!cleanQuery) {
      return {
        message: null,
        error: 'Please type a question first.',
        conversation: currentHistory,
      };
    }

    if (cleanQuery.length > MAX_QUERY_LENGTH) {
      return {
        message: null,
        error: `Please keep your question under ${MAX_QUERY_LENGTH} characters.`,
        conversation: currentHistory,
      };
    }

    const studentMessage: AiChatMessage = options?.studentMessage ?? {
      id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender: 'STUDENT',
      text: cleanQuery,
      subject: options?.context?.subject,
      timestamp: formatMessageTime(),
      createdAt: new Date().toISOString(),
    };

    const apiRes = await request<BackendAiChatResponse>('/ai/chat', {
      method: 'POST',
      token: session?.token,
      timeoutMs: 15000,
      body: {
        learningLevel,
        subject: options?.context?.subject,
        topic: options?.context?.topic,
        actionType: options?.context?.actionType,
        message: cleanQuery,
        history: currentHistory.slice(-16).map((m) => ({
          role: m.sender === 'STUDENT' ? 'user' : 'assistant',
          content: m.text,
          timestamp: m.createdAt || m.timestamp,
        })),
        guidelines: {
          educationalOnly: true,
          noMedicalDiagnosis: true,
          asdFriendlyTone: true,
          structuredStepByStep: true,
          encourageUnderstandingOverDirectAnswers: true,
        },
      },
    });

    if (apiRes.error || !apiRes.data) {
      const errorMessage =
        apiRes.status === 429
          ? 'Lumina AI is busy right now. Please wait a moment and try again.'
          : apiRes.error ||
            'Lumina AI is currently unavailable. Please check your connection and try again.';
      return {
        message: null,
        error: errorMessage,
        conversation: currentHistory,
      };
    }

    const raw = apiRes.data;
    const replyText = (raw.message?.text || raw.reply || raw.text || '').trim();

    if (!replyText) {
      return {
        message: null,
        error: 'Lumina AI sent an empty response. Please try asking again.',
        conversation: currentHistory,
      };
    }

    const aiMessage: AiChatMessage = {
      id: raw.message?.id || `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender: 'LUMINA_AI',
      text: replyText,
      audioPrompt: raw.message?.audioPrompt || raw.audioPrompt || raw.audio_prompt || replyText,
      suggestedActions:
        raw.message?.suggestedActions ||
        raw.suggestedActions ||
        raw.suggested_actions ||
        DEFAULT_FOLLOWUP_ACTIONS,
      subject: raw.message?.subject || options?.context?.subject,
      timestamp: raw.message?.timestamp || formatMessageTime(),
      createdAt: raw.message?.createdAt || new Date().toISOString(),
    };

    const updatedConversation = [...currentHistory, studentMessage, aiMessage];
    await this.saveLocalHistory(studentId, updatedConversation);

    return {
      message: aiMessage,
      error: null,
      conversation: updatedConversation,
    };
  }
}

export const aiService = new AiService();
