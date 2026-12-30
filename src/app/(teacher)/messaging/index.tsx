import React from 'react';
import { ConversationListView } from '../../../components/messaging/ConversationListView';

export default function TeacherConversationsScreen() {
  return <ConversationListView roleScope="TEACHER" />;
}
