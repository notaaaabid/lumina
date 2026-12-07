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
import { assignmentService } from '../../../services/assignments/assignmentService';
import { SubjectId } from '../../../types';

export default function CreateAssignmentScreen() {
  const [selectedStudent, setSelectedStudent] = useState('Alex Rivera');
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('Friday at 5:00 PM');
  const [loading, setLoading] = useState(false);

  const { showSuccess, showError } = useToast();

  const handleAssign = async () => {
    if (!title.trim()) {
      showError('Please enter an assignment title');
      return;
    }
    setLoading(true);
    await assignmentService.createAssignment({
      teacherId: 'tch_sarah_jenkins',
      teacherName: 'Sarah Jenkins, M.Ed.',
      studentId: 'usr_student_alex_01',
      studentName: selectedStudent,
      subjectId: selectedSubject,
      title,
      description: description || 'Complete the visual steps calmly at your own pace.',
      lessonId: 'lesson_math_2',
      dueDate,
      xpReward: 30,
    });
    setLoading(false);
    showSuccess('Assignment Created! 🚀', `Assigned to ${selectedStudent}.`);
    router.back();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Assign Learning" subtitle="Assign targeted activities to students" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>1. SELECT STUDENT</Text>
          <View style={styles.studentRow}>
            {['Alex Rivera', 'Maya Patel', 'Lucas Wright'].map((st) => (
              <Pressable
                key={st}
                onPress={() => setSelectedStudent(st)}
                style={[
                  styles.choiceChip,
                  selectedStudent === st && styles.choiceChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.choiceText,
                    selectedStudent === st && styles.choiceTextActive,
                  ]}
                >
                  {st}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.sectionLabel}>2. SUBJECT</Text>
          <View style={styles.studentRow}>
            {[
              { id: 'math' as SubjectId, label: 'Math' },
              { id: 'english' as SubjectId, label: 'English' },
              { id: 'lifeskills' as SubjectId, label: 'Life Skills' },
            ].map((sub) => (
              <Pressable
                key={sub.id}
                onPress={() => setSelectedSubject(sub.id)}
                style={[
                  styles.choiceChip,
                  selectedSubject === sub.id && styles.choiceChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.choiceText,
                    selectedSubject === sub.id && styles.choiceTextActive,
                  ]}
                >
                  {sub.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Input
            label="Assignment Title"
            placeholder="e.g. Visual Addition with 5s Blocks"
            value={title}
            onChangeText={setTitle}
            containerStyle={{ marginTop: 12 }}
          />

          <Input
            label="Teacher Guidance & Sensory Notes"
            placeholder="e.g. Use the onscreen block counter. Take your time, zero rush."
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
            style={{ height: 80, textAlignVertical: 'top' }}
          />

          <Input
            label="Due Date & Time"
            placeholder="e.g. Friday at 5:00 PM"
            value={dueDate}
            onChangeText={setDueDate}
          />

          <PrimaryButton
            title="SEND ASSIGNMENT TO STUDENT"
            onPress={handleAssign}
            loading={loading}
            size="large"
            style={{ marginTop: 14 }}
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
  studentRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  choiceChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    backgroundColor: '#F3F4F6',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  choiceChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  choiceText: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '600',
  },
  choiceTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
