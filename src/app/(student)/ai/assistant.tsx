import React, { useState, useEffect } from 'react';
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
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Input } from '../../../components/common/Input';
import { AudioControl } from '../../../components/common/AudioControl';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { aiService, AiChatMessage } from '../../../services/ai/aiService';

export default function AiAssistantScreen() {
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);

  const { settings } = useAccessibility();

  useEffect(() => {
    aiService.getInitialGreeting().then((greeting) => {
      setMessages([greeting]);
    });
  }, []);

  const handleSendMessage = async (textToSend: string, actionType?: string) => {
    if (!textToSend.trim() && !actionType) return;

    const userMsg: AiChatMessage = {
      id: 'usr_' + Date.now(),
      sender: 'STUDENT',
      text: textToSend || (actionType === 'SIMPLIFY' ? 'Can you make this easier?' : 'Please explain this again'),
      timestamp: 'Just now',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setLoading(true);

    try {
      const reply = await aiService.sendQuery(textToSend, actionType);
      setMessages((prev) => [...prev, reply]);
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestedAction = (actionType: string) => {
    if (actionType === 'TEACHER') {
      router.push('/(student)/teachers');
      return;
    }
    if (actionType === 'TRY') {
      router.back();
      return;
    }
    handleSendMessage('', actionType);
  };

  const handleClear = async () => {
    const greeting = await aiService.getInitialGreeting();
    setMessages([greeting]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Lumina Companion ✨"
        subtitle="Calm, step-by-step learning assistant"
        showBack
        rightAction={
          <Pressable onPress={handleClear} style={styles.clearBtn} accessibilityLabel="Clear chat">
            <Ionicons name="trash-outline" size={20} color={Colors.textSecondary} />
          </Pressable>
        }
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.chatScroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Medical & Diagnostic Disclaimer Pill */}
          <View style={styles.disclaimerPill}>
            <Ionicons name="shield-outline" size={13} color={Colors.tealDark} style={{ marginRight: 4 }} />
            <Text style={styles.disclaimerText}>
              Educational tutor only • Never provides medical advice
            </Text>
          </View>

          {messages.map((msg) => {
            const isAi = msg.sender === 'LUMINA_AI';
            return (
              <View
                key={msg.id}
                style={[
                  styles.messageBubbleWrap,
                  isAi ? styles.aiBubbleWrap : styles.userBubbleWrap,
                ]}
              >
                {isAi ? (
                  <View style={styles.aiAvatarCircle}>
                    <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                  </View>
                ) : null}

                <View
                  style={[
                    styles.bubble,
                    isAi ? styles.aiBubble : styles.userBubble,
                  ]}
                >
                  <Text
                    style={[
                      styles.bubbleText,
                      isAi ? styles.aiBubbleText : styles.userBubbleText,
                      { fontSize: Typography.bodyLarge.fontSize * settings.textScaleMultiplier },
                    ]}
                  >
                    {msg.text}
                  </Text>

                  {/* Audio read-aloud option */}
                  {msg.audioPrompt && isAi ? (
                    <AudioControl
                      textToRead={msg.audioPrompt}
                      label="Listen to answer 🔊"
                    />
                  ) : null}

                  {/* Interactive Quick Prompts */}
                  {msg.suggestedActions && msg.suggestedActions.length > 0 ? (
                    <View style={styles.actionsWrap}>
                      {msg.suggestedActions.map((act) => (
                        <Pressable
                          key={act.id}
                          onPress={() => handleSuggestedAction(act.actionType)}
                          style={styles.actionChip}
                        >
                          <Text style={styles.actionChipText}>{act.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })}

          {loading ? (
            <View style={styles.aiThinkingRow}>
              <View style={styles.aiAvatarCircle}>
                <Ionicons name="sparkles" size={16} color="#FFFFFF" />
              </View>
              <View style={styles.thinkingBubble}>
                <Text style={styles.thinkingText}>Lumina is thinking gently...</Text>
              </View>
            </View>
          ) : null}
        </ScrollView>

        {/* Input Bar */}
        <View style={styles.inputBar}>
          <Input
            placeholder="Type your question gently here..."
            value={inputText}
            onChangeText={setInputText}
            containerStyle={{ flex: 1, marginBottom: 0, marginRight: 10 }}
          />
          <Pressable
            onPress={() => handleSendMessage(inputText)}
            disabled={!inputText.trim() || loading}
            style={[
              styles.sendBtn,
              (!inputText.trim() || loading) && { opacity: 0.5 },
            ]}
          >
            <Ionicons name="arrow-up" size={24} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F7',
  },
  clearBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
  },
  chatScroll: {
    padding: 16,
    paddingBottom: 24,
  },
  disclaimerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: Colors.tealLight,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.full,
    marginBottom: 16,
  },
  disclaimerText: {
    ...Typography.small,
    color: Colors.tealDark,
    fontSize: 10,
    fontWeight: '700',
  },
  messageBubbleWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  aiBubbleWrap: {
    justifyContent: 'flex-start',
  },
  userBubbleWrap: {
    justifyContent: 'flex-end',
  },
  aiAvatarCircle: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.purple,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 4,
  },
  bubble: {
    maxWidth: '82%',
    padding: 14,
    borderRadius: Radius.xl,
    ...Shadows.subtle,
  },
  aiBubble: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 4,
    borderWidth: 1.5,
    borderColor: '#E5E5E5',
  },
  userBubble: {
    backgroundColor: Colors.primary,
    borderTopRightRadius: 4,
  },
  bubbleText: {
    ...Typography.body,
    lineHeight: 22,
  },
  aiBubbleText: {
    color: Colors.textPrimary,
  },
  userBubbleText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  actionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  actionChip: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  actionChipText: {
    ...Typography.small,
    color: Colors.textPrimary,
    fontWeight: '700',
  },
  aiThinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  thinkingBubble: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  thinkingText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
