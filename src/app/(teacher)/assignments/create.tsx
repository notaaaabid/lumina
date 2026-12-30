import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Input } from '../../../components/common/Input';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { EmptyState } from '../../../components/common/EmptyState';
import { OfflineNoticeBar } from '../../../components/common/OfflineNoticeBar';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { useIsOnline } from '../../../hooks/useIsOnline';
import { assignmentService } from '../../../services/assignments/assignmentService';
import {
  teacherService,
  TeacherStudentListItem,
} from '../../../services/teachers/teacherService';
import { contentService } from '../../../services/learning/contentService';
import { Lesson, SubjectId } from '../../../types';
import { DEFAULT_APP_TIMEZONE, getLocalDateKey } from '../../../utils/dateTime';

const SUBJECTS: { id: SubjectId; label: string }[] = [
  { id: 'math', label: 'Math' },
  { id: 'english', label: 'English' },
  { id: 'general', label: 'General Knowledge' },
  { id: 'lifeskills', label: 'Life Skills' },
];

export default function CreateAssignmentScreen() {
  const { studentId: paramStudentId } = useLocalSearchParams<{ studentId?: string }>();
  const { user } = useAuth();
  const userId = user?.id;
  const isOnline = useIsOnline();
  const { showSuccess, showError } = useToast();
  const [suggestedDueDay] = useState(() =>
    getLocalDateKey(
      new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      DEFAULT_APP_TIMEZONE
    )
  );

  const [students, setStudents] = useState<TeacherStudentListItem[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState(paramStudentId || '');
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadStudentsAndLessons = useCallback(async () => {
    if (!isOnline) {
      setLoadingInit(false);
      return;
    }
    setInitError(null);
    try {
      const [roster, subjectLessons] = await Promise.all([
        teacherService.getMyStudents(),
        contentService.getActiveLessons({ subjectId: selectedSubject }, userId),
      ]);
      setStudents(roster);
      setSelectedStudentId((prev) => {
        if (prev && roster.some((s) => s.id === prev)) return prev;
        if (paramStudentId && roster.some((s) => s.id === paramStudentId)) {
          return paramStudentId;
        }
        return roster[0]?.id || '';
      });
      setLessons(subjectLessons);
      setSelectedLessonId((prev) =>
        prev && subjectLessons.some((l) => l.id === prev)
          ? prev
          : subjectLessons[0]?.id || ''
      );
    } catch (e: any) {
      setInitError(e?.message || 'Could not load your students or lessons.');
    } finally {
      setLoadingInit(false);
    }
  }, [isOnline, paramStudentId, selectedSubject, userId]);

  useFocusEffect(
    useCallback(() => {
      void loadStudentsAndLessons();
    }, [loadStudentsAndLessons])
  );

  useEffect(() => {
    contentService
      .getActiveLessons({ subjectId: selectedSubject }, userId)
      .then((list) => {
        setLessons(list);
        setSelectedLessonId(list[0]?.id || '');
      })
      .catch(() => {});
  }, [selectedSubject, userId]);

  const handleAssign = async () => {
    if (!isOnline) {
      showError('Creating an assignment requires an internet connection.');
      return;
    }
    if (!selectedStudentId) {
      showError('Please select a related student.');
      return;
    }
    if (!selectedLessonId) {
      showError('Please select a curriculum lesson.');
      return;
    }
    if (title.trim().length < 3) {
      showError('Title must be at least 3 characters.');
      return;
    }
    if (instructions.trim().length < 3) {
      showError('Instructions must be at least 3 characters.');
      return;
    }
    const cleanDueDay = dueDay.trim();
    if (cleanDueDay && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDueDay)) {
      showError('Due date must be YYYY-MM-DD (for example 2027-01-05).');
      return;
    }

    setSubmitting(true);
    try {
      const targetStudent = students.find((s) => s.id === selectedStudentId);
      await assignmentService.createAssignment({
        studentId: selectedStudentId,
        lessonId: selectedLessonId,
        title: title.trim(),
        instructions: instructions.trim(),
        ...(cleanDueDay ? { dueDay: cleanDueDay } : {}),
      });
      showSuccess(
        'Assignment Created!',
        `Assigned to ${targetStudent?.name || 'your student'}.`
      );
      router.back();
    } catch (e: any) {
      showError(e?.message || 'Could not create assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Assign Learning"
        subtitle="Create a lesson assignment for a related student"
        showBack
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {!isOnline ? (
          <OfflineNoticeBar
            message="Creating assignments requires an internet connection. Connect to continue."
            style={{ marginBottom: 14 }}
          />
        ) : null}

        {loadingInit ? (
          <EmptyState
            title="Loading students & lessons..."
            message="Preparing your related students and active curriculum."
          />
        ) : initError ? (
          <EmptyState
            title="Could not load assignment form"
            message={initError}
            actionTitle="Try Again"
            onAction={() => {
              setLoadingInit(true);
              void loadStudentsAndLessons();
            }}
          />
        ) : students.length === 0 ? (
          <EmptyState
            title="No related students yet"
            message="You can assign tasks once a student has booked a session with you."
            actionTitle="Back to Dashboard"
            onAction={() => router.back()}
          />
        ) : (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>1. SELECT STUDENT</Text>
            <View style={styles.chipRow}>
              {students.map((st) => {
                const active = selectedStudentId === st.id;
                return (
                  <Pressable
                    key={st.id}
                    onPress={() => setSelectedStudentId(st.id)}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                  >
                    <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                      {st.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>2. SUBJECT</Text>
            <View style={styles.chipRow}>
              {SUBJECTS.map((sub) => {
                const active = selectedSubject === sub.id;
                return (
                  <Pressable
                    key={sub.id}
                    onPress={() => setSelectedSubject(sub.id)}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                  >
                    <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                      {sub.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>3. LESSON ACTIVITY</Text>
            {lessons.length === 0 ? (
              <Text style={styles.helperText}>No lessons available for this subject.</Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingBottom: 10 }}
              >
                {lessons.map((lesson) => {
                  const active = selectedLessonId === lesson.id;
                  return (
                    <Pressable
                      key={lesson.id}
                      onPress={() => {
                        setSelectedLessonId(lesson.id);
                        if (!title.trim()) {
                          setTitle(lesson.title);
                        }
                      }}
                      style={[styles.choiceChip, active && styles.choiceChipActive]}
                    >
                      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                        {lesson.title}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            <Input
              label="Assignment Title"
              placeholder="e.g. Visual Addition with Color Blocks"
              value={title}
              onChangeText={setTitle}
              containerStyle={{ marginTop: 10 }}
            />

            <Input
              label="Instructions for Student"
              placeholder="e.g. Complete every step calmly. Take breaks whenever needed."
              value={instructions}
              onChangeText={setInstructions}
              multiline
              numberOfLines={3}
              style={{ height: 84, textAlignVertical: 'top' }}
            />

            <Input
              label={`Optional Due Date (YYYY-MM-DD, e.g. ${suggestedDueDay})`}
              placeholder={suggestedDueDay}
              value={dueDay}
              onChangeText={setDueDay}
            />

            <PrimaryButton
              title="SEND ASSIGNMENT TO STUDENT"
              onPress={handleAssign}
              loading={submitting}
              disabled={!isOnline || submitting}
              size="large"
              style={{ marginTop: 14 }}
            />
          </View>
        )}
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 20,
    borderWidth: 1,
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
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  choiceChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  choiceChipActive: {
    backgroundColor: Colors.ink,
    borderColor: Colors.ink,
  },
  choiceText: {
    ...Typography.caption,
    color: Colors.ink,
    fontWeight: '600',
  },
  choiceTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  helperText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
});
