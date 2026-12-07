// ============================================================================
// LUMINA MESSAGING SERVICE
// Secure Student <-> Teacher Communication Channel
// ============================================================================

import { Message, Conversation, UserRole } from '../../types';
import { getItem, setItem, StorageKeys } from '../../lib/storage';

export const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv_sarah',
    studentId: 'usr_student_alex_01',
    studentName: 'Alex Rivera',
    teacherId: 'tch_sarah_jenkins',
    teacherName: 'Sarah Jenkins, M.Ed.',
    teacherAvatar: '👩‍🏫',
    lastMessageText: 'Great work on the 2s blocks today! See you at 3:00 PM.',
    lastMessageTimestamp: '10:30 AM',
    unreadCount: 1,
  },
  {
    id: 'conv_elena',
    studentId: 'usr_student_alex_01',
    studentName: 'Alex Rivera',
    teacherId: 'tch_elena_rodriguez',
    teacherName: 'Elena Rodriguez, BCBA',
    teacherAvatar: '👩‍💼',
    lastMessageText: 'Your sensory checklist was very thorough. Keep it up!',
    lastMessageTimestamp: 'Yesterday',
    unreadCount: 0,
  },
];

export const INITIAL_MESSAGES: Record<string, Message[]> = {
  conv_sarah: [
    {
      id: 'm1',
      conversationId: 'conv_sarah',
      senderId: 'tch_sarah_jenkins',
      senderName: 'Sarah Jenkins, M.Ed.',
      senderRole: 'TEACHER',
      recipientId: 'usr_student_alex_01',
      text: 'Hello Alex! I am looking forward to our math session today at 3:00 PM.',
      timestamp: '10:15 AM',
      status: 'READ',
    },
    {
      id: 'm2',
      conversationId: 'conv_sarah',
      senderId: 'usr_student_alex_01',
      senderName: 'Alex Rivera',
      senderRole: 'STUDENT',
      recipientId: 'tch_sarah_jenkins',
      text: 'Hi Sarah! I finished the visual counting activity with 3 stars! ⭐',
      timestamp: '10:22 AM',
      status: 'READ',
    },
    {
      id: 'm3',
      conversationId: 'conv_sarah',
      senderId: 'tch_sarah_jenkins',
      senderName: 'Sarah Jenkins, M.Ed.',
      senderRole: 'TEACHER',
      recipientId: 'usr_student_alex_01',
      text: 'Great work on the 2s blocks today! See you at 3:00 PM.',
      timestamp: '10:30 AM',
      status: 'SENT',
    },
  ],
};

class MessagingService {
  async getConversations(_userId: string): Promise<Conversation[]> {
    const saved = await getItem<Conversation[] | null>(StorageKeys.CONVERSATIONS, null);
    if (saved) return saved;
    return INITIAL_CONVERSATIONS;
  }

  async getMessages(conversationId: string): Promise<Message[]> {
    return INITIAL_MESSAGES[conversationId] || [];
  }

  async sendMessage(
    conversationId: string,
    senderId: string,
    senderName: string,
    senderRole: UserRole,
    recipientId: string,
    text: string
  ): Promise<Message> {
    const newMessage: Message = {
      id: 'msg_' + Date.now(),
      conversationId,
      senderId,
      senderName,
      senderRole,
      recipientId,
      text: text.trim(),
      timestamp: 'Just now',
      status: 'SENT',
    };

    if (!INITIAL_MESSAGES[conversationId]) {
      INITIAL_MESSAGES[conversationId] = [];
    }
    INITIAL_MESSAGES[conversationId].push(newMessage);

    return newMessage;
  }
}

export const messagingService = new MessagingService();
