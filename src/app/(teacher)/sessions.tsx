import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { EmptyState } from '../../components/common/EmptyState';
import { OfflineNoticeBar } from '../../components/common/OfflineNoticeBar';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { SessionCard } from '../../components/teacher/SessionCard';
import { useIsOnline } from '../../hooks/useIsOnline';
import { useToast } from '../../context/ToastContext';
import { sessionService } from '../../services/sessions/sessionService';
import {
  teacherService,
  TeacherAvailabilityWindow,
} from '../../services/teachers/teacherService';
import { TeacherSession } from '../../types';

const SHORT_WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function TeacherSessionsScreen() {
  const [activeFilter, setActiveFilter] = useState<'upcoming' | 'past'>('upcoming');
  const [sessions, setSessions] = useState<TeacherSession[]>([]);
  const [availability, setAvailability] = useState<TeacherAvailabilityWindow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [sessionToCancel, setSessionToCancel] = useState<TeacherSession | null>(null);

  const isOnline = useIsOnline();
  const { showInfo } = useToast();

  const loadData = useCallback(async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    setErrorMsg(null);
    try {
      const [sessRes, availItems] = await Promise.all([
        sessionService.fetchSessions(activeFilter),
        teacherService.getMyAvailability().catch(() => []),
      ]);
      if (sessRes.error && !sessRes.fromCache) {
        setErrorMsg(sessRes.error);
        setSessions([]);
      } else {
        setSessions(sessRes.items);
      }
      setAvailability(availItems);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Could not load sessions.');
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, [activeFilter, isOnline]);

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

  const handleConfirmCancel = async () => {
    if (!sessionToCancel) return;
    const targetId = sessionToCancel.id;
    setSessionToCancel(null);
    const res = await sessionService.cancelSession(targetId);
    if (!res.success) {
      setActionNotice(res.error || 'Could not cancel session.');
      return;
    }
    showInfo('Session Cancelled', 'Consultation was cancelled.');
    await loadData();
  };

  const activeWindows = availability.filter((a) => a.isActive);
  const availSummary =
    activeWindows.length === 0
      ? 'No weekly slots configured yet'
      : activeWindows
          .slice(0, 4)
          .map((w) => {
            const label =
              typeof w.weekday === 'number'
                ? SHORT_WEEKDAY[w.weekday] || 'Day'
                : w.specificDay || 'Custom';
            return `${label} ${w.startTime.slice(0, 5)}-${w.endTime.slice(0, 5)}`;
          })
          .join(' • ');

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Schedule & Sessions"
        subtitle="24-hour IST (Asia/Kolkata)"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {!isOnline ? (
          <OfflineNoticeBar
            message="Viewing and managing sessions requires an internet connection."
            style={{ marginBottom: 14 }}
          />
        ) : actionNotice ? (
          <OfflineNoticeBar message={actionNotice} style={{ marginBottom: 14 }} />
        ) : null}

        {/* Availability Banner */}
        <View style={styles.availCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.availTitle}>Teaching Availability</Text>
            <Text style={styles.availDesc}>{availSummary}</Text>
          </View>
          <SecondaryButton
            title="Edit Slots"
            onPress={() => router.push('/(teacher)/availability')}
            disabled={!isOnline}
            size="small"
            style={{ width: 105, marginLeft: 10 }}
          />
        </View>

        {/* Upcoming / Past Toggle */}
        <View style={styles.toggleRow}>
          {(['upcoming', 'past'] as const).map((tab) => {
            const selected = activeFilter === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => {
                  setLoading(true);
                  setActiveFilter(tab);
                }}
                style={[styles.toggleBtn, selected && styles.toggleBtnActive]}
              >
                <Text style={[styles.toggleText, selected && styles.toggleTextActive]}>
                  {tab === 'upcoming' ? 'Upcoming Sessions' : 'Past Sessions'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>
            {activeFilter === 'upcoming' ? 'Upcoming Schedule' : 'Past Consultations'}
          </Text>
          {!isOnline ? (
            <View style={styles.offlineBadge}>
              <Ionicons name="cloud-offline-outline" size={12} color={Colors.textSecondary} />
              <Text style={styles.offlineBadgeText}>Offline</Text>
            </View>
          ) : null}
        </View>

        {!isOnline ? (
          <EmptyState
            title="Sessions are offline"
            message="Connect to the internet to load your live consultations."
          />
        ) : loading ? (
          <EmptyState
            title="Loading sessions..."
            message="Fetching your bookings from the server."
          />
        ) : errorMsg ? (
          <EmptyState
            title="Could not load sessions"
            message={errorMsg}
            actionTitle="Try Again"
            onAction={() => {
              setLoading(true);
              void loadData();
            }}
          />
        ) : sessions.length === 0 ? (
          <EmptyState
            title={activeFilter === 'upcoming' ? 'No upcoming sessions' : 'No past sessions yet'}
            message={
              activeFilter === 'upcoming'
                ? 'When students book a confirmed slot with you, it will appear here.'
                : 'Completed and past consultations will appear here.'
            }
          />
        ) : (
          sessions.map((sess) => {
            const canWriteFeedback =
              activeFilter === 'past' &&
              sess.status !== 'CANCELLED' &&
              !sess.feedback;
            return (
              <SessionCard
                key={sess.id}
                session={sess}
                isTeacherRole
                offlineDisabled={!isOnline}
                onCancel={
                  activeFilter === 'upcoming' && sess.status !== 'CANCELLED'
                    ? () => setSessionToCancel(sess)
                    : undefined
                }
                onWriteFeedback={
                  canWriteFeedback
                    ? () =>
                        router.push({
                          pathname: '/(teacher)/feedback/create',
                          params: { sessionId: sess.id },
                        } as any)
                    : undefined
                }
                onViewFeedback={
                  sess.feedback
                    ? () => router.push('/(teacher)/feedback')
                    : undefined
                }
              />
            );
          })
        )}
      </ScrollView>

      {sessionToCancel ? (
        <ConfirmationModal
          visible
          title="Cancel this session?"
          message={`Are you sure you want to cancel your consultation with ${sessionToCancel.studentName} (${sessionToCancel.date})?`}
          confirmLabel="Yes, Cancel Session"
          cancelLabel="Keep Session"
          confirmVariant="red"
          icon="calendar-outline"
          iconColor={Colors.red}
          onConfirm={() => void handleConfirmCancel()}
          onCancel={() => setSessionToCancel(null)}
        />
      ) : null}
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
    paddingBottom: 32,
  },
  availCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.lavenderSoft,
    borderRadius: Radius.xxl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.lavenderLight,
    marginBottom: 16,
    ...Shadows.subtle,
  },
  availTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  availDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.full,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
    gap: 6,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: Radius.full,
  },
  toggleBtnActive: {
    backgroundColor: Colors.ink,
  },
  toggleText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  toggleTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    ...Typography.title,
    color: Colors.ink,
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
});
