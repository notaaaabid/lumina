import React, { useState, useEffect } from 'react';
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
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Chart } from '../../../components/common/Chart';
import { AchievementBadge } from '../../../components/learning/AchievementBadge';
import { ProgressBar } from '../../../components/learning/ProgressBar';
import { ConfirmationModal } from '../../../components/common/ConfirmationModal';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import {
  learningService,
  INITIAL_SUBJECTS,
  INITIAL_ACHIEVEMENTS,
} from '../../../services/learning/learningService';
import { Subject, Achievement, AIRecommendation } from '../../../types';

export default function StudentProgressScreen() {
  const { studentProfile } = useAuth();
  const { settings } = useAccessibility();

  const [subjects, setSubjects] = useState<Subject[]>(INITIAL_SUBJECTS);
  const [achievements, setAchievements] = useState<Achievement[]>(INITIAL_ACHIEVEMENTS);
  const [selectedAchievement, setSelectedAchievement] = useState<Achievement | null>(null);
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);

  useEffect(() => {
    learningService.getSubjects().then(setSubjects);
    learningService.getAchievements().then(setAchievements);
    learningService.getRecommendations().then(setRecommendations);
  }, []);

  const overallProgressPercent = Math.round(
    subjects.reduce((sum, s) => sum + s.progressPercent, 0) / (subjects.length || 1)
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Progress & Growth"
        subtitle="Your calm, steady achievements"
        showNotificationBell
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ================= 1. OVERALL MASTERY BANNER ================= */}
        <View style={styles.overallCard}>
          <View style={styles.overallTop}>
            <View>
              <Text style={styles.overallLabel}>OVERALL CURRICULUM</Text>
              <Text
                style={[
                  styles.overallVal,
                  { fontSize: Typography.heading.fontSize * 1.1 * settings.textScaleMultiplier },
                ]}
              >
                {overallProgressPercent}% Mastered
              </Text>
            </View>
            <View style={styles.overallIconCircle}>
              <Ionicons name="trophy" size={28} color="#B58300" />
            </View>
          </View>

          <ProgressBar progressPercent={overallProgressPercent} color={Colors.primary} height={10} />

          <View style={styles.overallMetaRow}>
            <Text style={styles.overallMetaText}>
              {studentProfile?.completedActivitiesCount || 28} Total Lessons Completed
            </Text>
            <Text style={styles.overallMetaText}>
              Level: {studentProfile?.learningLevel || 'INTERMEDIATE'}
            </Text>
          </View>
        </View>

        {/* ================= 2. ACTIVITY STATS ================= */}
        <View style={styles.summaryGrid}>
          <View style={styles.statBox}>
            <View style={[styles.statIcon, { backgroundColor: '#FFF4E8' }]}>
              <Ionicons name="flame" size={22} color="#FF7A00" />
            </View>
            <Text style={styles.statVal}>{studentProfile?.streakCount || 5} Days</Text>
            <Text style={styles.statLabel}>Calm Streak</Text>
          </View>

          <View style={styles.statBox}>
            <View style={[styles.statIcon, { backgroundColor: '#FFF9E5' }]}>
              <Ionicons name="flash" size={22} color="#FFB800" />
            </View>
            <Text style={styles.statVal}>{studentProfile?.totalXP || 420}</Text>
            <Text style={styles.statLabel}>Total XP</Text>
          </View>

          <View style={styles.statBox}>
            <View style={[styles.statIcon, { backgroundColor: '#EAF6FF' }]}>
              <Ionicons name="time" size={22} color={Colors.blue} />
            </View>
            <Text style={styles.statVal}>{studentProfile?.dailyGoalMinutes || 15}m</Text>
            <Text style={styles.statLabel}>Daily Goal</Text>
          </View>

          <View style={styles.statBox}>
            <View style={[styles.statIcon, { backgroundColor: '#EDF8E9' }]}>
              <Ionicons name="sparkles" size={22} color={Colors.primaryDark} />
            </View>
            <Text style={styles.statVal}>94%</Text>
            <Text style={styles.statLabel}>Accuracy</Text>
          </View>
        </View>

        {/* ================= 3. WEEKLY ACTIVITY CHART ================= */}
        <Chart />

        {/* ================= 4. SUBJECT-WISE BREAKDOWN ================= */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
            ]}
          >
            Subject Progress 📊
          </Text>
          <Text style={styles.sectionSubtitle}>Tap any subject to explore its stepping stones</Text>
        </View>

        {subjects.map((sub) => (
          <Pressable
            key={sub.id}
            onPress={() => router.push('/(student)/learn')}
            style={styles.subjectRowCard}
          >
            <View style={styles.subRowTop}>
              <View style={[styles.subIcon, { backgroundColor: sub.color }]}>
                <Ionicons name={sub.icon as any} size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.subName}>{sub.name}</Text>
                <Text style={styles.subDetails}>
                  {sub.completedLessons} of {sub.totalLessons} lessons finished • Level {sub.currentLevel}
                </Text>
              </View>
              <Text style={[styles.subPercent, { color: sub.darkColor }]}>
                {sub.progressPercent}%
              </Text>
            </View>

            <ProgressBar
              progressPercent={sub.progressPercent}
              color={sub.color}
              height={8}
              style={{ marginTop: 10 }}
            />
          </Pressable>
        ))}

        {/* ================= 5. ASSESSMENT PERFORMANCE ================= */}
        <View style={styles.assessmentCard}>
          <View style={styles.assessmentHeader}>
            <Ionicons name="ribbon" size={24} color={Colors.purple} style={{ marginRight: 8 }} />
            <Text style={styles.assessmentTitle}>Diagnostic Calibrated Mastery</Text>
          </View>
          <Text style={styles.assessmentDesc}>
            Based on your gentle assessment, your profile is calibrated at{' '}
            <Text style={{ fontWeight: '800', color: Colors.purple }}>
              {studentProfile?.learningLevel || 'INTERMEDIATE'} Level
            </Text>
            .
          </Text>
          <View style={styles.strengthTagsRow}>
            <View style={styles.tagPill}>
              <Text style={styles.tagPillText}>Visual Counting 🌟</Text>
            </View>
            <View style={styles.tagPill}>
              <Text style={styles.tagPillText}>Pattern Pairs 🧩</Text>
            </View>
            <View style={styles.tagPill}>
              <Text style={styles.tagPillText}>Emotion Recognition ❤️</Text>
            </View>
          </View>
        </View>

        {/* ================= 6. ACHIEVEMENTS & BADGES ================= */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
            ]}
          >
            Achievements & Badges 🏆
          </Text>
          <Text style={styles.sectionSubtitle}>Tap a badge to view unlock details</Text>
        </View>

        <View style={styles.achievementsWrap}>
          {achievements.map((ach) => (
            <Pressable key={ach.id} onPress={() => setSelectedAchievement(ach)}>
              <AchievementBadge achievement={ach} />
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {/* Achievement Detail Modal */}
      {selectedAchievement && (
        <ConfirmationModal
          visible={!!selectedAchievement}
          title={selectedAchievement.title}
          message={`${selectedAchievement.description}\n\nStatus: ${
            selectedAchievement.unlocked ? 'Unlocked! 🎉' : 'In Progress'
          } (${selectedAchievement.currentCount}/${selectedAchievement.totalNeeded})`}
          confirmLabel="Awesome!"
          cancelLabel="Close"
          icon="trophy"
          iconColor={selectedAchievement.unlocked ? '#FFB800' : Colors.textMuted}
          onConfirm={() => setSelectedAchievement(null)}
          onCancel={() => setSelectedAchievement(null)}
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
    padding: 16,
    paddingBottom: 40,
  },
  overallCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 16,
    ...Shadows.card,
  },
  overallTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  overallLabel: {
    ...Typography.small,
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
  },
  overallVal: {
    ...Typography.heading,
    color: Colors.textPrimary,
  },
  overallIconCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: '#FFF9E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overallMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  overallMetaText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 10,
    alignItems: 'center',
    marginHorizontal: 4,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statVal: {
    ...Typography.subtitle,
    fontSize: 13,
    color: Colors.textPrimary,
    fontWeight: '800',
  },
  statLabel: {
    ...Typography.small,
    fontSize: 9,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionHeader: {
    marginTop: 12,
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
  subjectRowCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 10,
    ...Shadows.subtle,
  },
  subRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  subIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  subName: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    fontSize: 14,
  },
  subDetails: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  subPercent: {
    ...Typography.subtitle,
    fontWeight: '800',
    fontSize: 14,
  },
  assessmentCard: {
    backgroundColor: '#FAF5FF',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E9D8FD',
    marginTop: 10,
    marginBottom: 16,
  },
  assessmentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  assessmentTitle: {
    ...Typography.subtitle,
    color: Colors.purple,
    fontWeight: '800',
  },
  assessmentDesc: {
    ...Typography.body,
    color: Colors.textPrimary,
    lineHeight: 20,
    marginBottom: 10,
  },
  strengthTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#E9D8FD',
  },
  tagPillText: {
    ...Typography.small,
    color: Colors.purple,
    fontSize: 11,
    fontWeight: '700',
  },
  achievementsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 20,
  },
});
