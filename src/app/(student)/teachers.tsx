import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { Input } from '../../components/common/Input';
import { FilterChips } from '../../components/navigation/FilterChips';
import { TeacherCard } from '../../components/teacher/TeacherCard';
import { SessionCard } from '../../components/teacher/SessionCard';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { EmptyState } from '../../components/common/EmptyState';
import { OfflineNoticeBar } from '../../components/common/OfflineNoticeBar';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { useToast } from '../../context/ToastContext';
import { useIsOnline } from '../../hooks/useIsOnline';
import {
  teacherService,
  TeacherListItem,
  BookingSlotOption,
} from '../../services/teachers/teacherService';
import {
  sessionService,
  isSessionUpcomingConfirmed,
  isSessionCompleted,
  isSessionCancelled,
} from '../../services/sessions/sessionService';
import { TeacherSession, SubjectId } from '../../types';
import { formatCalendarDayLabel } from '../../utils/dateTime';

type SessionSubTab = 'UPCOMING' | 'COMPLETED' | 'CANCELLED';

export default function StudentTeachersScreen() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<'FIND' | 'SESSIONS'>(
    tab === 'sessions' ? 'SESSIONS' : 'FIND'
  );
  const [sessionSubTab, setSessionSubTab] = useState<SessionSubTab>('UPCOMING');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [teachers, setTeachers] = useState<TeacherListItem[]>([]);
  const [teachersLoading, setTeachersLoading] = useState(true);
  const [teachersError, setTeachersError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<TeacherSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Cancellation & Reschedule modal state
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [sessionToCancel, setSessionToCancel] = useState<TeacherSession | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<TeacherSession | null>(null);
  const [rescheduleSlots, setRescheduleSlots] = useState<BookingSlotOption[]>([]);
  const [rescheduleSlotsLoading, setRescheduleSlotsLoading] = useState(false);
  const [rescheduleSlotsError, setRescheduleSlotsError] = useState<string | null>(null);
  const [selectedRescheduleSlot, setSelectedRescheduleSlot] = useState<BookingSlotOption | null>(null);
  const [rescheduling, setRescheduling] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const isOnline = useIsOnline();
  const { showSuccess, showInfo } = useToast();

  useEffect(() => {
    if (tab !== 'sessions' && tab !== 'find') return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (tab === 'sessions') setActiveTab('SESSIONS');
      else if (tab === 'find') setActiveTab('FIND');
    });
    return () => {
      active = false;
    };
  }, [tab]);

  const filterOptions = [
    { id: 'all', label: 'All Specialists' },
    { id: 'math', label: '🔢 Math' },
    { id: 'english', label: '📖 English' },
    { id: 'general', label: '🌍 General Knowledge' },
    { id: 'lifeskills', label: '❤️ Life Skills' },
  ];

  const loadData = useCallback(async () => {
    let subFilter: SubjectId | undefined = undefined;
    if (selectedFilter === 'math') subFilter = 'math';
    if (selectedFilter === 'english') subFilter = 'english';
    if (selectedFilter === 'general') subFilter = 'general';
    if (selectedFilter === 'lifeskills') subFilter = 'lifeskills';

    setTeachersError(null);
    setSessionsError(null);

    const [teacherRes, upcomingRes, pastRes] = await Promise.all([
      teacherService.fetchTeachers({
        search: searchQuery,
        subject: subFilter,
      }),
      sessionService.fetchSessions('upcoming'),
      sessionService.fetchSessions('past'),
    ]);

    setTeachers(teacherRes.items);
    if (teacherRes.error && !teacherRes.offline) {
      setTeachersError(teacherRes.error);
    }
    setTeachersLoading(false);

    const mergedById = new Map<string, TeacherSession>();
    for (const s of [...upcomingRes.items, ...pastRes.items]) {
      mergedById.set(s.id, s);
    }
    setSessions(Array.from(mergedById.values()));
    if ((upcomingRes.error && !upcomingRes.fromCache) || (pastRes.error && !pastRes.fromCache)) {
      setSessionsError(upcomingRes.error || pastRes.error || 'Could not load sessions.');
    }
    setSessionsLoading(false);
  }, [searchQuery, selectedFilter]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData, isOnline]);

  useEffect(() => {
    if (!isOnline) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setSessionNotice(null);
    });
    return () => {
      active = false;
    };
  }, [isOnline]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleOpenProfile = (teacher: TeacherListItem) => {
    router.push(`/(student)/teachers/${teacher.id}` as any);
  };

  const handleBook = (teacher: TeacherListItem) => {
    router.push({
      pathname: '/(student)/teachers/[id]',
      params: { id: teacher.id, book: '1' },
    } as any);
  };

  const handleCancelPrompt = (session: TeacherSession) => {
    if (!isOnline) {
      setSessionNotice('Session actions need an internet connection. Connect to manage your sessions.');
      return;
    }
    setSessionToCancel(session);
    setCancelModalVisible(true);
  };

  const handleConfirmCancel = async () => {
    if (!sessionToCancel) return;
    const res = await sessionService.cancelSession(sessionToCancel.id);
    setCancelModalVisible(false);
    setSessionToCancel(null);
    if (!res.success) {
      setSessionNotice(
        res.error || 'Session actions need an internet connection. Connect to manage your sessions.'
      );
      return;
    }
    showInfo('Session Cancelled', 'Your time slot was freed up without any penalty.');
    await loadData();
  };

  const loadSlotsForReschedule = useCallback(async (teacherId: string) => {
    setRescheduleSlotsLoading(true);
    setRescheduleSlotsError(null);
    const avail = await teacherService.getTeacherSlots(teacherId);
    setRescheduleSlots(avail.slots);
    setSelectedRescheduleSlot(avail.slots[0] || null);
    if (avail.error) {
      setRescheduleSlotsError(avail.error);
    }
    setRescheduleSlotsLoading(false);
  }, []);

  const handleReschedulePrompt = (session: TeacherSession) => {
    if (!isOnline) {
      setSessionNotice('Session actions need an internet connection. Connect to manage your sessions.');
      return;
    }
    setRescheduleTarget(session);
    setRescheduleSlots([]);
    setSelectedRescheduleSlot(null);
    void loadSlotsForReschedule(session.teacherId);
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !selectedRescheduleSlot || !isOnline) return;
    setRescheduling(true);
    const res = await sessionService.rescheduleSession(rescheduleTarget.id, {
      day: selectedRescheduleSlot.day,
      startTime: selectedRescheduleSlot.startTime,
      endTime: selectedRescheduleSlot.endTime,
    });
    setRescheduling(false);
    if (!res.success) {
      const msg =
        res.error || 'Rescheduling needs an internet connection. Connect to continue.';
      setSessionNotice(msg);
      if (res.slotConflict) {
        setRescheduleSlotsError(msg);
        await loadSlotsForReschedule(rescheduleTarget.teacherId);
      } else {
        setRescheduleTarget(null);
      }
      return;
    }
    const newDisplay = `${formatCalendarDayLabel(selectedRescheduleSlot.day)} • ${selectedRescheduleSlot.time} IST`;
    setRescheduleTarget(null);
    showSuccess('Session Rescheduled', `Moved to ${newDisplay}.`);
    await loadData();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Find a Teacher"
        subtitle="1-on-1 sensory-safe consultations"
        showBack
        showNotificationBell
      />

      {/* Main Tabs: Find Teachers vs My Sessions */}
      <View style={styles.tabToggleRow}>
        <Pressable
          onPress={() => setActiveTab('FIND')}
          style={[styles.tabToggleBtn, activeTab === 'FIND' && styles.tabToggleBtnActive]}
        >
          <Text style={[styles.tabToggleText, activeTab === 'FIND' && styles.tabToggleTextActive]}>
            Find Teachers
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('SESSIONS')}
          style={[styles.tabToggleBtn, activeTab === 'SESSIONS' && styles.tabToggleBtnActive]}
        >
          <Text
            style={[styles.tabToggleText, activeTab === 'SESSIONS' && styles.tabToggleTextActive]}
          >
            My Sessions ({sessions.filter((s) => isSessionUpcomingConfirmed(s.status)).length})
          </Text>
        </Pressable>
      </View>

      {/* Tab 1: Discovery */}
      {activeTab === 'FIND' && (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
          }
        >
          <Input
            placeholder="Search by name, subject, or teaching style..."
            leadingIcon="search-outline"
            value={searchQuery}
            onChangeText={setSearchQuery}
            containerStyle={{ marginBottom: 8 }}
          />

          <FilterChips
            options={filterOptions}
            selectedId={selectedFilter}
            onSelect={setSelectedFilter}
            style={{ paddingHorizontal: 0, marginBottom: 16 }}
          />

          {!isOnline ? (
            <OfflineNoticeBar
              message="Booking and live teacher availability need an internet connection. Connect to book your session."
              style={{ marginBottom: 14 }}
            />
          ) : null}

          {teachersLoading ? (
            <EmptyState
              title="Loading teachers..."
              message="Fetching active educators and availability."
            />
          ) : teachersError ? (
            <EmptyState
              title="Could not load teachers"
              message={teachersError}
              actionTitle="Try Again"
              onAction={() => {
                setTeachersLoading(true);
                void loadData();
              }}
            />
          ) : teachers.length === 0 ? (
            <EmptyState
              title={
                !isOnline
                  ? 'Teacher discovery is offline'
                  : searchQuery || selectedFilter !== 'all'
                    ? 'No active teachers matched'
                    : 'No active teachers available'
              }
              message={
                !isOnline
                  ? 'Connect to the internet to browse active teachers and check live slots.'
                  : searchQuery || selectedFilter !== 'all'
                    ? 'Try clearing your filters or searching for general subjects.'
                    : 'Active teachers will appear here once they become available.'
              }
              actionTitle={isOnline && (searchQuery || selectedFilter !== 'all') ? 'Reset Filters' : undefined}
              onAction={
                isOnline && (searchQuery || selectedFilter !== 'all')
                  ? () => {
                      setSearchQuery('');
                      setSelectedFilter('all');
                    }
                  : undefined
              }
            />
          ) : (
            teachers.map((t) => (
              <TeacherCard
                key={t.id}
                teacher={t}
                bookDisabled={!isOnline}
                onBook={() => handleBook(t)}
                onPressProfile={() => handleOpenProfile(t)}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* Tab 2: My Sessions — Upcoming, Completed, Cancelled subsections */}
      {activeTab === 'SESSIONS' && (() => {
        const upcomingList = sessions.filter((s) => isSessionUpcomingConfirmed(s.status));
        const completedList = sessions.filter((s) => isSessionCompleted(s.status));
        const cancelledList = sessions.filter((s) => isSessionCancelled(s.status));

        const displayedSessions =
          sessionSubTab === 'UPCOMING'
            ? upcomingList
            : sessionSubTab === 'COMPLETED'
            ? completedList
            : cancelledList;

        const nextReminderSession = upcomingList[0] || null;

        return (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
            }
          >
            {!isOnline ? (
              <View style={styles.sessionsOfflineHeader}>
                <View style={styles.offlineBadgePill}>
                  <Ionicons name="cloud-offline-outline" size={12} color={Colors.textSecondary} />
                  <Text style={styles.offlineBadgeText}>Offline</Text>
                </View>
                <OfflineNoticeBar
                  message="Cancelling, rescheduling, and joining video calls need an internet connection."
                  style={{ flex: 1 }}
                />
              </View>
            ) : sessionNotice ? (
              <OfflineNoticeBar message={sessionNotice} style={{ marginBottom: 14 }} />
            ) : null}

            {/* Local Upcoming Session Reminder (works offline from cached sessions) */}
            {nextReminderSession ? (
              <View style={styles.reminderCard}>
                <Ionicons
                  name="notifications-outline"
                  size={18}
                  color={Colors.lavenderDark}
                  style={{ marginRight: 10 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.reminderLabel}>UPCOMING SESSION REMINDER</Text>
                  <Text style={styles.reminderText}>
                    {nextReminderSession.teacherName} • {nextReminderSession.date}
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Three Subsections Segmented Control */}
            <View style={styles.subTabRow}>
              {(
                [
                  { id: 'UPCOMING', label: `Upcoming (${upcomingList.length})` },
                  { id: 'COMPLETED', label: `Completed (${completedList.length})` },
                  { id: 'CANCELLED', label: `Cancelled (${cancelledList.length})` },
                ] as { id: SessionSubTab; label: string }[]
              ).map((sub) => {
                const isSelected = sessionSubTab === sub.id;
                return (
                  <Pressable
                    key={sub.id}
                    onPress={() => setSessionSubTab(sub.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={sub.label}
                    style={[styles.subTabBtn, isSelected && styles.subTabBtnActive]}
                  >
                    <Text
                      style={[
                        styles.subTabText,
                        isSelected && styles.subTabTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {sub.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {sessionsLoading ? (
              <EmptyState
                title="Loading sessions..."
                message="Checking your upcoming and past consultations."
              />
            ) : sessionsError ? (
              <EmptyState
                title="Could not load sessions"
                message={sessionsError}
                actionTitle="Try Again"
                onAction={() => {
                  setSessionsLoading(true);
                  void loadData();
                }}
              />
            ) : displayedSessions.length === 0 ? (
              sessionSubTab === 'UPCOMING' ? (
                <EmptyState
                  title="No upcoming sessions"
                  message="Book a 1-on-1 consultation with an active teacher when you are ready."
                  actionTitle="Find Teachers"
                  onAction={() => setActiveTab('FIND')}
                />
              ) : sessionSubTab === 'COMPLETED' ? (
                <EmptyState
                  title="No completed sessions yet"
                  message="Your finished teacher sessions and feedback history will appear here."
                />
              ) : (
                <EmptyState
                  title="No cancelled sessions"
                  message="Any cancelled bookings will be listed here for your records."
                />
              )
            ) : (
              displayedSessions.map((sess) => (
                <SessionCard
                  key={sess.id}
                  session={sess}
                  offlineDisabled={!isOnline}
                  onViewDetails={() => router.push(`/(student)/sessions/${sess.id}` as any)}
                  onReschedule={
                    isSessionUpcomingConfirmed(sess.status)
                      ? () => handleReschedulePrompt(sess)
                      : undefined
                  }
                  onCancel={
                    isSessionUpcomingConfirmed(sess.status)
                      ? () => handleCancelPrompt(sess)
                      : undefined
                  }
                  onViewFeedback={() => router.push(`/(student)/sessions/${sess.id}` as any)}
                />
              ))
            )}
          </ScrollView>
        );
      })()}

      {/* Reschedule Modal */}
      {rescheduleTarget ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setRescheduleTarget(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Reschedule Session</Text>
              <Text style={styles.modalSub}>
                Choose a new 24-hour IST slot with {rescheduleTarget.teacherName}.
              </Text>
              {rescheduleSlotsLoading ? (
                <Text style={{ ...Typography.caption, color: Colors.textSecondary, marginBottom: 14 }}>
                  Loading available time slots...
                </Text>
              ) : rescheduleSlotsError ? (
                <OfflineNoticeBar message={rescheduleSlotsError} style={{ marginBottom: 12 }} />
              ) : null}

              {!rescheduleSlotsLoading && rescheduleSlots.length === 0 ? (
                <Text style={{ ...Typography.caption, color: Colors.textSecondary, marginBottom: 16 }}>
                  No other open slots are currently available for this teacher.
                </Text>
              ) : (
                <ScrollView style={{ maxHeight: 240, marginBottom: 16 }} showsVerticalScrollIndicator={false}>
                  <View style={{ gap: 8 }}>
                    {rescheduleSlots.slice(0, 12).map((slot) => {
                      const active = selectedRescheduleSlot?.id === slot.id;
                      const label = `${formatCalendarDayLabel(slot.day)} • ${slot.time} IST`;
                      return (
                        <Pressable
                          key={slot.id}
                          onPress={() => setSelectedRescheduleSlot(slot)}
                          style={[styles.slotChoice, active && styles.slotChoiceActive]}
                        >
                          <Text style={[styles.slotChoiceText, active && { fontWeight: '800' }]}>
                            {label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              )}

              {!isOnline ? (
                <OfflineNoticeBar
                  message="Rescheduling needs an internet connection. Connect to continue."
                  style={{ marginBottom: 12 }}
                />
              ) : null}
              <PrimaryButton
                title="CONFIRM NEW TIME"
                onPress={handleConfirmReschedule}
                loading={rescheduling}
                disabled={!isOnline || rescheduling || !selectedRescheduleSlot}
                size="medium"
              />
              <SecondaryButton
                title="Keep Current Time"
                onPress={() => setRescheduleTarget(null)}
                size="small"
                style={{ marginTop: 8 }}
              />
            </View>
          </View>
        </Modal>
      ) : null}

      {/* Cancel Confirmation Modal */}
      {sessionToCancel && (
        <ConfirmationModal
          visible={cancelModalVisible}
          title="Cancel this session?"
          message={`Are you sure you want to cancel your session with ${sessionToCancel.teacherName} on ${sessionToCancel.date}?`}
          confirmLabel="Yes, Cancel Session"
          cancelLabel="Keep Session"
          confirmVariant="red"
          icon="calendar-outline"
          iconColor={Colors.red}
          onConfirm={handleConfirmCancel}
          onCancel={() => setCancelModalVisible(false)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  tabToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 6,
    padding: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 6,
  },
  tabToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: Radius.full,
    backgroundColor: 'transparent',
  },
  tabToggleBtnActive: {
    backgroundColor: Colors.ink,
  },
  tabToggleText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  tabToggleTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  subTabRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
    marginBottom: 16,
  },
  subTabBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: Radius.full,
    alignItems: 'center',
  },
  subTabBtnActive: {
    backgroundColor: Colors.ink,
  },
  subTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  subTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  sessionsOfflineHeader: {
    gap: 8,
    marginBottom: 14,
  },
  offlineBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  offlineBadgeText: {
    ...Typography.small,
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.lavenderSoft,
    borderWidth: 1,
    borderColor: Colors.lavender,
    borderRadius: Radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
  },
  reminderLabel: {
    ...Typography.small,
    fontSize: 10,
    fontWeight: '800',
    color: Colors.lavenderDark,
  },
  reminderText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.ink,
    marginTop: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 20, 24, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 20,
    ...Shadows.medium,
  },
  modalTitle: {
    ...Typography.title,
    color: Colors.ink,
    marginBottom: 4,
  },
  modalSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: 14,
  },
  slotChoice: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Radius.xl,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: '#FFFFFF',
  },
  slotChoiceActive: {
    borderColor: Colors.ink,
    borderWidth: 2,
    backgroundColor: Colors.lavenderSoft,
  },
  slotChoiceText: {
    ...Typography.body,
    color: Colors.ink,
  },
});
