import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ChatThreadView } from '../../../components/messaging/ChatThreadView';

export default function StudentMessagingScreen() {
  const { teacherId, conversationId, name } = useLocalSearchParams<{
    teacherId: string;
    conversationId?: string;
    name?: string;
  }>();

  return (
    <ChatThreadView
      participantId={teacherId || ''}
      initialConversationId={conversationId}
      initialParticipantName={name}
      roleScope="STUDENT"
    />
  );
}
