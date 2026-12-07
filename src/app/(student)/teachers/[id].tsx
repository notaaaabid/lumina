import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useToast } from '../../../context/ToastContext';
import {
  teacherService,
  TeacherListItem,
  MOCK_TEACHERS,
} from '../../../services/teachers/teacherService';
import { SubjectId } from '../../../types';

const DATES_AVAILABLE = [
  { id: 'd1', label: 'Today', subText: 'Jan 27' },
  { id: 'd2', label: 'Tomorrow', subText: 'Jan 28' },
  { id: 'd3', label: 'Thursday', subText: 'Jan 30' },
];

const TIME_SLOTS = [
  { id: 't1', time: '10:00 AM - 10:45 AM', available: true },
  { id: 't2', time: '02:00 PM - 02:45 PM', available: false },
  { id: 't3', time: '04:00 PM - 04:45 PM', available: true },
];

export default function TeacherProfileDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const teacherId = id || 'tch_sarah_jenkins';

  const [teacher, setTeacher] = useState<TeacherListItem>(MOCK_TEACHERS[0]);
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [selectedDate, setSelectedDate] = useState('d1');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('t1');
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);

  const { settings } = useAccessibility();
  const { showSuccess } = useToast();

  useEffect(() => {
    teacherService.getTeacherById(teacherId).then((t) => {
      if (t) setTeacher(t);
    });
  }, [teacherId]);

  const handleConfirmBooking = async () => {
    setBookingLoading(true);
    await teacherService.bookSession({
      teacherId: teacher.id,
      subjectId: selectedSubject,
      dateText: DATES_AVAILABLE.find((d) => d.id === selectedDate)?.label || 'Today',
      timeSlotText: TIME_SLOTS.find((t) => t.id === selectedTimeSlot)?.time || '10:00 AM',
    });
    setBookingLoading(false);
    setBookingSuccess(true);
    showSuccess("You're all set! 🎉", 'Your video consultation was confirmed.');
  };

  // Success view
  if (bookingSuccess) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.successWrap}>
          <View style={styles.successCircle}>
            <Ionicons name="checkmark-circle" size={64} color={Colors.primary} />
          </View>
          <Text
            style={[
              styles.successTitle,
              { fontSize: Typography.display.fontSize * settings.textScaleMultiplier },
            ]}
          >
            You're all set! 🎉
          </Text>
          <Text style={styles.successDesc}>
            Your session with {teacher.name} has been booked. You will receive a calm reminder 15 minutes before the start time.
          </Text>

          <View style={styles.bookingSummaryBox}>
            <Text style={styles.summaryLabel}>SUBJECT:</Text>
            <Text style={styles.summaryVal}>{selectedSubject.toUpperCase()}</Text>
            <Text style={styles.summaryLabel}>SPECIALIST:</Text>
            <Text style={styles.summaryVal}>{teacher.name}</Text>
            <Text style={styles.summaryLabel}>TIME:</Text>
            <Text style={styles.summaryVal}>
              {DATES_AVAILABLE.find((d) => d.id === selectedDate)?.label} at{' '}
              {TIME_SLOTS.find((t) => t.id === selectedTimeSlot)?.time}
            </Text>
          </View>

          <PrimaryButton
            title="VIEW MY SESSIONS"
            onPress={() => router.replace('/(student)/teachers')}
            size="large"
            style={{ width: '100%', maxWidth: 360, marginTop: 20 }}
          />

          <SecondaryButton
            title="Back to Home"
            onPress={() => router.replace('/(student)/home')}
            size="medium"
            style={{ width: '100%', maxWidth: 360, marginTop: 10 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Teacher Profile" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.avatarWrap}>
              <Text style={styles.avatarEmoji}>{teacher.avatar}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.name,
                  { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
                ]}
              >
                {teacher.name}
              </Text>
              <Text style={styles.title}>{teacher.title}</Text>
              <View style={styles.ratingBadge}>
                <Ionicons name="star" size={14} color="#E5B200" />
                <Text style={styles.ratingText}>
                  {teacher.rating} ({teacher.totalReviews} reviews)
                </Text>
              </View>
            </View>
          </View>

          <Text style={styles.sectionHeader}>About Educator</Text>
          <Text style={styles.aboutText}>{teacher.about}</Text>

          <Text style={styles.sectionHeader}>Teaching Approach</Text>
          <View style={styles.stylePill}>
            <Ionicons name="sparkles" size={14} color={Colors.tealDark} style={{ marginRight: 6 }} />
            <Text style={styles.styleText}>{teacher.teachingStyle}</Text>
          </View>

          <Text style={styles.sectionHeader}>Subjects Supported</Text>
          <View style={styles.subjectsRow}>
            {teacher.subjects.map((sub) => (
              <View key={sub} style={styles.subChip}>
                <Text style={styles.subChipText}>✓ {sub.toUpperCase()}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.sectionHeader}>Typical Availability</Text>
          <Text style={styles.availText}>Days: {teacher.availableDays.join(', ')}</Text>
        </View>

        {/* Booking Form (or Open Booking button) */}
        {!isBookingOpen ? (
          <View style={styles.actionCard}>
            <PrimaryButton
              title="BOOK 1-ON-1 SESSION"
              onPress={() => setIsBookingOpen(true)}
              size="large"
            />
            <SecondaryButton
              title="Message Teacher"
              onPress={() => router.push(`/(student)/messaging/${teacher.id}` as any)}
              size="medium"
              style={{ marginTop: 10 }}
            />
          </View>
        ) : (
          <View style={styles.bookingCard}>
            <Text style={styles.bookingTitle}>Schedule Consultation 📅</Text>
            <Text style={styles.bookingSub}>Select your preferred day and calm time slot.</Text>

            {/* Step 1: Subject */}
            <Text style={styles.stepLabel}>1. SELECT SUBJECT</Text>
            <View style={styles.gridRow}>
              {teacher.subjects.map((sub) => (
                <Pressable
                  key={sub}
                  onPress={() => setSelectedSubject(sub)}
                  style={[
                    styles.selectBox,
                    selectedSubject === sub && styles.selectBoxActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.selectBoxText,
                      selectedSubject === sub && styles.selectBoxTextActive,
                    ]}
                  >
                    {sub.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Step 2: Date */}
            <Text style={styles.stepLabel}>2. SELECT DATE</Text>
            <View style={styles.gridRow}>
              {DATES_AVAILABLE.map((d) => (
                <Pressable
                  key={d.id}
                  onPress={() => setSelectedDate(d.id)}
                  style={[
                    styles.selectBox,
                    selectedDate === d.id && styles.selectBoxActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.selectBoxText,
                      selectedDate === d.id && styles.selectBoxTextActive,
                    ]}
                  >
                    {d.label}
                  </Text>
                  <Text style={styles.selectBoxSub}>{d.subText}</Text>
                </Pressable>
              ))}
            </View>

            {/* Step 3: Time Slot */}
            <Text style={styles.stepLabel}>3. SELECT TIME SLOT</Text>
            <View style={{ gap: 8 }}>
              {TIME_SLOTS.map((slot) => {
                const isSelected = selectedTimeSlot === slot.id;
                return (
                  <Pressable
                    key={slot.id}
                    onPress={slot.available ? () => setSelectedTimeSlot(slot.id) : undefined}
                    style={[
                      styles.timeSlotRow,
                      isSelected && styles.timeSlotRowActive,
                      !slot.available && styles.timeSlotUnavailable,
                    ]}
                  >
                    <Text
                      style={[
                        styles.timeSlotText,
                        isSelected && { color: Colors.primaryDark, fontWeight: '800' },
                        !slot.available && { color: Colors.textMuted },
                      ]}
                    >
                      {slot.time}
                    </Text>
                    <Text style={styles.slotStatus}>
                      {slot.available ? 'Available' : 'Booked'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ marginTop: 16 }}>
              <PrimaryButton
                title="CONFIRM BOOKING"
                onPress={handleConfirmBooking}
                loading={bookingLoading}
                size="large"
              />
              <SecondaryButton
                title="Cancel Booking"
                onPress={() => setIsBookingOpen(false)}
                size="small"
                style={{ marginTop: 8 }}
              />
            </View>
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1.5,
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
    width: 70,
    height: 70,
    borderRadius: Radius.xl,
    backgroundColor: '#EAF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderWidth: 1.5,
    borderColor: '#CCE7FF',
  },
  avatarEmoji: {
    fontSize: 38,
  },
  name: {
    ...Typography.title,
    color: Colors.textPrimary,
  },
  title: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF9E5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  ratingText: {
    ...Typography.small,
    fontWeight: '800',
    color: '#8A6200',
    marginLeft: 4,
  },
  sectionHeader: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    marginTop: 14,
    marginBottom: 6,
  },
  aboutText: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  stylePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.tealLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
  },
  styleText: {
    ...Typography.caption,
    color: Colors.tealDark,
    fontWeight: '700',
  },
  subjectsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subChip: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  subChipText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  availText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  actionCard: {
    width: '100%',
  },
  bookingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  bookingTitle: {
    ...Typography.heading,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  bookingSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: 16,
  },
  stepLabel: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 8,
    marginTop: 12,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  selectBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    paddingVertical: 12,
    alignItems: 'center',
  },
  selectBoxActive: {
    borderColor: Colors.primary,
    backgroundColor: '#F0F9ED',
  },
  selectBoxText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  selectBoxTextActive: {
    color: Colors.primaryDark,
    fontWeight: '800',
  },
  selectBoxSub: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontSize: 10,
    marginTop: 2,
  },
  timeSlotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  timeSlotRowActive: {
    borderColor: Colors.primary,
    backgroundColor: '#F0F9ED',
  },
  timeSlotUnavailable: {
    backgroundColor: '#FAFAFA',
    borderColor: '#EEEEEE',
  },
  timeSlotText: {
    ...Typography.body,
    color: Colors.textPrimary,
  },
  slotStatus: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  successWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  successCircle: {
    width: 100,
    height: 100,
    borderRadius: Radius.full,
    backgroundColor: '#E5F9D3',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  successTitle: {
    ...Typography.display,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  successDesc: {
    ...Typography.bodyLarge,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 320,
    marginBottom: 20,
  },
  bookingSummaryBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: 1.5,
    borderColor: Colors.border,
    width: '100%',
    maxWidth: 360,
  },
  summaryLabel: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 9,
    marginTop: 6,
  },
  summaryVal: {
    ...Typography.body,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
});
