import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Header } from '../navigation/Header';
import { EmptyState } from '../common/EmptyState';
import { OfflineNoticeBar } from '../common/OfflineNoticeBar';
import { useIsOnline } from '../../hooks/useIsOnline';
import { messagingService } from '../../services/messaging/messagingService';
import { Conversation } from '../../types';
import { formatDisplayDayTime } from '../../utils/dateTime';

export interface ConversationListViewProps {
  roleScope: 'STUDENT' | 'TEACHER';
}

export const ConversationListView: React.FC<ConversationListViewProps> = ({
  roleScope,
}) => {
  const isOnline = useIsOnline();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    setErrorMsg(null);
    try {
      const res = await messagingService.getConversations();
      setConversations(res.items);
      setTotalUnread(res.totalUnread);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Could not load your conversations.');
      setConversations([]);
    } finally {
      setLoading(false);
    }
  }, [isOnline]);

  useFocusEffect(
    useCallback(() => {
      void loadConversations();
    }, [loadConversations])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadConversations();
    setRefreshing(false);
  };

  const handleOpenConversation = (conv: Conversation) => {
    if (roleScope === 'STUDENT') {
      router.push({
        pathname: '/(student)/messaging/[teacherId]',
        params: {
          teacherId: conv.participantId,
          conversationId: conv.id,
          name: conv.participantName || 'Teacher',
        },
      } as any);
    } else {
      router.push({
        pathname: '/(teacher)/messaging/[studentId]',
        params: {
          studentId: conv.participantId,
          conversationId: conv.id,
          name: conv.participantName || 'Student',
        },
      } as any);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title={totalUnread > 0 ? `Messages (${totalUnread})` : 'Messages'}
        subtitle={
          roleScope === 'STUDENT'
            ? 'Direct chats with your educators'
            : 'Direct chats with your students'
        }
        showBack
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.ink} />
        }
      >
        {!isOnline ? (
          <OfflineNoticeBar
            message="Messages require an internet connection. Connect to read or send messages."
            style={{ marginBottom: 14 }}
          />
        ) : null}

        {loading ? (
          <EmptyState
            title="Loading conversations..."
            message="Checking your messages."
          />
        ) : !isOnline ? (
          <EmptyState
            title="Messages are offline"
            message="Connect to the internet to load your message list."
          />
        ) : errorMsg ? (
          <EmptyState
            title="Could not load conversations"
            message={errorMsg}
            actionTitle="Try Again"
            onAction={() => {
              setLoading(true);
              void loadConversations();
            }}
          />
        ) : conversations.length === 0 ? (
          <EmptyState
            title="No messages yet"
            message={
              roleScope === 'STUDENT'
                ? 'Open a teacher profile to start a calm conversation.'
                : 'Open a student profile in your roster to send a message.'
            }
          />
        ) : (
          conversations.map((conv) => {
            const name = conv.participantName || (roleScope === 'STUDENT' ? 'Educator' : 'Student');
            const timeLabel = conv.lastMessageDay
              ? formatDisplayDayTime({
                  day: conv.lastMessageDay,
                  time: conv.lastMessageTime,
                })
              : '';

            return (
              <Pressable
                key={conv.id}
                onPress={() => handleOpenConversation(conv)}
                accessibilityRole="button"
                accessibilityLabel={`Conversation with ${name}${
                  conv.unreadCount > 0 ? `, ${conv.unreadCount} unread messages` : ''
                }`}
                style={({ pressed }) => [styles.card, { opacity: pressed ? 0.92 : 1 }]}
              >
                <View style={styles.avatarWrap}>
                  <Ionicons
                    name={roleScope === 'STUDENT' ? 'school-outline' : 'person-outline'}
                    size={22}
                    color={Colors.lavenderDark}
                  />
                </View>

                <View style={styles.bodyCol}>
                  <View style={styles.topRow}>
                    <Text style={styles.nameText} numberOfLines={1}>
                      {name}
                    </Text>
                    {timeLabel ? <Text style={styles.timeText}>{timeLabel}</Text> : null}
                  </View>

                  <View style={styles.bottomRow}>
                    <Text
                      style={[
                        styles.previewText,
                        conv.unreadCount > 0 && { color: Colors.ink, fontWeight: '700' },
                      ]}
                      numberOfLines={1}
                    >
                      {conv.lastMessageBody || 'No messages yet — tap to start chatting'}
                    </Text>

                    {conv.unreadCount > 0 ? (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadBadgeText}>
                          {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  avatarWrap: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  bodyCol: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  nameText: {
    ...Typography.subtitle,
    color: Colors.ink,
    flex: 1,
  },
  timeText: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    flex: 1,
  },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    ...Typography.small,
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
