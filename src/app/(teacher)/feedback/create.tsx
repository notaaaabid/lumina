import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Input } from '../../../components/common/Input';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { useToast } from '../../../context/ToastContext';
import { sessionService } from '../../../services/sessions/sessionService';
import { SubjectId } from '../../../types';

export default function CreateFeedbackScreen() {
  const [selectedStudent, setSelectedStudent] = useState('Alex Rivera');
  const [understanding, setUnderstanding] = useState<'NEEDS_SUPPORT' | 'IMPROVING' | 'GOOD' | 'EXCELLENT'>('EXCELLENT');
  const [difficulty, setDifficulty] = useState<'EASY' | 'MODERATE' | 'DIFFICULT'>('EASY');
  const [studentNotes, setStudentNotes] = useState('');
  const [privateNotes, setPrivateNotes] = useState('');
  const [recommendedTopic, setRecommendedTopic] = useState('Visual Addition with 5s Blocks');
  const [loading, setLoading] = useState(false);

  const { showSuccess, showError } = useToast();

  const handleSubmit = async () => {
    if (!studentNotes.trim()) {
      showError('Please write student-visible feedback.');
      return;
    }
    setLoading(true);
    await sessionService.addSessionFeedback('sess_today_01', {
      id: 'fb_' + Date.now(),
      sessionId: 'sess_today_01',
      studentId: 'usr_student_alex_01',
      teacherId: 'tch_sarah_jenkins',
      date: new Date().toLocaleDateString(),
      understandingLevel: understanding,
      difficultyPerceived: difficulty,
      studentVisibleNotes: studentNotes,
      privateTeacherNotes: privateNotes,
      recommendedPracticeSubject: 'math',
      recommendedTopic,
    });
    setLoading(false);
    showSuccess('Feedback Sent! ⭐', `Shared with ${selectedStudent}.`);
    router.back();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Write Feedback" subtitle="Post-consultation evaluation" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>STUDENT</Text>
          <Text style={styles.studentNameVal}>{selectedStudent}</Text>

          {/* Understanding Level */}
          <Text style={styles.sectionLabel}>OBSERVED UNDERSTANDING LEVEL</Text>
          <View style={styles.pillsGrid}>
            {(['NEEDS_SUPPORT', 'IMPROVING', 'GOOD', 'EXCELLENT'] as const).map((lvl) => {
              const isSelected = understanding === lvl;
              return (
                <Pressable
                  key={lvl}
                  onPress={() => setUnderstanding(lvl)}
                  style={[styles.pillBtn, isSelected && styles.pillBtnActive]}
                >
                  <Text style={[styles.pillBtnText, isSelected && styles.pillBtnTextActive]}>
                    {lvl.replace('_', ' ')}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Perceived Difficulty */}
          <Text style={styles.sectionLabel}>STUDENT's PERCEIVED DIFFICULTY</Text>
          <View style={styles.pillsGrid}>
            {(['EASY', 'MODERATE', 'DIFFICULT'] as const).map((diff) => {
              const isSelected = difficulty === diff;
              return (
                <Pressable
                  key={diff}
                  onPress={() => setDifficulty(diff)}
                  style={[styles.pillBtn, isSelected && styles.pillBtnActive]}
                >
                  <Text style={[styles.pillBtnText, isSelected && styles.pillBtnTextActive]}>
                    {diff}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Student-Visible Encouragement */}
          <Input
            label="Student-Visible Notes (Encouraging & Clear)"
            placeholder="e.g. Great job recognizing addition patterns with blocks today!"
            value={studentNotes}
            onChangeText={setStudentNotes}
            multiline
            numberOfLines={3}
            style={{ height: 80, textAlignVertical: 'top' }}
            containerStyle={{ marginTop: 14 }}
          />

          {/* Private Clinical Teacher Notes */}
          <Input
            label="Private Teacher Notes (Confidential)"
            placeholder="e.g. Alex responded very well to 3-step visual timer."
            value={privateNotes}
            onChangeText={setPrivateNotes}
            multiline
            numberOfLines={2}
            style={{ height: 60, textAlignVertical: 'top' }}
          />

          <Input
            label="Recommended Next Practice Topic"
            value={recommendedTopic}
            onChangeText={setRecommendedTopic}
          />

          <PrimaryButton
            title="SUBMIT FEEDBACK"
            onPress={handleSubmit}
            loading={loading}
            size="large"
            style={{ marginTop: 12 }}
          />
        </View>
      </ScrollView>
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
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  sectionLabel: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 8,
    marginTop: 6,
  },
  studentNameVal: {
    ...Typography.title,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  pillsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  pillBtn: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  pillBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  pillBtnText: {
    ...Typography.small,
    color: Colors.textPrimary,
    fontWeight: '700',
  },
  pillBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
