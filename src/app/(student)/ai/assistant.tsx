import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { Colors, FontFamily, Radius, Typography } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useIsOnline } from '../../../hooks/useIsOnline';
import { aiService, AiChatMessage } from '../../../services/ai/aiService';
import {
  formatDisplayDayTime,
  getLocalDateKey,
  getLocalTimeKey,
} from '../../../utils/dateTime';
import {
  normalizeSubjectToBackend,
  resolveCanonicalLessonId,
} from '../../../utils/learningMappings';

interface InlineSegment {
  text: string;
  bold: boolean;
}

function parseBoldSegments(line: string): InlineSegment[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((part) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return { text: part.slice(2, -2), bold: true };
    }
    return { text: part, bold: false };
  });
}

const InlineFormattedText: React.FC<{
  text: string;
  fontSize: number;
  lineHeight: number;
  color: string;
}> = ({ text, fontSize, lineHeight, color }) => {
  const segments = parseBoldSegments(text);
  return (
    <Text style={[styles.aiBodyText, { fontSize, lineHeight, color }]}>
      {segments.map((seg, idx) => (
        <Text
          key={idx}
          style={seg.bold ? { fontFamily: FontFamily.bold, fontWeight: '700' } : undefined}
        >
          {seg.text}
        </Text>
      ))}
    </Text>
  );
};

const FormattedAiResponse: React.FC<{
  text: string;
  fontSize: number;
  color: string;
}> = ({ text, fontSize, color }) => {
  const lineHeight = Math.round(fontSize * 1.5);
  const blocks = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <View style={styles.formattedWrap}>
      {blocks.map((block, bIdx) => {
        const lines = block
          .split('\n')
          .map((l) => l.trimEnd())
          .filter((l) => l.trim().length > 0);

        return (
          <View key={bIdx} style={styles.formattedBlock}>
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              const numberedMatch = trimmed.match(/^(\d+[.)])\s+(.*)$/);
              if (numberedMatch) {
                return (
                  <View key={lIdx} style={styles.listRow}>
                    <Text
                      style={[
                        styles.listMarker,
                        { fontSize, lineHeight, color },
                      ]}
                    >
                      {numberedMatch[1]}
                    </Text>
                    <View style={styles.listContent}>
                      <InlineFormattedText
                        text={numberedMatch[2]}
                        fontSize={fontSize}
                        lineHeight={lineHeight}
                        color={color}
                      />
                    </View>
                  </View>
                );
              }

              const bulletMatch = trimmed.match(/^(?:[-*•])\s+(.*)$/);
              if (bulletMatch) {
                return (
                  <View key={lIdx} style={styles.listRow}>
                    <Text
                      style={[
                        styles.listMarker,
                        { fontSize, lineHeight, color },
                      ]}
                    >
                      •
                    </Text>
                    <View style={styles.listContent}>
                      <InlineFormattedText
                        text={bulletMatch[1]}
                        fontSize={fontSize}
                        lineHeight={lineHeight}
                        color={color}
                      />
                    </View>
                  </View>
                );
              }

              return (
                <InlineFormattedText
                  key={lIdx}
                  text={trimmed}
                  fontSize={fontSize}
                  lineHeight={lineHeight}
                  color={color}
                />
              );
            })}
          </View>
        );
      })}
    </View>
  );
};

interface FailedSendState {
  error: string;
  baseHistory: AiChatMessage[];
  studentMessage: AiChatMessage;
  conversationId?: string;
}

export default function AiAssistantScreen() {
  const params = useLocalSearchParams<{
    subject?: string;
    lessonId?: string;
    topic?: string;
  }>();
  const { isLoaded, isSignedIn, user, studentProfile } = useAuth();
  const userId = user?.id ?? null;
  const isOnline = useIsOnline();
  const { settings } = useAccessibility();

  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [inputText, setInputText] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [failedState, setFailedState] = useState<FailedSendState | null>(null);
  const [clearError, setClearError] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const scrollViewRef = useRef<ScrollView>(null);

  const timezone = studentProfile?.timezone;
  const activeLessonId =
    typeof params.lessonId === 'string' && params.lessonId.trim()
      ? resolveCanonicalLessonId(params.lessonId.trim())
      : undefined;
  const activeSubject =
    typeof params.subject === 'string' && params.subject.trim()
      ? normalizeSubjectToBackend(params.subject.trim())
      : undefined;
  const activeTopic =
    typeof params.topic === 'string' && params.topic.trim()
      ? params.topic.trim()
      : undefined;

  useEffect(() => {
    let active = true;

    const loadHistory = async () => {
      if (!isLoaded) return;
      if (!isSignedIn || !userId) {
        if (active) {
          setMessages([]);
          setConversationId(undefined);
          setLoadingHistory(false);
        }
        return;
      }

      setLoadingHistory(true);
      try {
        const cached = await aiService.getCachedConversationHistory(userId, activeLessonId);
        if (active) {
          setMessages(cached.messages);
          setConversationId(cached.conversationId);
        }

        if (isOnline) {
          const remote = await aiService.getConversationHistory(userId, activeLessonId);
          if (active && !remote.fromCache) {
            setMessages(remote.messages);
            setConversationId(remote.conversationId);
          }
        }
      } finally {
        if (active) {
          setLoadingHistory(false);
        }
      }
    };

    void loadHistory();

    return () => {
      active = false;
      Speech.stop().catch(() => {});
    };
  }, [isLoaded, isSignedIn, userId, activeLessonId, isOnline]);

  const scrollToLatest = useCallback(() => {
    scrollViewRef.current?.scrollToEnd({ animated: !settings.reducedAnimation });
  }, [settings.reducedAnimation]);

  useEffect(() => {
    if (messages.length === 0 && !sending && !failedState) return;
    const timer = setTimeout(scrollToLatest, 60);
    return () => clearTimeout(timer);
  }, [messages.length, sending, failedState, scrollToLatest]);

  const sendMessageText = useCallback(
    async (rawText: string, clearComposer: boolean) => {
      const cleanText = rawText.trim();
      if (!cleanText || sending || !isOnline) return;

      const now = new Date();
      const day = getLocalDateKey(now, timezone);
      const time = getLocalTimeKey(now, timezone);

      const studentMessage: AiChatMessage = {
        id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        conversationId,
        sender: 'STUDENT',
        text: cleanText,
        subject: activeSubject ?? null,
        lessonId: activeLessonId ?? null,
        day,
        time,
        timestamp: formatDisplayDayTime({ day, time }, timezone, now),
        createdAt: now.toISOString(),
      };

      const baseHistory = [...messages];

      setClearError(null);
      setFailedState(null);
      if (clearComposer) {
        setInputText('');
      }
      setMessages([...baseHistory, studentMessage]);
      setSending(true);

      try {
        const result = await aiService.sendQuery(cleanText, {
          context: {
            studentId: userId ?? undefined,
            conversationId,
            subject: activeSubject,
            lessonId: activeLessonId,
            topic: activeTopic,
          },
          history: baseHistory,
          studentMessage,
        });

        if (result.conversationId) {
          setConversationId(result.conversationId);
        }

        if (result.error || !result.message) {
          setFailedState({
            error: result.error || "Lumina AI couldn't answer right now. Try again.",
            baseHistory,
            studentMessage,
            conversationId: result.conversationId || conversationId,
          });
          return;
        }

        setMessages(result.conversation);
      } finally {
        setSending(false);
      }
    },
    [
      sending,
      isOnline,
      timezone,
      conversationId,
      activeSubject,
      activeLessonId,
      activeTopic,
      messages,
      userId,
    ]
  );

  const handleSend = useCallback(async () => {
    await sendMessageText(inputText, true);
  }, [sendMessageText, inputText]);

  const handleRetry = useCallback(async () => {
    if (!failedState || sending || !isOnline) return;

    const { baseHistory, studentMessage, conversationId: failedConvId } = failedState;
    setFailedState(null);
    setSending(true);

    try {
      const result = await aiService.sendQuery(studentMessage.text, {
        context: {
          studentId: userId ?? undefined,
          conversationId: failedConvId || conversationId,
          subject: activeSubject,
          lessonId: activeLessonId,
          topic: activeTopic,
        },
        history: baseHistory,
        studentMessage,
      });

      if (result.conversationId) {
        setConversationId(result.conversationId);
      }

      if (result.error || !result.message) {
        setFailedState({
          error: result.error || "Lumina AI couldn't answer right now. Try again.",
          baseHistory,
          studentMessage,
          conversationId: result.conversationId || failedConvId || conversationId,
        });
        return;
      }

      setMessages(result.conversation);
    } finally {
      setSending(false);
    }
  }, [
    failedState,
    sending,
    isOnline,
    userId,
    conversationId,
    activeSubject,
    activeLessonId,
    activeTopic,
  ]);

  const handleClear = useCallback(async () => {
    if (sending || clearing || !isOnline) return;
    setClearError(null);
    setClearing(true);
    try {
      await Speech.stop().catch(() => {});
      setSpeakingMessageId(null);
      const res = await aiService.clearConversation(userId ?? undefined);
      if (!res.success) {
        setClearError(res.error || "Lumina AI couldn't clear your history right now. Try again.");
        return;
      }
      setFailedState(null);
      setConversationId(undefined);
      setMessages([]);
    } finally {
      setClearing(false);
    }
  }, [sending, clearing, isOnline, userId]);

  const handleToggleSpeech = useCallback(
    async (msg: AiChatMessage) => {
      try {
        if (speakingMessageId === msg.id) {
          await Speech.stop();
          setSpeakingMessageId(null);
          return;
        }
        await Speech.stop();
        setSpeakingMessageId(msg.id);
        Speech.speak(msg.audioPrompt || msg.text, {
          rate: 0.9,
          pitch: 1.0,
          onDone: () => setSpeakingMessageId(null),
          onStopped: () => setSpeakingMessageId(null),
          onError: () => setSpeakingMessageId(null),
        });
      } catch {
        setSpeakingMessageId(null);
      }
    },
    [speakingMessageId]
  );

  const bgColor = settings.highContrast ? Colors.highContrast.background : Colors.background;
  const textColor = settings.highContrast ? Colors.highContrast.textPrimary : Colors.ink;
  const secondaryText = settings.highContrast
    ? Colors.highContrast.textSecondary
    : Colors.textSecondary;
  const bodyFontSize = Math.round(15.5 * settings.textScaleMultiplier);
  const labelFontSize = Math.round(12 * settings.textScaleMultiplier);
  const captionFontSize = Math.round(13 * settings.textScaleMultiplier);
  const canSend = isOnline && inputText.trim().length > 0 && !sending;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: bgColor }]} edges={['top', 'bottom']}>
      <Header
        title="Lumina AI"
        showBack
        rightAction={
          messages.length > 0 && isOnline ? (
            <Pressable
              onPress={handleClear}
              disabled={sending || clearing}
              style={[styles.clearBtn, (sending || clearing) && { opacity: 0.5 }]}
              accessibilityRole="button"
              accessibilityLabel="Clear conversation"
            >
              <Ionicons name="create-outline" size={20} color={Colors.ink} />
            </Pressable>
          ) : undefined
        }
      />

      {!isOnline ? (
        <View style={styles.offlineNoticeBar} accessibilityRole="text">
          <Ionicons name="cloud-offline-outline" size={16} color={Colors.textSecondary} />
          <Text
            style={[
              styles.offlineNoticeText,
              { color: secondaryText, fontSize: captionFontSize },
            ]}
          >
            Lumina AI needs an internet connection.
          </Text>
        </View>
      ) : null}

      {clearError ? (
        <View style={styles.clearErrorBar}>
          <Text style={[styles.errorText, { fontSize: captionFontSize }]}>{clearError}</Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardContainer}
      >
        {messages.length === 0 && !loadingHistory ? (
          <View style={styles.emptyContainer}>
            <Text
              style={[
                styles.emptyHeading,
                {
                  color: textColor,
                  fontSize: Math.round(28 * settings.textScaleMultiplier),
                },
              ]}
            >
              Ask your doubts
            </Text>
          </View>
        ) : messages.length === 0 && loadingHistory ? (
          <View style={styles.emptyContainer}>
            <View style={styles.thinkingRow}>
              {settings.reducedAnimation ? (
                <Ionicons name="ellipsis-horizontal" size={18} color={secondaryText} />
              ) : (
                <ActivityIndicator size="small" color={textColor} />
              )}
              <Text
                style={[
                  styles.thinkingText,
                  { color: secondaryText, fontSize: captionFontSize },
                ]}
              >
                Loading conversation...
              </Text>
            </View>
          </View>
        ) : (
          <ScrollView
            ref={scrollViewRef}
            style={styles.scrollView}
            contentContainerStyle={styles.chatScroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={scrollToLatest}
          >
            {messages.map((msg) => {
              const isAi = msg.sender === 'LUMINA_AI';

              if (!isAi) {
                return (
                  <View key={msg.id} style={styles.userRow}>
                    <View style={styles.userBubble}>
                      <Text
                        style={[
                          styles.userBubbleText,
                          {
                            fontSize: bodyFontSize,
                            lineHeight: Math.round(bodyFontSize * 1.45),
                          },
                        ]}
                      >
                        {msg.text}
                      </Text>
                    </View>
                  </View>
                );
              }

              const isSpeaking = speakingMessageId === msg.id;
              const actions =
                Array.isArray(msg.suggestedActions) && msg.suggestedActions.length > 0
                  ? msg.suggestedActions
                  : null;

              return (
                <View key={msg.id} style={styles.aiRow}>
                  <Text
                    style={[
                      styles.aiSenderLabel,
                      { color: secondaryText, fontSize: labelFontSize },
                    ]}
                  >
                    Lumina AI
                  </Text>
                  <FormattedAiResponse
                    text={msg.text}
                    fontSize={bodyFontSize}
                    color={textColor}
                  />
                  <Pressable
                    onPress={() => handleToggleSpeech(msg)}
                    accessibilityRole="button"
                    accessibilityLabel={isSpeaking ? 'Stop reading aloud' : 'Read response aloud'}
                    hitSlop={8}
                    style={styles.speakBtn}
                  >
                    <Ionicons
                      name={isSpeaking ? 'stop-circle-outline' : 'volume-medium-outline'}
                      size={17}
                      color={secondaryText}
                    />
                  </Pressable>
                  {actions ? (
                    <View style={styles.suggestedActionsWrap}>
                      {actions.map((act) => (
                        <Pressable
                          key={act.id}
                          onPress={() => {
                            void sendMessageText(act.label, false);
                          }}
                          disabled={!isOnline || sending}
                          accessibilityRole="button"
                          accessibilityLabel={act.label}
                          style={[
                            styles.suggestedActionChip,
                            (!isOnline || sending) && { opacity: 0.5 },
                          ]}
                        >
                          <Text
                            style={[
                              styles.suggestedActionText,
                              { color: textColor, fontSize: captionFontSize },
                            ]}
                          >
                            {act.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}

            {sending ? (
              <View style={styles.aiRow}>
                <Text
                  style={[
                    styles.aiSenderLabel,
                    { color: secondaryText, fontSize: labelFontSize },
                  ]}
                >
                  Lumina AI
                </Text>
                <View style={styles.thinkingRow}>
                  {settings.reducedAnimation ? (
                    <Ionicons name="ellipsis-horizontal" size={18} color={secondaryText} />
                  ) : (
                    <ActivityIndicator size="small" color={textColor} />
                  )}
                  <Text
                    style={[
                      styles.thinkingText,
                      { color: secondaryText, fontSize: captionFontSize },
                    ]}
                  >
                    Thinking...
                  </Text>
                </View>
              </View>
            ) : null}

            {failedState ? (
              <View style={styles.errorRow}>
                <Text style={[styles.errorText, { fontSize: captionFontSize }]}>
                  {failedState.error}
                </Text>
                <Pressable
                  onPress={handleRetry}
                  disabled={!isOnline || sending}
                  accessibilityRole="button"
                  accessibilityLabel="Retry sending question"
                  style={[styles.retryBtn, (!isOnline || sending) && { opacity: 0.5 }]}
                >
                  <Ionicons name="refresh" size={14} color="#FFFFFF" />
                  <Text
                    style={[
                      styles.retryText,
                      { fontSize: Math.round(12 * settings.textScaleMultiplier) },
                    ]}
                  >
                    Retry
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>
        )}

        {/* Chat Input Bar */}
        <View style={[styles.composerWrapper, { backgroundColor: bgColor }]}>
          <View
            style={[
              styles.inputContainer,
              settings.highContrast && { borderColor: Colors.ink, borderWidth: 1.5 },
            ]}
          >
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder="Ask Lumina AI..."
              placeholderTextColor={Colors.textMuted}
              multiline
              editable={!sending}
              returnKeyType="send"
              submitBehavior="submit"
              onSubmitEditing={handleSend}
              style={[
                styles.textInput,
                {
                  color: textColor,
                  fontSize: bodyFontSize,
                },
              ]}
            />
          </View>

          <Pressable
            onPress={handleSend}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send question"
            accessibilityState={{ disabled: !canSend }}
            style={({ pressed }) => [
              styles.sendBtn,
              !canSend && styles.sendBtnDisabled,
              pressed && canSend && { opacity: 0.85 },
            ]}
          >
            {sending ? (
              settings.reducedAnimation ? (
                <Ionicons name="ellipsis-horizontal" size={18} color="#FFFFFF" />
              ) : (
                <ActivityIndicator size="small" color="#FFFFFF" />
              )
            ) : (
              <Ionicons name="arrow-up" size={20} color="#FFFFFF" />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  keyboardContainer: {
    flex: 1,
  },
  clearBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyHeading: {
    fontFamily: FontFamily.bold,
    fontWeight: '700',
    letterSpacing: -0.4,
    textAlign: 'center',
    color: Colors.ink,
  },
  scrollView: {
    flex: 1,
  },
  chatScroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 20,
  },
  userRow: {
    alignItems: 'flex-end',
  },
  userBubble: {
    maxWidth: '82%',
    backgroundColor: Colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 20,
    borderBottomRightRadius: 6,
  },
  userBubbleText: {
    fontFamily: FontFamily.medium,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  aiRow: {
    alignItems: 'flex-start',
    paddingRight: 8,
  },
  aiSenderLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    letterSpacing: 0.1,
  },
  formattedWrap: {
    gap: 10,
    width: '100%',
  },
  formattedBlock: {
    gap: 6,
  },
  aiBodyText: {
    fontFamily: FontFamily.regular,
    fontWeight: '400',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingLeft: 4,
  },
  listMarker: {
    fontFamily: FontFamily.bold,
    fontWeight: '700',
    marginRight: 8,
    minWidth: 16,
  },
  listContent: {
    flex: 1,
  },
  speakBtn: {
    marginTop: 8,
    paddingVertical: 4,
    paddingRight: 8,
    alignSelf: 'flex-start',
  },
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  thinkingText: {
    ...Typography.caption,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: Colors.redLight,
    borderRadius: Radius.md,
  },
  errorText: {
    ...Typography.caption,
    color: Colors.redDark,
    flex: 1,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#000000',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  retryText: {
    ...Typography.small,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  composerWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
  },
  inputContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 11 : 8,
    minHeight: 48,
    maxHeight: 132,
    justifyContent: 'center',
  },
  textInput: {
    fontFamily: FontFamily.regular,
    paddingTop: 0,
    paddingBottom: 0,
    maxHeight: 110,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: Radius.full,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.35,
  },
  offlineNoticeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  offlineNoticeText: {
    ...Typography.caption,
    fontFamily: FontFamily.medium,
    flex: 1,
  },
  clearErrorBar: {
    marginHorizontal: 16,
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.redLight,
  },
  suggestedActionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  suggestedActionChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  suggestedActionText: {
    ...Typography.caption,
    fontFamily: FontFamily.medium,
  },
});
