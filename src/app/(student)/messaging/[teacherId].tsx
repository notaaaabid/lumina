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
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Input } from '../../../components/common/Input';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import {
  messagingService,
  INITIAL_MESSAGES,
} from '../../../services/messaging/messagingService';
import { Message } from '../../../types';

export default function StudentMessagingScreen() {
  const { teacherId } = useLocalSearchParams<{ teacherId: string }>();
  const convId = 'conv_sarah';

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const { user } = useAuth();
  const { settings } = useAccessibility();

  useEffect(() => {
    messagingService.getMessages(convId).then(setMessages);
  }, [convId]);

  const handleSend = async () => {
    if (!inputText.trim()) return;
    const sent = await messagingService.sendMessage(
      convId,
      user?.id || 'usr_student_alex_01',
      user?.name || 'Alex Rivera',
      'STUDENT',
      teacherId || 'tch_sarah_jenkins',
      inputText
    );
    setMessages((prev) => [...prev, sent]);
    setInputText('');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Teacher Sarah Jenkins"
        subtitle="Special Education & Visual Math"
        showBack
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Security notice */}
          <View style={styles.securityNotice}>
            <Ionicons name="lock-closed" size={13} color={Colors.tealDark} style={{ marginRight: 6 }} />
            <Text style={styles.securityText}>
              Direct educational messages between authorized student & teacher
            </Text>
          </View>

          {messages.map((m) => {
            const isMe = m.senderRole === 'STUDENT';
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
                    {m.text}
                  </Text>
                  <View style={styles.timeRow}>
                    <Text style={[styles.timeText, isMe && { color: '#E8F5E9' }]}>
                      {m.timestamp}
                    </Text>
                    {isMe ? (
                      <Ionicons
                        name="checkmark-done"
                        size={14}
                        color="#E8F5E9"
                        style={{ marginLeft: 4 }}
                      />
                    ) : null}
                  </View>
                </View>
              </View>
            );
          })}
        </ScrollView>

        {/* Composer Bar */}
        <View style={styles.composerBar}>
          <Input
            placeholder="Write a message to your teacher..."
            value={inputText}
            onChangeText={setInputText}
            containerStyle={{ flex: 1, marginBottom: 0, marginRight: 10 }}
          />
          <Pressable
            onPress={handleSend}
            disabled={!inputText.trim()}
            style={[styles.sendBtn, !inputText.trim() && { opacity: 0.5 }]}
          >
            <Ionicons name="send" size={20} color="#FFFFFF" />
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
  scrollContent: {
    padding: 16,
    paddingBottom: 20,
  },
  securityNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tealLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    marginBottom: 16,
    alignSelf: 'center',
  },
  securityText: {
    ...Typography.small,
    color: Colors.tealDark,
    fontSize: 10,
    fontWeight: '700',
  },
  bubbleWrap: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  bubbleWrapMe: {
    justifyContent: 'flex-end',
  },
  bubbleWrapOther: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    padding: 14,
    borderRadius: Radius.lg,
    ...Shadows.subtle,
  },
  bubbleMe: {
    backgroundColor: Colors.primary,
    borderTopRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  msgText: {
    lineHeight: 22,
  },
  msgTextMe: {
    color: '#FFFFFF',
  },
  msgTextOther: {
    color: Colors.textPrimary,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  timeText: {
    ...Typography.small,
    fontSize: 9,
    color: Colors.textMuted,
  },
  composerBar: {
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
