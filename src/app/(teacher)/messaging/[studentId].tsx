import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ChatThreadView } from '../../../components/messaging/ChatThreadView';

export default function TeacherMessagingScreen() {
  const { studentId, conversationId, name } = useLocalSearchParams<{
    studentId: string;
    conversationId?: string;
    name?: string;
  }>();

  return (
    <ChatThreadView
      participantId={studentId || ''}
      initialConversationId={conversationId}
      initialParticipantName={name}
      roleScope="TEACHER"
    />
  );
}
