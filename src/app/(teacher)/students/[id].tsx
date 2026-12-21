import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { ProgressBar } from '../../../components/learning/ProgressBar';
import { EmptyState } from '../../../components/common/EmptyState';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { teacherService, AuthorizedStudent } from '../../../services/teachers/teacherService';

export default function TeacherStudentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const studentId = id || 'usr_student_alex_01';

  const { user } = useAuth();
  const { settings } = useAccessibility();

  const [student, setStudent] = useState<AuthorizedStudent | null>(null);
  const [loading, setLoading] = useState(true);

  const teacherId = user?.id || 'usr_teacher_sarah_01';

  useEffect(() => {
    teacherService.getAuthorizedStudentById(teacherId, studentId).then((res) => {
      setStudent(res);
      setLoading(false);
    });
  }, [teacherId, studentId]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Student Profile" showBack />
        <View style={styles.centerLoading}>
          <Text style={styles.loadingText}>Verifying authorization & loading records...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Unauthorized or Not Found State
  if (!student) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Student Profile" showBack />
        <View style={styles.unauthWrap}>
          <View style={styles.lockCircle}>
            <Ionicons name="lock-closed" size={48} color={Colors.red} />
          </View>
          <Text style={styles.unauthTitle}>Access Restricted</Text>
          <Text style={styles.unauthDesc}>
            You do not have an active educational authorization for this student. Student records and accommodations are protected by Lumina privacy boundaries.
          </Text>
          <PrimaryButton
            title="RETURN TO STUDENT ROSTER"
            onPress={() => router.replace('/(teacher)/students')}
            size="large"
            style={{ width: '100%', maxWidth: 320, marginTop: 20 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Student Profile" subtitle="Authorized Educational Summary" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Student Top Summary */}
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.avatarWrap}>
              <Text style={{ fontSize: 36 }}>{student.avatar}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{student.name}</Text>
              <Text style={styles.subText}>
                Level: {student.level} • {student.streak}-Day Streak
              </Text>
              <View style={styles.pillRow}>
                <View style={styles.pill}>
                  <Text style={styles.pillText}>{student.totalXP} Total XP</Text>
                </View>
                <View style={[styles.pill, { backgroundColor: Colors.skyLight }]}>
                  <Text style={[styles.pillText, { color: Colors.skyDark }]}>
                    {student.completedLessons} Lessons Finished
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.actionRow}>
            <PrimaryButton
              title="ASSIGN TASK"
              onPress={() => router.push(`/(teacher)/assignments/create?studentId=${student.id}` as any)}
              size="small"
              style={{ flex: 1, marginRight: 8 }}
            />
            <SecondaryButton
              title="Message"
              onPress={() => router.push(`/(teacher)/messaging/${student.id}` as any)}
              size="small"
              style={{ width: 100 }}
            />
          </View>
        </View>

        {/* Sensory Profile & Learning Preferences */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sensory Learning Accommodations</Text>
          {student.accommodations.map((acc, idx) => (
            <View key={idx} style={styles.prefRow}>
              <Ionicons name="checkmark-circle" size={18} color={Colors.primary} style={{ marginRight: 8 }} />
              <Text style={styles.prefText}>{acc}</Text>
            </View>
          ))}
        </View>

        {/* Subject Progress Breakdown */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Curriculum Mastery</Text>

          <View style={styles.progressItem}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressName}>Mathematics</Text>
              <Text style={styles.progressVal}>{student.curriculumProgress.math}%</Text>
            </View>
            <ProgressBar progressPercent={student.curriculumProgress.math} color={Colors.sky} height={8} />
          </View>

          <View style={styles.progressItem}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressName}>English & Literacy</Text>
              <Text style={styles.progressVal}>{student.curriculumProgress.english}%</Text>
            </View>
            <ProgressBar progressPercent={student.curriculumProgress.english} color={Colors.lavender} height={8} />
          </View>

          <View style={styles.progressItem}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressName}>Life Skills & Routine</Text>
              <Text style={styles.progressVal}>{student.curriculumProgress.lifeskills}%</Text>
            </View>
            <ProgressBar progressPercent={student.curriculumProgress.lifeskills} color={Colors.peach} height={8} />
          </View>
        </View>

        {/* Confidential Clinical / Teacher Notes */}
        <View style={[styles.card, { borderColor: Colors.lavender }]}>
          <View style={styles.notesHeader}>
            <Ionicons name="lock-closed" size={16} color={Colors.lavenderDark} style={{ marginRight: 6 }} />
            <Text style={styles.notesTitle}>Confidential Teacher Notes</Text>
          </View>
          <Text style={styles.notesDesc}>{student.privateClinicalNotes}</Text>
        </View>
      </ScrollView>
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
    paddingBottom: 40,
  },
  centerLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  unauthWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  lockCircle: {
    width: 84,
    height: 84,
    borderRadius: Radius.full,
    backgroundColor: Colors.redLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  unauthTitle: {
    ...Typography.heading,
    color: Colors.ink,
    marginBottom: 8,
    textAlign: 'center',
  },
  unauthDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarWrap: {
    width: 64,
    height: 64,
    borderRadius: Radius.full,
    backgroundColor: Colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderWidth: 1.5,
    borderColor: Colors.mint,
  },
  name: {
    ...Typography.title,
    color: Colors.ink,
  },
  subText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  pill: {
    backgroundColor: Colors.lavenderLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  pillText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.lavenderDark,
    fontSize: 10,
  },
  actionRow: {
    flexDirection: 'row',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  cardTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
    marginBottom: 12,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  prefText: {
    ...Typography.body,
    color: Colors.textSecondary,
    flex: 1,
  },
  progressItem: {
    marginBottom: 14,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressName: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.ink,
  },
  progressVal: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  notesTitle: {
    ...Typography.subtitle,
    color: Colors.lavenderDark,
  },
  notesDesc: {
    ...Typography.body,
    color: Colors.ink,
    lineHeight: 22,
    fontStyle: 'italic',
  },
});
