import React from 'react';
import { ConversationListView } from '../../../components/messaging/ConversationListView';

export default function StudentConversationsScreen() {
  return <ConversationListView roleScope="STUDENT" />;
}
