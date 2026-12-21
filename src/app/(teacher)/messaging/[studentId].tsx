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
import { EmptyState } from '../../../components/common/EmptyState';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useToast } from '../../../context/ToastContext';
import { messagingService } from '../../../services/messaging/messagingService';
import { teacherService, AuthorizedStudent } from '../../../services/teachers/teacherService';
import { Message } from '../../../types';

export default function TeacherMessagingScreen() {
  const { studentId } = useLocalSearchParams<{ studentId: string }>();
  const targetStudentId = studentId || 'usr_student_alex_01';

  const { user } = useAuth();
  const { settings } = useAccessibility();
  const { showError } = useToast();

  const [student, setStudent] = useState<AuthorizedStudent | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);

  const convId = 'conv_sarah'; // Default conversation key for student-teacher pair

  useEffect(() => {
    const teacherId = user?.id || 'usr_teacher_sarah_01';
    Promise.all([
      teacherService.getAuthorizedStudentById(teacherId, targetStudentId),
      messagingService.getMessages(convId),
    ]).then(([st, msgs]) => {
      setStudent(st);
      setMessages(msgs);
      setLoading(false);
    });
  }, [user?.id, targetStudentId]);

  const handleSend = async () => {
    if (!inputText.trim()) return;

    const tempText = inputText.trim();
    setInputText('');

    const newMsg = await messagingService.sendMessage(
      convId,
      user?.id || 'usr_teacher_sarah_01',
      user?.name || 'Sarah Jenkins, M.Ed.',
      'TEACHER',
      targetStudentId,
      tempText
    );

    setMessages((prev) => [...prev, newMsg]);
  };

  const handleRetryMessage = async (msgId: string, text: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, status: 'SENDING' as const } : m))
    );

    try {
      const resent = await messagingService.sendMessage(
        convId,
        user?.id || 'usr_teacher_sarah_01',
        user?.name || 'Sarah Jenkins, M.Ed.',
        'TEACHER',
        targetStudentId,
        text
      );
      setMessages((prev) => prev.map((m) => (m.id === msgId ? resent : m)));
    } catch {
      showError('Retry failed. Please check network connection.');
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, status: 'FAILED' as const } : m))
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title={student ? `${student.name} ${student.avatar}` : 'Learner Message'}
        subtitle={student ? `Focus: ${student.supportArea}` : 'Direct Guidance Channel'}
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
          {/* Security & Authorization Notice */}
          <View style={styles.securityNotice}>
            <Ionicons name="lock-closed" size={13} color={Colors.lavenderDark} style={{ marginRight: 6 }} />
            <Text style={styles.securityText}>
              Encrypted 1-on-1 direct channel with authorized student
            </Text>
          </View>

          {messages.length === 0 ? (
            <EmptyState
              title="No messages yet"
              message={`Send a warm, encouraging welcome message to ${
                student?.name || 'this student'
              }.`}
            />
          ) : (
            messages.map((m) => {
              const isMe = m.senderRole === 'TEACHER';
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
                      {isMe && m.status === 'SENT' && (
                        <Ionicons name="checkmark" size={14} color="#E8F5E9" style={{ marginLeft: 4 }} />
                      )}
                      {isMe && m.status === 'READ' && (
                        <Ionicons name="checkmark-done" size={14} color="#E8F5E9" style={{ marginLeft: 4 }} />
                      )}
                      {isMe && m.status === 'FAILED' && (
                        <Pressable
                          onPress={() => handleRetryMessage(m.id, m.text)}
                          style={styles.retryBtn}
                        >
                          <Ionicons name="alert-circle" size={14} color={Colors.red} style={{ marginLeft: 4 }} />
                          <Text style={styles.retryText}>Retry</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        {/* Composer Bar */}
        <View style={styles.composerBar}>
          <Input
            placeholder="Write a message to student..."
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
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 20,
    flexGrow: 1,
  },
  securityNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.lavenderLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    marginBottom: 16,
    alignSelf: 'center',
  },
  securityText: {
    ...Typography.small,
    color: Colors.lavenderDark,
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
    borderRadius: Radius.xl,
    ...Shadows.subtle,
  },
  bubbleMe: {
    backgroundColor: Colors.ink,
    borderTopRightRadius: 6,
  },
  bubbleOther: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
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
    fontSize: 9,
    color: Colors.textMuted,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 6,
  },
  retryText: {
    ...Typography.small,
    fontSize: 9,
    color: Colors.red,
    marginLeft: 2,
    fontWeight: '700',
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
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
