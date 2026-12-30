import React, { useState, useEffect, useCallback } from 'react';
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
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Input } from '../../../components/common/Input';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { EmptyState } from '../../../components/common/EmptyState';
import { OfflineNoticeBar } from '../../../components/common/OfflineNoticeBar';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useToast } from '../../../context/ToastContext';
import { useIsOnline } from '../../../hooks/useIsOnline';
import {
  teacherService,
  TeacherListItem,
  BookingDateOption,
  BookingSlotOption,
  isTeacherActive,
} from '../../../services/teachers/teacherService';
import { sessionService } from '../../../services/sessions/sessionService';
import { SubjectId, TeacherSession } from '../../../types';

export default function TeacherProfileDetailScreen() {
  const { id, book } = useLocalSearchParams<{ id: string; book?: string }>();
  const teacherId = id || '';
  const isOnline = useIsOnline();

  const [teacher, setTeacher] = useState<TeacherListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isBookingOpen, setIsBookingOpen] = useState(book === '1');
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [datesAvailable, setDatesAvailable] = useState<BookingDateOption[]>([]);
  const [slotsByDay, setSlotsByDay] = useState<Record<string, BookingSlotOption[]>>({});
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingNotice, setBookingNotice] = useState<string | null>(null);
  const [confirmedSession, setConfirmedSession] = useState<TeacherSession | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);

  const { settings } = useAccessibility();
  const { showSuccess } = useToast();

  const applyAvailabilityData = useCallback(
    (avail: {
      dates: BookingDateOption[];
      slotsByDay: Record<string, BookingSlotOption[]>;
      error?: string;
    }) => {
      setDatesAvailable(avail.dates);
      setSlotsByDay(avail.slotsByDay);
      setSlotsError(avail.error || null);

      const firstDay = avail.dates[0]?.id || '';
      setSelectedDate((prevDay) => {
        const chosenDay =
          prevDay && avail.slotsByDay[prevDay]?.length ? prevDay : firstDay;
        const daySlots = chosenDay ? avail.slotsByDay[chosenDay] || [] : [];
        setSelectedTimeSlot((prevSlot) => {
          const exists = daySlots.some((s) => s.id === prevSlot);
          return exists ? prevSlot : daySlots[0]?.id || '';
        });
        return chosenDay;
      });
    },
    []
  );

  const loadAvailability = useCallback(async () => {
    if (!teacherId) return;
    setSlotsLoading(true);
    setSlotsError(null);
    const avail = await teacherService.getTeacherSlots(teacherId);
    applyAvailabilityData(avail);
    setSlotsLoading(false);
  }, [teacherId, applyAvailabilityData]);

  const loadTeacherAndSlots = useCallback(async () => {
    if (!teacherId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setProfileError(null);
    try {
      const [t, avail] = await Promise.all([
        teacherService.getTeacherById(teacherId),
        teacherService.getTeacherSlots(teacherId),
      ]);
      setTeacher(t || null);
      applyAvailabilityData(avail);
      if (t?.subjects?.length) {
        setSelectedSubject((prev) =>
          t.subjects.includes(prev) ? prev : t.subjects[0]
        );
      }
      if (book === '1' && t && isTeacherActive(t)) {
        setIsBookingOpen(true);
      }
    } catch (e: any) {
      setProfileError(e?.message || 'Could not load teacher details.');
      setTeacher(null);
    } finally {
      setLoading(false);
    }
  }, [teacherId, book, applyAvailabilityData]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadTeacherAndSlots();
    });
    return () => {
      active = false;
    };
  }, [loadTeacherAndSlots, isOnline]);

  useEffect(() => {
    if (isOnline && bookingNotice === 'Booking needs an internet connection. Connect to book your session.') {
      let active = true;
      Promise.resolve().then(() => {
        if (active) setBookingNotice(null);
      });
      return () => {
        active = false;
      };
    }
  }, [isOnline, bookingNotice]);

  const timeSlots = selectedDate ? slotsByDay[selectedDate] || [] : [];

  const handleConfirmBooking = async () => {
    if (!teacher) return;
    if (!isOnline) {
      setBookingNotice('Booking needs an internet connection. Connect to book your session.');
      return;
    }
    const chosenSlot = timeSlots.find((t) => t.id === selectedTimeSlot);
    if (!chosenSlot) {
      setBookingNotice('Please select an open date and time slot first.');
      return;
    }

    setBookingNotice(null);
    setBookingLoading(true);
    const res = await sessionService.bookSession({
      teacherId: teacher.id,
      subjectId: selectedSubject,
      day: chosenSlot.day,
      startTime: chosenSlot.startTime,
      endTime: chosenSlot.endTime,
      notes: bookingNotes.trim() || undefined,
    });
    setBookingLoading(false);

    if (res.slotConflict) {
      setBookingNotice('That time was just taken. Please choose another slot.');
      await loadAvailability();
      return;
    }

    if (res.notFound) {
      setBookingNotice("This teacher isn't available right now");
      return;
    }

    if (!res.success || !res.session) {
      setBookingNotice(
        res.error || 'Booking needs an internet connection. Connect to book your session.'
      );
      return;
    }

    setConfirmedSession(res.session);
    setBookingSuccess(true);
    showSuccess("You're all set! 🎉", 'Your consultation was confirmed.');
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

  if (profileError) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Teacher Profile" showBack />
        <View style={{ padding: 24 }}>
          {!isOnline ? (
            <OfflineNoticeBar
              message="Viewing teacher profiles needs an internet connection. Connect to continue."
              style={{ marginBottom: 14 }}
            />
          ) : null}
          <EmptyState
            title={isOnline ? 'Could not load profile' : 'Offline'}
            message={profileError}
            actionTitle={isOnline ? 'Try Again' : undefined}
            onAction={isOnline ? () => void loadTeacherAndSlots() : undefined}
          />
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
            message="This teacher isn't available right now"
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
            You&apos;re all set! 🎉
          </Text>
          <Text style={styles.successDesc}>
            Your session with {teacher.name} has been booked. You will receive a calm reminder 15 minutes before the start time.
          </Text>

          <View style={styles.bookingSummaryBox}>
            <Text style={styles.summaryLabel}>SUBJECT:</Text>
            <Text style={styles.summaryVal}>
              {(confirmedSession?.subjectId || selectedSubject).toUpperCase()}
            </Text>
            <Text style={styles.summaryLabel}>SPECIALIST:</Text>
            <Text style={styles.summaryVal}>
              {confirmedSession?.teacherName || teacher.name}
            </Text>
            <Text style={styles.summaryLabel}>TIME:</Text>
            <Text style={styles.summaryVal}>
              {confirmedSession?.date ||
                `${datesAvailable.find((d) => d.id === selectedDate)?.label || 'Today'} at ${
                  timeSlots.find((t) => t.id === selectedTimeSlot)?.time || '10:00 AM'
                }`}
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
              disabled={!isOnline}
              size="medium"
              style={{ marginTop: 10 }}
            />
            {!isOnline ? (
              <OfflineNoticeBar
                message="Booking and messaging need an internet connection. Connect to continue."
                style={{ marginTop: 12 }}
              />
            ) : null}
          </View>
        ) : (
          <View style={styles.bookingCard}>
            <Text style={styles.bookingTitle}>Schedule Consultation 📅</Text>
            <Text style={styles.bookingSub}>
              Select your preferred subject, day, and 24-hour IST slot.
            </Text>

            {/* Step 1: Subject */}
            <Text style={styles.stepLabel}>1. SELECT SUBJECT</Text>
            <View style={styles.gridRow}>
              {(teacher.subjects.length > 0 ? teacher.subjects : (['math'] as SubjectId[])).map((sub) => (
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
            {slotsLoading ? (
              <Text style={styles.availText}>Loading available days...</Text>
            ) : slotsError ? (
              <OfflineNoticeBar message={slotsError} style={{ marginBottom: 10 }} />
            ) : datesAvailable.length === 0 ? (
              <Text style={styles.availText}>
                No open booking slots are available in the next 7 days.
              </Text>
            ) : (
              <View style={styles.gridRow}>
                {datesAvailable.map((d) => (
                  <Pressable
                    key={d.id}
                    onPress={() => {
                      setSelectedDate(d.id);
                      const firstSlot = (slotsByDay[d.id] || [])[0];
                      setSelectedTimeSlot(firstSlot?.id || '');
                      if (bookingNotice === 'That time was just taken. Please choose another slot.') {
                        setBookingNotice(null);
                      }
                    }}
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
            )}

            {/* Step 3: Time Slot */}
            <Text style={styles.stepLabel}>3. SELECT TIME SLOT (IST)</Text>
            {datesAvailable.length > 0 && timeSlots.length === 0 ? (
              <Text style={styles.availText}>No open times for this day.</Text>
            ) : (
              <View style={{ gap: 8 }}>
                {timeSlots.map((slot) => {
                  const isSelected = selectedTimeSlot === slot.id;
                  return (
                    <Pressable
                      key={slot.id}
                      onPress={
                        slot.available
                          ? () => {
                              setSelectedTimeSlot(slot.id);
                              if (
                                bookingNotice === 'That time was just taken. Please choose another slot.'
                              ) {
                                setBookingNotice(null);
                              }
                            }
                          : undefined
                      }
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
            )}

            <Input
              label="Optional Note for Educator"
              placeholder="Any learning preferences or topic requests..."
              value={bookingNotes}
              onChangeText={setBookingNotes}
              containerStyle={{ marginTop: 14, marginBottom: 4 }}
            />

            {!isOnline ? (
              <OfflineNoticeBar
                message="Booking needs an internet connection. Connect to book your session."
                style={{ marginTop: 14 }}
              />
            ) : bookingNotice ? (
              <OfflineNoticeBar message={bookingNotice} style={{ marginTop: 14 }} />
            ) : null}

            <View style={{ marginTop: 16 }}>
              <PrimaryButton
                title="CONFIRM BOOKING"
                onPress={handleConfirmBooking}
                loading={bookingLoading}
                disabled={!isOnline || bookingLoading || !selectedTimeSlot}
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
