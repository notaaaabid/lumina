import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../../constants/theme';
import { Header } from '../navigation/Header';
import { Input } from '../common/Input';
import { EmptyState } from '../common/EmptyState';
import { OfflineNoticeBar } from '../common/OfflineNoticeBar';
import { useAuth } from '../../context/AuthContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useIsOnline } from '../../hooks/useIsOnline';
import { messagingService } from '../../services/messaging/messagingService';
import { Message } from '../../types';
import { formatDisplayDayTime } from '../../utils/dateTime';

const CHAT_POLL_INTERVAL_MS = 5000;

export interface ChatThreadViewProps {
  participantId: string;
  initialConversationId?: string;
  initialParticipantName?: string;
  roleScope: 'STUDENT' | 'TEACHER';
}

export const ChatThreadView: React.FC<ChatThreadViewProps> = ({
  participantId,
  initialConversationId,
  initialParticipantName,
  roleScope,
}) => {
  const { user } = useAuth();
  const { settings } = useAccessibility();
  const isOnline = useIsOnline();
  const scrollViewRef = useRef<ScrollView>(null);

  const [conversationId, setConversationId] = useState(initialConversationId || '');
  const [participantName, setParticipantName] = useState(
    initialParticipantName || (roleScope === 'STUDENT' ? 'Educator' : 'Student')
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendNotice, setSendNotice] = useState<string | null>(null);

  const fetchThread = useCallback(
    async (convIdToFetch: string, shouldMarkRead: boolean) => {
      const res = await messagingService.getMessages(convIdToFetch);
      setMessages(res.items);
      if (shouldMarkRead) {
        const hasUnreadFromOther = res.items.some(
          (m) => m.senderId !== user?.id && !m.readAt
        );
        if (hasUnreadFromOther) {
          await messagingService.markConversationRead(convIdToFetch).catch(() => {});
        }
      }
    },
    [user?.id]
  );

  const initAndLoad = useCallback(async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    try {
      let resolvedConvId = initialConversationId || '';
      if (!resolvedConvId) {
        if (!participantId) {
          setLoadError('No participant selected for this chat.');
          setLoading(false);
          return;
        }
        const conv = await messagingService.getOrCreateConversationWith(participantId);
        resolvedConvId = conv.id;
        if (conv.participantName) {
          setParticipantName(conv.participantName);
        }
      }
      setConversationId(resolvedConvId);
      await fetchThread(resolvedConvId, true);
      await messagingService.markConversationRead(resolvedConvId).catch(() => {});
    } catch (e: any) {
      setLoadError(e?.message || 'Could not load messages.');
    } finally {
      setLoading(false);
    }
  }, [isOnline, initialConversationId, participantId, fetchThread]);

  // Poll ONLY while this chat screen is focused & online
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void initAndLoad();

      if (!isOnline) {
        return () => {
          active = false;
        };
      }

      const timer = setInterval(() => {
        if (!active || !conversationId || !isOnline) return;
        void fetchThread(conversationId, true).catch(() => {});
      }, CHAT_POLL_INTERVAL_MS);

      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [initAndLoad, fetchThread, conversationId, isOnline])
  );

  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || !isOnline || sending || !conversationId) return;

    setSendNotice(null);
    setSending(true);
    try {
      const sent = await messagingService.sendMessage(conversationId, trimmed);
      setInputText('');
      setMessages((prev) =>
        prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
      );
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: !settings.reducedAnimation });
      }, 60);
    } catch (e: any) {
      setSendNotice(e?.message || 'Could not send message right now.');
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title={participantName}
        subtitle={
          roleScope === 'STUDENT'
            ? 'Direct Student–Teacher Chat'
            : 'Direct Guidance Channel'
        }
        showBack
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => {
            scrollViewRef.current?.scrollToEnd({ animated: false });
          }}
        >
          <View style={styles.securityNotice}>
            <Ionicons name="lock-closed" size={13} color={Colors.lavenderDark} style={{ marginRight: 6 }} />
            <Text style={styles.securityText}>
              Direct 1-on-1 messages • Times shown in 24-hour IST
            </Text>
          </View>

          {loading ? (
            <EmptyState title="Loading chat..." message="Fetching your messages." />
          ) : !isOnline && messages.length === 0 ? (
            <EmptyState
              title="Messages are offline"
              message="Connect to the internet to load and send messages."
            />
          ) : loadError ? (
            <EmptyState
              title="Could not open chat"
              message={loadError}
              actionTitle="Try Again"
              onAction={() => {
                setLoading(true);
                void initAndLoad();
              }}
            />
          ) : messages.length === 0 ? (
            <EmptyState
              title="Start a calm conversation"
              message={`Send a message to ${participantName}.`}
            />
          ) : (
            messages.map((m) => {
              const isMe = m.senderId === user?.id;
              const timestamp = formatDisplayDayTime({
                day: m.day,
                time: m.createdTime,
                iso: m.createdAt,
              });

              return (
                <View
                  key={m.id}
                  style={[
                    styles.bubbleWrap,
                    isMe ? styles.bubbleWrapMe : styles.bubbleWrapOther,
                  ]}
                >
                  <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
                    <Text
                      style={[
                        styles.msgText,
                        isMe ? styles.msgTextMe : styles.msgTextOther,
                        { fontSize: Typography.body.fontSize * settings.textScaleMultiplier },
                      ]}
                    >
                      {m.body}
                    </Text>
                    <View style={styles.timeRow}>
                      <Text style={[styles.timeText, isMe && { color: '#E8F5E9' }]}>
                        {timestamp}
                      </Text>
                      {isMe ? (
                        <Ionicons
                          name={m.readAt ? 'checkmark-done' : 'checkmark'}
                          size={14}
                          color="#E8F5E9"
                          style={{ marginLeft: 4 }}
                        />
                      ) : null}
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        {!isOnline ? (
          <OfflineNoticeBar
            message="Sending messages needs an internet connection. Connect to continue."
            style={{ marginHorizontal: 16, marginBottom: 8 }}
          />
        ) : sendNotice ? (
          <OfflineNoticeBar
            message={sendNotice}
            style={{ marginHorizontal: 16, marginBottom: 8 }}
          />
        ) : null}

        <View style={styles.inputBar}>
          <View style={{ flex: 1 }}>
            <Input
              placeholder={isOnline ? 'Type a clear, calm message...' : 'Offline — connect to message'}
              value={inputText}
              onChangeText={setInputText}
              editable={isOnline && Boolean(conversationId)}
              containerStyle={{ marginBottom: 0 }}
            />
          </View>
          <Pressable
            onPress={() => void handleSend()}
            disabled={!isOnline || !inputText.trim() || sending || !conversationId}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            style={[
              styles.sendBtn,
              (!isOnline || !inputText.trim() || sending || !conversationId) && {
                opacity: 0.45,
              },
            ]}
          >
            <Ionicons name="send" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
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
    paddingBottom: 24,
  },
  securityNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.lavenderSoft,
    padding: 10,
    borderRadius: Radius.full,
    marginBottom: 16,
  },
  securityText: {
    ...Typography.small,
    color: Colors.lavenderDark,
    fontWeight: '700',
    fontSize: 11,
  },
  bubbleWrap: {
    marginBottom: 12,
    maxWidth: '84%',
  },
  bubbleWrapMe: {
    alignSelf: 'flex-end',
  },
  bubbleWrapOther: {
    alignSelf: 'flex-start',
  },
  bubble: {
    padding: 14,
    borderRadius: Radius.xl,
  },
  bubbleMe: {
    backgroundColor: Colors.ink,
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    borderBottomLeftRadius: 4,
  },
  msgText: {
    lineHeight: 22,
  },
  msgTextMe: {
    color: '#FFFFFF',
  },
  msgTextOther: {
    color: Colors.ink,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  timeText: {
    ...Typography.small,
    fontSize: 10,
    color: Colors.textMuted,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 10,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
