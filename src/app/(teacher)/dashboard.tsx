import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { SessionCard } from '../../components/teacher/SessionCard';
import { useAuth } from '../../context/AuthContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { sessionService } from '../../services/sessions/sessionService';
import { assignmentService } from '../../services/assignments/assignmentService';
import { TeacherSession, StudentAssignment } from '../../types';

export default function TeacherDashboardScreen() {
  const { user, teacherProfile } = useAuth();
  const { settings } = useAccessibility();

  const [sessions, setSessions] = useState<TeacherSession[]>([]);
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    const list = await sessionService.getSessions('UPCOMING');
    setSessions(list);
    const asgs = await assignmentService.getAssignments();
    setAssignments(asgs);
  };

  useEffect(() => {
    loadData();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title={`Welcome, ${user?.name ? user.name.split(' ')[0] : 'Sarah'}! 👩‍🏫`}
        subtitle="Special Education & Student Roster"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Metric Cards Row */}
        <View style={styles.metricsGrid}>
          <View style={[styles.metricCard, { backgroundColor: Colors.skyLight }]}>
            <View style={styles.metricIconWrap}>
              <Ionicons name="people" size={18} color={Colors.ink} />
            </View>
            <Text style={styles.metricVal}>12</Text>
            <Text style={styles.metricLabel}>Active Students</Text>
          </View>

          <View style={[styles.metricCard, { backgroundColor: Colors.mintLight }]}>
            <View style={styles.metricIconWrap}>
              <Ionicons name="videocam" size={18} color={Colors.ink} />
            </View>
            <Text style={styles.metricVal}>{sessions.length}</Text>
            <Text style={styles.metricLabel}>Sessions Today</Text>
          </View>

          <View style={[styles.metricCard, { backgroundColor: Colors.butterLight }]}>
            <View style={styles.metricIconWrap}>
              <Ionicons name="star" size={18} color={Colors.ink} />
            </View>
            <Text style={styles.metricVal}>{teacherProfile?.rating || 4.95}</Text>
            <Text style={styles.metricLabel}>Rating (48)</Text>
          </View>

          <View style={[styles.metricCard, { backgroundColor: Colors.lavenderLight }]}>
            <View style={styles.metricIconWrap}>
              <Ionicons name="document-text" size={18} color={Colors.ink} />
            </View>
            <Text style={styles.metricVal}>{assignments.length}</Text>
            <Text style={styles.metricLabel}>Assignments</Text>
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
              onPress={() => router.push('/(teacher)/feedback/create')}
              style={styles.quickActionBtn}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: Colors.lavenderLight }]}>
                <Ionicons name="star" size={22} color={Colors.lavenderDark} />
              </View>
              <Text style={styles.quickActionText}>Write Notes</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/(teacher)/students')}
              style={styles.quickActionBtn}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: Colors.butterLight }]}>
                <Ionicons name="people" size={22} color={Colors.butterDark} />
              </View>
              <Text style={styles.quickActionText}>Students</Text>
            </Pressable>
          </View>
        </View>

        {/* Today's Scheduled Consultations */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
            ]}
          >
            Today's Consultations 📅
          </Text>
          <Text style={styles.sectionSubtitle}>1-on-1 video rooms with neurodivergent students</Text>
        </View>

        {sessions.map((sess) => (
          <SessionCard
            key={sess.id}
            session={sess}
            isTeacherRole
            onJoin={() => router.push(`/(teacher)/sessions/call/${sess.id}` as any)}
          />
        ))}

        {/* Recent Student Activity Feed */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Student Milestones 🌱</Text>
          <Text style={styles.sectionSubtitle}>Autonomous practice and assignment updates</Text>
        </View>

        <View style={styles.activityFeedCard}>
          <View style={styles.feedItem}>
            <View style={styles.feedAvatar}>
              <Text style={{ fontSize: 20 }}>🌱</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.feedTitle}>
                <Text style={{ fontWeight: '800' }}>Alex Rivera</Text> completed Visual Addition Practice
              </Text>
              <Text style={styles.feedSub}>Scored 100% • 3 Stars earned • 10 minutes ago</Text>
            </View>
          </View>

          <View style={styles.feedDivider} />

          <View style={styles.feedItem}>
            <View style={styles.feedAvatar}>
              <Text style={{ fontSize: 20 }}>🎨</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.feedTitle}>
                <Text style={{ fontWeight: '800' }}>Maya Patel</Text> completed Feelings Vocabulary
              </Text>
              <Text style={styles.feedSub}>Practiced 4 words • 2 hours ago</Text>
            </View>
          </View>
        </View>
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
    width: 46,
    height: 46,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickActionText: {
    ...Typography.small,
    color: Colors.ink,
    fontWeight: '700',
    textAlign: 'center',
  },
  sectionHeader: {
    marginTop: 10,
    marginBottom: 12,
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
  },
  feedAvatar: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  feedTitle: {
    ...Typography.body,
    color: Colors.ink,
  },
  feedSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  feedDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginVertical: 12,
  },
});
