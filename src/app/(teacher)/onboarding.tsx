import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { Input } from '../../components/common/Input';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { useAuth } from '../../context/AuthContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useToast } from '../../context/ToastContext';
import { SubjectId, TeacherAvailability } from '../../types';

export default function TeacherOnboardingScreen() {
  const { user, completeTeacherOnboarding } = useAuth();
  const { settings } = useAccessibility();
  const { showSuccess, showError } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);

  // Step 1: Profile & Bio
  const [title, setTitle] = useState('Special Education & Neurodiversity Specialist');
  const [bio, setBio] = useState(
    'Passionate educator supporting autistic and neurodivergent learners through visual scaffolds, calm routines, and zero-pressure pacing.'
  );
  const [specialization, setSpecialization] = useState('ASD Structured Learning & Visual Math');
  const [experienceYears, setExperienceYears] = useState('5');

  // Step 2: Subjects & Teaching Style
  const [selectedSubjects, setSelectedSubjects] = useState<SubjectId[]>(['math', 'english']);
  const [teachingStyle, setTeachingStyle] = useState('Gentle, visual, patient, step-by-step with zero pressure');
  const [hourlyRate, setHourlyRate] = useState('45');

  // Step 3: Availability & Sensory Preferences
  const [selectedDays, setSelectedDays] = useState<string[]>(['Monday', 'Wednesday', 'Friday']);
  const [sessionDuration, setSessionDuration] = useState<30 | 45>(45);
  const [bufferMinutes, setBufferMinutes] = useState(15);
  const [maxStudents, setMaxStudents] = useState('4');

  const toggleSubject = (s: SubjectId) => {
    if (selectedSubjects.includes(s)) {
      if (selectedSubjects.length > 1) {
        setSelectedSubjects(selectedSubjects.filter((x) => x !== s));
      }
    } else {
      setSelectedSubjects([...selectedSubjects, s]);
    }
  };

  const toggleDay = (day: string) => {
    if (selectedDays.includes(day)) {
      if (selectedDays.length > 1) {
        setSelectedDays(selectedDays.filter((d) => d !== day));
      }
    } else {
      setSelectedDays([...selectedDays, day]);
    }
  };

  const handleFinishOnboarding = async () => {
    setLoading(true);
    try {
      const dayMap: Record<string, 0 | 1 | 2 | 3 | 4 | 5 | 6> = {
        Sunday: 0,
        Monday: 1,
        Tuesday: 2,
        Wednesday: 3,
        Thursday: 4,
        Friday: 5,
        Saturday: 6,
      };

      const availability: TeacherAvailability[] = selectedDays.map((d) => ({
        dayOfWeek: dayMap[d] ?? 1,
        dayName: d,
        slots: [
          { id: `${d.toLowerCase()}_1`, startTime: '10:00 AM', endTime: '10:45 AM', isBooked: false },
          { id: `${d.toLowerCase()}_2`, startTime: '02:00 PM', endTime: '02:45 PM', isBooked: false },
          { id: `${d.toLowerCase()}_3`, startTime: '04:00 PM', endTime: '04:45 PM', isBooked: false },
        ],
      }));

      await completeTeacherOnboarding({
        title: title.trim(),
        bio: bio.trim(),
        specialization: specialization.trim(),
        experienceYears: parseInt(experienceYears, 10) || 5,
        teachingStyle: teachingStyle.trim(),
        subjects: selectedSubjects,
        hourlyRate: parseInt(hourlyRate, 10) || 45,
        availability,
        sessionPreferences: {
          videoEnabled: true,
          preferredDurationMinutes: sessionDuration,
          bufferMinutes,
          maxStudentsPerDay: parseInt(maxStudents, 10) || 4,
        },
      });

      setLoading(false);
      showSuccess('Teacher Profile Ready! 👩‍🏫', 'Welcome to your Lumina Teacher Experience.');
      router.replace('/(teacher)/dashboard');
    } catch {
      setLoading(false);
      showError('Could not finalize onboarding. Please check your inputs.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Teacher Onboarding"
        subtitle={`Step ${step} of 3: ${
          step === 1 ? 'Profile & Bio' : step === 2 ? 'Subjects & Style' : 'Schedule & Preferences'
        }`}
      />

      {/* Stepper Header */}
      <View style={styles.stepperWrap}>
        {[1, 2, 3].map((s) => (
          <View key={s} style={styles.stepItem}>
            <View
              style={[
                styles.stepCircle,
                step === s && styles.stepCircleActive,
                step > s && styles.stepCircleDone,
              ]}
            >
              {step > s ? (
                <Ionicons name="checkmark" size={14} color="#FFFFFF" />
              ) : (
                <Text style={[styles.stepNum, (step === s || step > s) && { color: '#FFFFFF' }]}>
                  {s}
                </Text>
              )}
            </View>
            <Text
              style={[
                styles.stepLabel,
                step === s && { color: Colors.primaryDark, fontWeight: '800' },
              ]}
            >
              {s === 1 ? 'Profile' : s === 2 ? 'Teaching' : 'Schedule'}
            </Text>
          </View>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ================= STEP 1: PROFILE & BIO ================= */}
        {step === 1 && (
          <View style={styles.card}>
            <View style={styles.welcomeBanner}>
              <Text style={{ fontSize: 32, marginRight: 12 }}>🎓</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.welcomeTitle}>Welcome, {user?.name}!</Text>
                <Text style={styles.welcomeSub}>
                  Set up your verified educator profile so neurodivergent learners and their families can learn about your guidance.
                </Text>
              </View>
            </View>

            <Input
              label="Professional Title"
              placeholder="e.g. Special Education & ASD Specialist"
              value={title}
              onChangeText={setTitle}
            />

            <Input
              label="Bio & Educator Philosophy"
              placeholder="Share your approach to sensory-safe, patient learning..."
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={3}
            />

            <Input
              label="Specialization / Focus Areas"
              placeholder="e.g. Visual Math, ASD Routine Sequencing, Executive Functioning"
              value={specialization}
              onChangeText={setSpecialization}
            />

            <Input
              label="Years of Experience"
              placeholder="e.g. 5"
              keyboardType="number-pad"
              value={experienceYears}
              onChangeText={setExperienceYears}
            />

            <PrimaryButton
              title="NEXT: SUBJECTS & STYLE"
              onPress={() => {
                if (!title.trim() || !bio.trim()) {
                  showError('Please complete your title and bio.');
                  return;
                }
                setStep(2);
              }}
              size="large"
              style={{ marginTop: 20 }}
            />
          </View>
        )}

        {/* ================= STEP 2: SUBJECTS & STYLE ================= */}
        {step === 2 && (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>SUBJECTS OFFERED</Text>
            <View style={styles.subjectsRow}>
              {[
                { id: 'math' as SubjectId, label: '🔢 Mathematics' },
                { id: 'english' as SubjectId, label: '📖 English & Literacy' },
                { id: 'general' as SubjectId, label: '🌍 General Knowledge' },
                { id: 'lifeskills' as SubjectId, label: '❤️ Life Skills & Routines' },
              ].map((sub) => {
                const isSelected = selectedSubjects.includes(sub.id);
                return (
                  <Pressable
                    key={sub.id}
                    onPress={() => toggleSubject(sub.id)}
                    style={[styles.subPill, isSelected && styles.subPillActive]}
                  >
                    <Ionicons
                      name={isSelected ? 'checkmark' : 'add'}
                      size={16}
                      color={isSelected ? '#FFFFFF' : Colors.textPrimary}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.subPillText, isSelected && { color: '#FFFFFF', fontWeight: '800' }]}>
                      {sub.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Input
              label="Teaching Style & Sensory Approach"
              placeholder="e.g. Step-by-step, visual aids, gentle vocal tone, no timers"
              value={teachingStyle}
              onChangeText={setTeachingStyle}
              containerStyle={{ marginTop: 14 }}
            />

            <Input
              label="Hourly Consultation Rate ($ USD)"
              placeholder="e.g. 45"
              keyboardType="number-pad"
              value={hourlyRate}
              onChangeText={setHourlyRate}
            />

            <PrimaryButton
              title="NEXT: SCHEDULE & SENSORY SETTINGS"
              onPress={() => setStep(3)}
              size="large"
              style={{ marginTop: 20 }}
            />

            <SecondaryButton
              title="Back to Profile"
              onPress={() => setStep(1)}
              size="large"
              style={{ marginTop: 10 }}
            />
          </View>
        )}

        {/* ================= STEP 3: SCHEDULE & PREFERENCES ================= */}
        {step === 3 && (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>ACTIVE TEACHING DAYS</Text>
            <View style={styles.daysRow}>
              {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => {
                const isSelected = selectedDays.includes(d);
                return (
                  <Pressable
                    key={d}
                    onPress={() => toggleDay(d)}
                    style={[styles.dayChip, isSelected && styles.dayChipActive]}
                  >
                    <Text
                      style={[
                        styles.dayChipText,
                        isSelected && { color: '#FFFFFF', fontWeight: '800' },
                      ]}
                    >
                      {d.slice(0, 3)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.sectionLabel, { marginTop: 16 }]}>SESSION DURATION</Text>
            <View style={styles.durationRow}>
              <Pressable
                onPress={() => setSessionDuration(30)}
                style={[styles.durationCard, sessionDuration === 30 && styles.durationCardActive]}
              >
                <Text style={[styles.durationTitle, sessionDuration === 30 && { color: Colors.primaryDark }]}>
                  30 Minutes
                </Text>
                <Text style={styles.durationSub}>Optimal for younger or sensory-sensitive learners</Text>
              </Pressable>

              <Pressable
                onPress={() => setSessionDuration(45)}
                style={[styles.durationCard, sessionDuration === 45 && styles.durationCardActive]}
              >
                <Text style={[styles.durationTitle, sessionDuration === 45 && { color: Colors.primaryDark }]}>
                  45 Minutes
                </Text>
                <Text style={styles.durationSub}>Standard focused consultation with step-by-step breaks</Text>
              </Pressable>
            </View>

            <View style={styles.sensoryBox}>
              <Ionicons name="sparkles" size={20} color={Colors.tealDark} style={{ marginRight: 10 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.sensoryTitle}>Sensory Buffer Protection</Text>
                <Text style={styles.sensoryDesc}>
                  Lumina automatically adds a {bufferMinutes}-minute rest buffer between your sessions to prevent teacher burnout and maintain calm sessions.
                </Text>
              </View>
            </View>

            <Input
              label="Maximum Students per Day"
              placeholder="e.g. 4"
              keyboardType="number-pad"
              value={maxStudents}
              onChangeText={setMaxStudents}
            />

            <PrimaryButton
              title="FINISH ONBOARDING & ENTER DASHBOARD"
              onPress={handleFinishOnboarding}
              loading={loading}
              size="large"
              style={{ marginTop: 24 }}
            />

            <SecondaryButton
              title="Back to Teaching Style"
              onPress={() => setStep(2)}
              size="large"
              style={{ marginTop: 10 }}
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
    backgroundColor: '#F7F7F7',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  stepperWrap: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  stepItem: {
    alignItems: 'center',
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepCircleActive: {
    backgroundColor: Colors.primary,
  },
  stepCircleDone: {
    backgroundColor: Colors.primaryDark,
  },
  stepNum: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textSecondary,
    fontSize: 12,
  },
  stepLabel: {
    ...Typography.small,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  welcomeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9ED',
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: '#C8E6C9',
    marginBottom: 16,
  },
  welcomeTitle: {
    ...Typography.subtitle,
    color: Colors.primaryDark,
  },
  welcomeSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginTop: 2,
  },
  sectionLabel: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 10,
    marginTop: 6,
  },
  subjectsRow: {
    gap: 8,
  },
  subPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  subPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  subPillText: {
    ...Typography.body,
    color: Colors.textPrimary,
  },
  daysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dayChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: '#F3F4F6',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  dayChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  dayChipText: {
    ...Typography.small,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  durationRow: {
    flexDirection: 'row',
    gap: 12,
  },
  durationCard: {
    flex: 1,
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: '#F9FAFB',
  },
  durationCardActive: {
    borderColor: Colors.primary,
    backgroundColor: '#F0F9ED',
  },
  durationTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  durationSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  sensoryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.tealLight,
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: '#BFEFEB',
    marginVertical: 16,
  },
  sensoryTitle: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.tealDark,
  },
  sensoryDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginTop: 2,
  },
});
