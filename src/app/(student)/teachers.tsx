import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { Input } from '../../components/common/Input';
import { FilterChips } from '../../components/navigation/FilterChips';
import { TeacherCard } from '../../components/teacher/TeacherCard';
import { SessionCard } from '../../components/teacher/SessionCard';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { EmptyState } from '../../components/common/EmptyState';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useToast } from '../../context/ToastContext';
import {
  teacherService,
  TeacherListItem,
} from '../../services/teachers/teacherService';
import {
  sessionService,
  isSessionUpcomingConfirmed,
  isSessionCompleted,
  isSessionCancelled,
} from '../../services/sessions/sessionService';
import { useAuth } from '../../context/AuthContext';
import { TeacherSession, SubjectId } from '../../types';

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
  const [sessions, setSessions] = useState<TeacherSession[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Cancellation modal state
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [sessionToCancel, setSessionToCancel] = useState<TeacherSession | null>(null);

  const { user } = useAuth();
  const { settings } = useAccessibility();
  const { showSuccess, showInfo } = useToast();

  useEffect(() => {
    if (tab === 'sessions') {
      setActiveTab('SESSIONS');
    } else if (tab === 'find') {
      setActiveTab('FIND');
    }
  }, [tab]);

  const filterOptions = [
    { id: 'all', label: 'All Specialists' },
    { id: 'math', label: '🔢 Math' },
    { id: 'english', label: '📖 Literacy' },
    { id: 'lifeskills', label: '❤️ Life Skills' },
    { id: 'today', label: '⚡ Available Today' },
  ];

  const loadData = useCallback(async () => {
    let subFilter: SubjectId | undefined = undefined;
    let todayFilter = false;

    if (selectedFilter === 'math') subFilter = 'math';
    if (selectedFilter === 'english') subFilter = 'english';
    if (selectedFilter === 'lifeskills') subFilter = 'lifeskills';
    if (selectedFilter === 'today') todayFilter = true;

    const [list, booked] = await Promise.all([
      teacherService.getTeachers({
        search: searchQuery,
        subject: subFilter,
        availableTodayOnly: todayFilter,
        activeOnly: true,
      }),
      sessionService.getSessions(undefined, user?.id),
    ]);
    setTeachers(list);
    setSessions(booked);
  }, [searchQuery, selectedFilter, user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      loadData();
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
    setSessionToCancel(session);
    setCancelModalVisible(true);
  };

  const handleConfirmCancel = async () => {
    if (!sessionToCancel) return;
    await sessionService.cancelSession(sessionToCancel.id);
    setCancelModalVisible(false);
    setSessionToCancel(null);
    showInfo('Session Cancelled', 'Your time slot was freed up without any penalty.');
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

          {teachers.length === 0 ? (
            <EmptyState
              title={
                searchQuery || selectedFilter !== 'all'
                  ? 'No active teachers matched'
                  : 'No active teachers available'
              }
              message={
                searchQuery || selectedFilter !== 'all'
                  ? 'Try clearing your filters or searching for general subjects.'
                  : 'Active teachers will appear here once they become available.'
              }
              actionTitle={searchQuery || selectedFilter !== 'all' ? 'Reset Filters' : undefined}
              onAction={
                searchQuery || selectedFilter !== 'all'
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

        return (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
            }
          >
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

            {displayedSessions.length === 0 ? (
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
                  onJoin={() => router.push(`/(student)/sessions/call/${sess.id}` as any)}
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
});
