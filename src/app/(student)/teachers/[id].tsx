import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { EmptyState } from '../../../components/common/EmptyState';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useToast } from '../../../context/ToastContext';
import {
  teacherService,
  TeacherListItem,
  isTeacherActive,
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
  const { id, book } = useLocalSearchParams<{ id: string; book?: string }>();
  const teacherId = id || '';

  const [teacher, setTeacher] = useState<TeacherListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [isBookingOpen, setIsBookingOpen] = useState(book === '1');
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [selectedDate, setSelectedDate] = useState('d1');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('t1');
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);

  const { settings } = useAccessibility();
  const { showSuccess, showError } = useToast();

  useEffect(() => {
    if (!teacherId) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    teacherService
      .getTeacherById(teacherId)
      .then((t) => {
        if (!active) return;
        setTeacher(t || null);
        if (t?.subjects?.length) {
          setSelectedSubject(t.subjects[0]);
        }
        if (book === '1' && t && isTeacherActive(t)) {
          setIsBookingOpen(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [teacherId, book]);

  const handleConfirmBooking = async () => {
    if (!teacher) return;
    setBookingLoading(true);
    const res = await teacherService.bookSession({
      teacherId: teacher.id,
      subjectId: selectedSubject,
      dateText: DATES_AVAILABLE.find((d) => d.id === selectedDate)?.label || 'Today',
      timeSlotText: TIME_SLOTS.find((t) => t.id === selectedTimeSlot)?.time || '10:00 AM',
    });
    setBookingLoading(false);
    if (!res.success) {
      showError('Booking unavailable', res.error || 'Could not complete booking right now.');
      return;
    }
    setBookingSuccess(true);
    showSuccess("You're all set! 🎉", 'Your video consultation was confirmed.');
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Teacher Profile" showBack />
        <View style={{ padding: 24, alignItems: 'center' }}>
          <Text style={styles.aboutText}>Loading teacher profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!teacher || !isTeacherActive(teacher)) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Teacher Profile" showBack />
        <View style={{ padding: 24 }}>
          <EmptyState
            title="Teacher unavailable"
            message="This teacher profile is currently inactive or unavailable."
            actionTitle="Browse Active Teachers"
            onAction={() => router.replace('/(student)/teachers')}
          />
        </View>
      </SafeAreaView>
    );
  }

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
            onPress={() => router.replace('/(student)/teachers?tab=sessions' as any)}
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
              {teacher.avatar.startsWith('http://') ||
              teacher.avatar.startsWith('https://') ||
              teacher.avatar.startsWith('data:') ||
              teacher.avatar.startsWith('/') ? (
                <Image
                  source={{ uri: teacher.avatar }}
                  style={{ width: '100%', height: '100%', borderRadius: Radius.xl }}
                />
              ) : (
                <Text style={styles.avatarEmoji}>{teacher.avatar}</Text>
              )}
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
              {teacher.title ? <Text style={styles.title}>{teacher.title}</Text> : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                {typeof teacher.rating === 'number' && teacher.rating > 0 ? (
                  <View style={[styles.ratingBadge, { marginTop: 0 }]}>
                    <Ionicons name="star" size={14} color="#E5B200" />
                    <Text style={styles.ratingText}>
                      {teacher.rating}
                      {teacher.totalReviews ? ` (${teacher.totalReviews} reviews)` : ''}
                    </Text>
                  </View>
                ) : null}
                {typeof teacher.experienceYears === 'number' ? (
                  <View style={[styles.ratingBadge, { marginTop: 0, backgroundColor: Colors.skyLight }]}>
                    <Text style={[styles.ratingText, { color: Colors.skyDark, marginLeft: 0 }]}>
                      {teacher.experienceYears} yrs experience
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          {teacher.about ? (
            <>
              <Text style={styles.sectionHeader}>About Educator</Text>
              <Text style={styles.aboutText}>{teacher.about}</Text>
            </>
          ) : null}

          {teacher.teachingStyle ? (
            <>
              <Text style={styles.sectionHeader}>Teaching Approach</Text>
              <View style={styles.stylePill}>
                <Ionicons name="sparkles" size={14} color={Colors.tealDark} style={{ marginRight: 6 }} />
                <Text style={styles.styleText}>{teacher.teachingStyle}</Text>
              </View>
            </>
          ) : null}

          {teacher.subjects.length > 0 ? (
            <>
              <Text style={styles.sectionHeader}>Subjects Supported</Text>
              <View style={styles.subjectsRow}>
                {teacher.subjects.map((sub) => (
                  <View key={sub} style={styles.subChip}>
                    <Text style={styles.subChipText}>✓ {sub.toUpperCase()}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {teacher.availableDays.length > 0 || teacher.nextSlotText ? (
            <>
              <Text style={styles.sectionHeader}>Typical Availability</Text>
              <Text style={styles.availText}>
                {teacher.nextSlotText || `Days: ${teacher.availableDays.join(', ')}`}
              </Text>
            </>
          ) : null}
        </View>

        {/* Booking Form (or Open Booking button) */}
        {!isBookingOpen ? (
          <View style={styles.actionCard}>
            <PrimaryButton
              title="Book"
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
    backgroundColor: Colors.lavenderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarEmoji: {
    fontSize: 36,
  },
  name: {
    ...Typography.title,
    color: Colors.ink,
  },
  title: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.butterLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  ratingText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.butterDark,
    marginLeft: 4,
  },
  sectionHeader: {
    ...Typography.subtitle,
    color: Colors.ink,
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
    backgroundColor: Colors.lavenderSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
  },
  styleText: {
    ...Typography.caption,
    color: Colors.lavenderDark,
    fontWeight: '700',
  },
  subjectsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subChip: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  subChipText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.ink,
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
    borderRadius: Radius.xxl,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  bookingTitle: {
    ...Typography.heading,
    color: Colors.ink,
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
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.xl,
    paddingVertical: 12,
    alignItems: 'center',
  },
  selectBoxActive: {
    borderColor: Colors.ink,
    borderWidth: 2,
    backgroundColor: Colors.lavenderSoft,
  },
  selectBoxText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.ink,
  },
  selectBoxTextActive: {
    color: Colors.ink,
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
    borderRadius: Radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  timeSlotRowActive: {
    borderColor: Colors.ink,
    borderWidth: 2,
    backgroundColor: Colors.lavenderSoft,
  },
  timeSlotUnavailable: {
    backgroundColor: Colors.surfaceMuted,
    borderColor: Colors.border,
  },
  timeSlotText: {
    ...Typography.body,
    color: Colors.ink,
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
    width: 96,
    height: 96,
    borderRadius: Radius.full,
    backgroundColor: Colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 2,
    borderColor: Colors.ink,
  },
  successTitle: {
    ...Typography.display,
    color: Colors.ink,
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
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    width: '100%',
    maxWidth: 360,
    ...Shadows.card,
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
    color: Colors.ink,
  },
});
