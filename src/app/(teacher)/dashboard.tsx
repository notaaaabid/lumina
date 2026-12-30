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
import { EmptyState } from '../../components/common/EmptyState';
import { OfflineNoticeBar } from '../../components/common/OfflineNoticeBar';
import { SessionCard } from '../../components/teacher/SessionCard';
import { useAuth } from '../../context/AuthContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useToast } from '../../context/ToastContext';
import { useIsOnline } from '../../hooks/useIsOnline';
import { teacherService, TeacherDashboardStats } from '../../services/teachers/teacherService';
import { sessionService } from '../../services/sessions/sessionService';
import { assignmentService } from '../../services/assignments/assignmentService';
import { messagingService } from '../../services/messaging/messagingService';
import { StudentAssignment, TeacherSession } from '../../types';
import { formatDisplayDayTime } from '../../utils/dateTime';

export default function TeacherDashboardScreen() {
  const { user } = useAuth();
  const { settings } = useAccessibility();
  const { showInfo } = useToast();
  const isOnline = useIsOnline();

  const [stats, setStats] = useState<TeacherDashboardStats | null>(null);
  const [sessions, setSessions] = useState<TeacherSession[]>([]);
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    try {
      const [dash, sessRes, asgRes, convRes] = await Promise.all([
        teacherService.getMyDashboard(),
        sessionService.fetchSessions('upcoming'),
        assignmentService.fetchAssignments(),
        messagingService.getConversations().catch(() => ({ items: [], totalUnread: 0 })),
      ]);

      setStats(dash);
      setSessions(sessRes.items);
      setAssignments(asgRes.items);
      setUnreadMessages(convRes.totalUnread);
      if (sessRes.error && !sessRes.fromCache) {
        setActionNotice(sessRes.error);
      } else {
        setActionNotice(null);
      }
    } catch (e: any) {
      setLoadError(e?.message || 'Could not load dashboard.');
    } finally {
      setLoading(false);
    }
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

  const handleCancelSession = async (sessionId: string) => {
    const res = await sessionService.cancelSession(sessionId);
    if (!res.success) {
      setActionNotice(res.error || 'Cancelling a session needs an internet connection.');
      return;
    }
    showInfo('Session Cancelled', 'Consultation was removed from upcoming slots.');
    await loadData();
  };

  const firstName = user?.name ? user.name.split(' ')[0] : 'Educator';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title={`Welcome, ${firstName}!`}
        subtitle="Educator Workspace"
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
            message="Teacher dashboard data needs an internet connection. Connect to view students, sessions, and assignments."
            style={{ marginBottom: 14 }}
          />
        ) : loadError ? (
          <EmptyState
            title="Could not load dashboard"
            message={loadError}
            actionTitle="Try Again"
            onAction={() => {
              setLoading(true);
              void loadData();
            }}
          />
        ) : null}

        {/* Metric Cards Row */}
        <View style={styles.metricsGrid}>
          <View style={[styles.metricCard, { backgroundColor: Colors.skyLight }]}>
            <View style={styles.metricIconWrap}>
              <Ionicons name="people" size={18} color={Colors.ink} />
            </View>
            <Text style={styles.metricVal}>
              {loading ? '...' : (stats?.activeStudentsCount ?? 0)}
            </Text>
            <Text style={styles.metricLabel}>Active Students</Text>
          </View>

          <View style={[styles.metricCard, { backgroundColor: Colors.mintLight }]}>
            <View style={styles.metricIconWrap}>
              <Ionicons name="calendar" size={18} color={Colors.ink} />
            </View>
            <Text style={styles.metricVal}>
              {loading ? '...' : (stats?.upcomingSessionsCount ?? sessions.length)}
            </Text>
            <Text style={styles.metricLabel}>Upcoming Sessions</Text>
          </View>

          <View style={[styles.metricCard, { backgroundColor: Colors.butterLight }]}>
            <View style={styles.metricIconWrap}>
              <Ionicons name="star" size={18} color={Colors.ink} />
            </View>
            <Text style={styles.metricVal}>
              {loading
                ? '...'
                : stats?.averageFeedbackScore !== null && stats?.averageFeedbackScore !== undefined
                  ? stats.averageFeedbackScore.toFixed(1)
                  : '—'}
            </Text>
            <Text style={styles.metricLabel}>
              Rating ({stats?.feedbackCount ?? 0})
            </Text>
          </View>

          <View style={[styles.metricCard, { backgroundColor: Colors.lavenderLight }]}>
            <View style={styles.metricIconWrap}>
              <Ionicons name="document-text" size={18} color={Colors.ink} />
            </View>
            <Text style={styles.metricVal}>
              {loading ? '...' : (stats?.pendingAssignmentsCount ?? 0)}
            </Text>
            <Text style={styles.metricLabel}>Pending Tasks</Text>
          </View>
        </View>

        {/* Quick Action Shortcuts */}
        <View style={styles.quickActionCard}>
          <Text style={styles.quickActionTitle}>TEACHER QUICK ACTIONS</Text>
          <View style={styles.quickActionRow}>
            <Pressable
              onPress={() => router.push('/(teacher)/assignments/create')}
              style={styles.quickActionBtn}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: Colors.mintLight }]}>
                <Ionicons name="add-circle" size={22} color={Colors.mintDark} />
              </View>
              <Text style={styles.quickActionText}>Assign Task</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/(teacher)/availability')}
              style={styles.quickActionBtn}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: Colors.skyLight }]}>
                <Ionicons name="time" size={22} color={Colors.skyDark} />
              </View>
              <Text style={styles.quickActionText}>Availability</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/(teacher)/messaging' as any)}
              style={styles.quickActionBtn}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: Colors.lavenderLight }]}>
                <Ionicons name="chatbubbles" size={22} color={Colors.lavenderDark} />
              </View>
              <Text style={styles.quickActionText}>
                Messages{unreadMessages > 0 ? ` (${unreadMessages})` : ''}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/(teacher)/feedback')}
              style={styles.quickActionBtn}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: Colors.butterLight }]}>
                <Ionicons name="star" size={22} color={Colors.butterDark} />
              </View>
              <Text style={styles.quickActionText}>Feedback</Text>
            </Pressable>
          </View>
        </View>

        {/* Upcoming Scheduled Consultations */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Text
              style={[
                styles.sectionTitle,
                { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
              ]}
            >
              Upcoming Sessions
            </Text>
            {!isOnline ? (
              <View style={styles.offlineBadge}>
                <Ionicons name="cloud-offline-outline" size={12} color={Colors.textSecondary} />
                <Text style={styles.offlineBadgeText}>Offline</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.sectionSubtitle}>All times shown in 24-hour IST (Asia/Kolkata)</Text>
        </View>

        {actionNotice ? (
          <OfflineNoticeBar message={actionNotice} style={{ marginBottom: 12 }} />
        ) : null}

        {loading ? (
          <EmptyState
            title="Loading upcoming sessions..."
            message="Fetching your schedule from the server."
          />
        ) : sessions.length === 0 ? (
          <EmptyState
            title="No upcoming sessions"
            message="Confirmed student bookings will appear here."
            actionTitle="Manage Availability"
            onAction={() => router.push('/(teacher)/availability')}
          />
        ) : (
          sessions.map((sess) => (
            <SessionCard
              key={sess.id}
              session={sess}
              isTeacherRole
              offlineDisabled={!isOnline}
              onViewDetails={() => router.push('/(teacher)/sessions')}
              onCancel={() => {
                void handleCancelSession(sess.id);
              }}
            />
          ))
        )}

        {/* Recent Assignments */}
        <View style={[styles.sectionHeader, { marginTop: 8 }]}>
          <Text style={styles.sectionTitle}>Recent Assignments</Text>
          <Text style={styles.sectionSubtitle}>Tasks assigned to your related students</Text>
        </View>

        {assignments.length === 0 ? (
          <EmptyState
            title="No assignments yet"
            message="Create an assignment for any student connected to your schedule."
            actionTitle="Assign Task"
            onAction={() => router.push('/(teacher)/assignments/create')}
          />
        ) : (
          <View style={styles.activityFeedCard}>
            {assignments.slice(0, 5).map((asg, idx) => (
              <View key={asg.id}>
                {idx > 0 ? <View style={styles.feedDivider} /> : null}
                <View style={styles.feedItem}>
                  <View style={styles.feedAvatar}>
                    <Ionicons name="document-text-outline" size={20} color={Colors.ink} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.feedTitle}>
                      <Text style={{ fontWeight: '800' }}>{asg.studentName}</Text> • {asg.title}
                    </Text>
                    <Text style={styles.feedSub}>
                      {asg.status} •{' '}
                      {asg.dueDay ? `Due ${asg.dueDay}` : 'No due date'}
                      {asg.createdDay
                        ? ` • ${formatDisplayDayTime({ day: asg.createdDay, time: asg.createdTime })}`
                        : ''}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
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
    paddingBottom: 32,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  metricCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: Radius.xl,
    padding: 14,
    alignItems: 'center',
    ...Shadows.subtle,
  },
  metricIconWrap: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  metricVal: {
    ...Typography.title,
    color: Colors.ink,
  },
  metricLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  quickActionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  quickActionTitle: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  quickActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickActionBtn: {
    alignItems: 'center',
    width: '23%',
  },
  actionIconCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickActionText: {
    ...Typography.small,
    fontWeight: '700',
    color: Colors.ink,
    textAlign: 'center',
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...Typography.title,
    color: Colors.ink,
  },
  sectionSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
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
  activityFeedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  feedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  feedAvatar: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  feedTitle: {
    ...Typography.body,
    color: Colors.ink,
  },
  feedSub: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  feedDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginVertical: 10,
  },
});
