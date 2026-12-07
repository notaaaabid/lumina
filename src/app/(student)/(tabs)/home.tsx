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
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { XPIndicator } from '../../../components/learning/XPIndicator';
import { StreakCard } from '../../../components/learning/StreakCard';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { SessionCard } from '../../../components/teacher/SessionCard';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { ConfirmationModal } from '../../../components/common/ConfirmationModal';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useToast } from '../../../context/ToastContext';
import {
  learningService,
  INITIAL_SUBJECTS,
  INITIAL_ACHIEVEMENTS,
} from '../../../services/learning/learningService';
import { sessionService } from '../../../services/sessions/sessionService';
import { assignmentService } from '../../../services/assignments/assignmentService';
import { teacherService, TeacherListItem } from '../../../services/teachers/teacherService';
import {
  Subject,
  TeacherSession,
  AIRecommendation,
  StudentAssignment,
  Achievement,
} from '../../../types';

export default function StudentHomeScreen() {
  const { user, studentProfile } = useAuth();
  const { settings } = useAccessibility();
  const { showInfo } = useToast();

  const [refreshing, setRefreshing] = useState(false);
  const [subjects, setSubjects] = useState<Subject[]>(INITIAL_SUBJECTS);
  const [upcomingSession, setUpcomingSession] = useState<TeacherSession | null>(null);
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [recentAchievement, setRecentAchievement] = useState<Achievement | null>(INITIAL_ACHIEVEMENTS[0]);
  const [featuredTeachers, setFeaturedTeachers] = useState<TeacherListItem[]>([]);
  const [whyThisModalVisible, setWhyThisModalVisible] = useState(false);

  const loadData = async () => {
    try {
      const [subs, sessions, recs, asgs, achs, teachers] = await Promise.all([
        learningService.getSubjects(),
        sessionService.getSessions('UPCOMING'),
        learningService.getRecommendations(),
        assignmentService.getAssignments(user?.id),
        learningService.getAchievements(),
        teacherService.getTeachers(),
      ]);
      setSubjects(subs);
      setUpcomingSession(sessions[0] || null);
      setRecommendations(recs);
      setAssignments(asgs);
      setRecentAchievement(achs.find((a) => a.unlocked) || achs[0]);
      setFeaturedTeachers(teachers.slice(0, 2));
    } catch {
      // Graceful fallback
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const firstName = user?.name ? user.name.split(' ')[0] : 'Learner';
  const activeRec = recommendations[0] || null;
  const pendingAssignment = assignments.find((a) => a.status === 'ASSIGNED' || a.status === 'IN_PROGRESS') || assignments[0];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title={`Hello, ${firstName} 👋`}
        subtitle="Learn at your own pace today"
        showNotificationBell
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {/* ================= 1. PROGRESS SUMMARY STRIP ================= */}
        <View style={styles.statsBar}>
          <StreakCard streakDays={studentProfile?.streakCount || 5} style={{ flex: 1, marginRight: 8 }} />
          <XPIndicator xp={studentProfile?.totalXP || 420} style={{ flex: 1, marginLeft: 8 }} />
        </View>

        {/* ================= 2. CONTINUE LEARNING HERO ================= */}
        <View style={styles.continueCard}>
          <View style={styles.continueTop}>
            <View style={styles.continuePill}>
              <Ionicons name="play-circle" size={14} color="#FFFFFF" style={{ marginRight: 4 }} />
              <Text style={styles.continuePillText}>CONTINUE LEARNING</Text>
            </View>
            <Text style={styles.continueSubject}>Mathematics • Level 2</Text>
          </View>

          <Text
            style={[
              styles.continueTitle,
              { fontSize: Typography.heading.fontSize * settings.textScaleMultiplier },
            ]}
          >
            Visual Addition Patterns
          </Text>

          <Text style={styles.continueDesc}>
            Count and combine colorful blocks step-by-step with zero pressure.
          </Text>

          <PrimaryButton
            title="START LESSON (7 MINS)"
            onPress={() => router.push('/(student)/lesson/lesson_math_2')}
            variant="primary"
            size="large"
            style={{ marginTop: 14 }}
          />
        </View>

        {/* ================= 3. TODAY'S RECOMMENDED LESSON ================= */}
        {activeRec && !settings.simpleInterface && (
          <View style={styles.recCard}>
            <View style={styles.recHeader}>
              <View style={styles.recTag}>
                <Ionicons name="sparkles" size={15} color={Colors.tealDark} style={{ marginRight: 6 }} />
                <Text style={styles.recTagText}>RECOMMENDED FOR YOU</Text>
              </View>
              <Pressable
                onPress={() => setWhyThisModalVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Why was this recommended?"
              >
                <Text style={styles.whyThisText}>Why this? 💡</Text>
              </Pressable>
            </View>

            <Text style={styles.recTitle}>{activeRec.activityTitle}</Text>
            <Text style={styles.recReason} numberOfLines={2}>
              {activeRec.reason}
            </Text>

            <View style={styles.recActionRow}>
              <PrimaryButton
                title="START ACTIVITY"
                onPress={() => router.push(`/(student)/lesson/${activeRec.lessonId}` as any)}
                variant="blue"
                size="small"
                style={{ flex: 1, marginRight: 8 }}
              />
              <Pressable
                onPress={() => router.push('/(student)/ai/assistant')}
                style={styles.askAiBtn}
                accessibilityRole="button"
                accessibilityLabel="Ask AI Companion"
              >
                <Ionicons name="chatbubble-ellipses" size={18} color={Colors.tealDark} />
                <Text style={styles.askAiText}>Ask AI</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* ================= 4. UPCOMING ASSIGNMENT ================= */}
        {pendingAssignment && (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text
                  style={[
                    styles.sectionTitle,
                    { fontSize: Typography.heading.fontSize * 0.9 * settings.textScaleMultiplier },
                  ]}
                >
                  Upcoming Assignment 📋
                </Text>
                <Text style={styles.sectionSubtitle}>Assigned by your teacher</Text>
              </View>
              <Pressable
                onPress={() => router.push('/(student)/assignments')}
                accessibilityRole="button"
                accessibilityLabel="View all assignments"
              >
                <Text style={styles.viewAllText}>View All ({assignments.length})</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => router.push(`/(student)/assignments/${pendingAssignment.id}` as any)}
              style={styles.asgPreviewCard}
            >
              <View style={styles.asgTopRow}>
                <StatusBadge status={pendingAssignment.status} />
                <View style={styles.xpPill}>
                  <Ionicons name="flash" size={12} color="#B58300" />
                  <Text style={styles.xpPillText}>+{pendingAssignment.xpReward} XP</Text>
                </View>
              </View>

              <Text style={styles.asgTitle}>{pendingAssignment.title}</Text>
              <Text style={styles.asgDesc} numberOfLines={2}>
                {pendingAssignment.description}
              </Text>

              <View style={styles.asgFooter}>
                <Text style={styles.asgMeta}>From {pendingAssignment.teacherName}</Text>
                <Text style={styles.asgDue}>Due: {pendingAssignment.dueDate}</Text>
              </View>
            </Pressable>
          </View>
        )}

        {/* ================= 5. UPCOMING TEACHER SESSION ================= */}
        {upcomingSession && (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text
                  style={[
                    styles.sectionTitle,
                    { fontSize: Typography.heading.fontSize * 0.9 * settings.textScaleMultiplier },
                  ]}
                >
                  Upcoming Session 👩‍🏫
                </Text>
                <Text style={styles.sectionSubtitle}>1-on-1 sensory-safe consultation</Text>
              </View>
            </View>

            <SessionCard
              session={upcomingSession}
              onJoin={() => router.push(`/(student)/sessions/call/${upcomingSession.id}` as any)}
              onCancel={() => {
                showInfo('Session management', 'You can view sessions in your Teacher consultations.');
                router.push('/(student)/teachers');
              }}
            />
          </View>
        )}

        {/* ================= 6. TEACHER DISCOVERY SHORTCUT ================= */}
        <View style={styles.teacherDiscoveryCard}>
          <View style={styles.teacherDiscTop}>
            <View style={styles.teacherIconCircle}>
              <Ionicons name="people" size={24} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.teacherDiscTitle}>Find a Verified Teacher</Text>
              <Text style={styles.teacherDiscSub}>
                Book patient 1-on-1 consultations with neurodiversity & special education specialists.
              </Text>
            </View>
          </View>

          {featuredTeachers.length > 0 && (
            <View style={styles.teacherAvatarsRow}>
              {featuredTeachers.map((t) => (
                <View key={t.id} style={styles.teacherMiniChip}>
                  <Text style={{ fontSize: 18, marginRight: 6 }}>{t.avatar}</Text>
                  <Text style={styles.teacherMiniName} numberOfLines={1}>
                    {t.name.split(',')[0]}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <Pressable
            onPress={() => router.push('/(student)/teachers')}
            style={styles.exploreTeachersBtn}
            accessibilityRole="button"
            accessibilityLabel="Explore verified teachers"
          >
            <Text style={styles.exploreTeachersText}>EXPLORE EDUCATORS & BOOK →</Text>
          </Pressable>
        </View>

        {/* ================= 7. CONTEXTUAL AI ASSISTANT ================= */}
        <Pressable
          onPress={() => router.push('/(student)/ai/assistant')}
          style={styles.aiHelperBar}
          accessibilityRole="button"
          accessibilityLabel="Open Lumina AI Learning Companion"
        >
          <View style={styles.aiIconCircle}>
            <Ionicons name="sparkles" size={22} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.aiBarTitle}>Need help understanding something?</Text>
            <Text style={styles.aiBarSub}>Lumina AI explains concepts step-by-step with zero judgment</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
        </Pressable>

        {/* ================= 8. RECENT ACHIEVEMENT ================= */}
        {recentAchievement && (
          <Pressable
            onPress={() => router.push('/(student)/progress')}
            style={styles.achievementCard}
            accessibilityRole="button"
            accessibilityLabel="View achievements in Progress tab"
          >
            <View style={styles.achieveIconBox}>
              <Text style={{ fontSize: 32 }}>{recentAchievement.icon}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <View style={styles.achieveHeaderRow}>
                <Text style={styles.achieveBadgeTag}>RECENT ACHIEVEMENT 🏆</Text>
                <Text style={styles.viewProgressLink}>Progress →</Text>
              </View>
              <Text style={styles.achieveTitle}>{recentAchievement.title}</Text>
              <Text style={styles.achieveDesc}>{recentAchievement.description}</Text>
            </View>
          </Pressable>
        )}
      </ScrollView>

      {/* "Why This?" Explanation Modal */}
      {activeRec && (
        <ConfirmationModal
          visible={whyThisModalVisible}
          title="Why was this recommended?"
          message={activeRec.reason}
          confirmLabel="Got it!"
          cancelLabel="Close"
          icon="sparkles"
          iconColor={Colors.teal}
          onConfirm={() => setWhyThisModalVisible(false)}
          onCancel={() => setWhyThisModalVisible(false)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F7',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  continueCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 2,
    borderColor: '#D4EFC3',
    marginBottom: 16,
    ...Shadows.card,
  },
  continueTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  continuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  continuePillText: {
    ...Typography.small,
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  continueSubject: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  continueTitle: {
    ...Typography.heading,
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  continueDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  recCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 2,
    borderColor: '#BFEFEB',
    marginBottom: 16,
    ...Shadows.card,
  },
  recHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  recTag: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recTagText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.tealDark,
    letterSpacing: 0.5,
    fontSize: 10,
  },
  whyThisText: {
    ...Typography.small,
    color: Colors.tealDark,
    fontWeight: '700',
  },
  recTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  recReason: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 12,
  },
  recActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  askAiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.tealLight,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: '#A1E6DE',
  },
  askAiText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.tealDark,
    marginLeft: 6,
  },
  sectionWrap: {
    marginBottom: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    ...Typography.title,
    color: Colors.textPrimary,
  },
  sectionSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  viewAllText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.blueDark,
  },
  asgPreviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  asgTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8D9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  xpPillText: {
    ...Typography.small,
    fontWeight: '800',
    color: '#8A6200',
    marginLeft: 3,
    fontSize: 11,
  },
  asgTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  asgDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 10,
  },
  asgFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  asgMeta: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  asgDue: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 11,
  },
  teacherDiscoveryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  teacherDiscTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  teacherIconCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.blueDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teacherDiscTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  teacherDiscSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginTop: 2,
  },
  teacherAvatarsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  teacherMiniChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  teacherMiniName: {
    ...Typography.small,
    fontWeight: '700',
    color: Colors.textPrimary,
    fontSize: 11,
  },
  exploreTeachersBtn: {
    backgroundColor: '#EAF6FF',
    borderWidth: 1.5,
    borderColor: '#BADEF9',
    paddingVertical: 10,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exploreTeachersText: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.blueDark,
  },
  aiHelperBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.subtle,
  },
  aiIconCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiBarTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  aiBarSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  achievementCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFDF0',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#FFEBA3',
    marginBottom: 16,
    ...Shadows.subtle,
  },
  achieveIconBox: {
    width: 52,
    height: 52,
    borderRadius: Radius.full,
    backgroundColor: '#FFF4C2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  achieveHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  achieveBadgeTag: {
    ...Typography.small,
    fontSize: 9,
    fontWeight: '800',
    color: '#8A6200',
    letterSpacing: 0.5,
  },
  viewProgressLink: {
    ...Typography.small,
    fontSize: 10,
    fontWeight: '700',
    color: Colors.blueDark,
  },
  achieveTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  achieveDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginTop: 2,
  },
});
