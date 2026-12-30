import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { LearningPathNode } from '../../../components/learning/LearningPathNode';
import { ProgressBar } from '../../../components/learning/ProgressBar';
import { HighlightText } from '../../../components/common/HighlightText';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import {
  learningService,
  INITIAL_SUBJECTS,
  LevelProgressionState,
} from '../../../services/learning/learningService';
import { contentService } from '../../../services/learning/contentService';
import {
  Subject,
  SubjectId,
  LearningLevel,
  LearningPathNode as PathNodeType,
  ActiveLessonProgress,
} from '../../../types';

const SUBJECT_PASTELS: Record<SubjectId, { cardBg: string; pill: string; text: string }> = {
  math: { cardBg: Colors.skyLight, pill: Colors.sky, text: Colors.skyDark },
  english: { cardBg: Colors.lavenderLight, pill: Colors.lavender, text: Colors.lavenderDark },
  general: { cardBg: Colors.butterLight, pill: Colors.butter, text: Colors.butterDark },
  lifeskills: { cardBg: Colors.peachLight, pill: Colors.peach, text: Colors.peachDark },
};

const SUBJECT_TAG_NAMES: Record<SubjectId, string> = {
  math: 'Mathematics',
  english: 'English',
  general: 'General Knowledge',
  lifeskills: 'Life Skills',
};

const LEVEL_BADGE_COLORS: Record<LearningLevel, { bg: string; text: string }> = {
  BEGINNER: { bg: Colors.mintLight, text: Colors.mintDark },
  INTERMEDIATE: { bg: Colors.skyLight, text: Colors.skyDark },
  ADVANCED: { bg: Colors.lavenderLight, text: Colors.lavenderDark },
};

function formatLevel(level?: LearningLevel): string {
  if (!level) return 'Beginner';
  return level.charAt(0) + level.slice(1).toLowerCase();
}

export default function StudentLearnScreen() {
  const { subject: subjectParam } = useLocalSearchParams<{ subject?: SubjectId }>();
  const { user, studentProfile } = useAuth();
  const { settings } = useAccessibility();

  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>(subjectParam || 'math');
  const [subjects, setSubjects] = useState<Subject[]>(INITIAL_SUBJECTS);
  const [currentSubject, setCurrentSubject] = useState<Subject>(INITIAL_SUBJECTS[0]);
  const [nodes, setNodes] = useState<PathNodeType[]>([]);
  const [bonusNodes, setBonusNodes] = useState<PathNodeType[]>([]);
  const [archivedNodes, setArchivedNodes] = useState<PathNodeType[]>([]);
  const [recentLesson, setRecentLesson] = useState<ActiveLessonProgress | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [hasNewContentBanner, setHasNewContentBanner] = useState(false);
  const isScreenOpenRef = useRef(false);
  const [progression, setProgression] = useState<LevelProgressionState>({
    currentLevel:
      studentProfile?.onboardingAssessmentResult?.recommendedLevel ||
      studentProfile?.learningLevel ||
      'BEGINNER',
    unlockedLevels: studentProfile?.unlockedLevels || [
      studentProfile?.learningLevel || 'BEGINNER',
    ],
    completedLevels: studentProfile?.completedLevels || [],
    journeyCompleted: Boolean(studentProfile?.learningJourneyCompleted),
    subjectCompletion: {
      math: { completed: 0, total: 0 },
      english: { completed: 0, total: 0 },
      general: { completed: 0, total: 0 },
      lifeskills: { completed: 0, total: 0 },
    },
  });

  useEffect(() => {
    let active = true;
    if (subjectParam && ['math', 'english', 'general', 'lifeskills'].includes(subjectParam)) {
      Promise.resolve().then(() => {
        if (active) setSelectedSubjectId(subjectParam);
      });
      learningService.recordSubjectOpened(user?.id, subjectParam).catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [subjectParam, user?.id]);

  const loadData = useCallback(
    async (subId: SubjectId) => {
      const progState = await learningService.getLevelProgression(user?.id);
      const [subList, sub, nodeList, bonusList, archivedList, recent] = await Promise.all([
        learningService.getSubjects(user?.id),
        learningService.getSubjectById(subId, user?.id),
        learningService.getPathNodesForSubject(subId, user?.id, progState.currentLevel),
        learningService.getBonusNodesForSubject(subId, user?.id),
        learningService.getArchivedCompletedNodesForSubject(subId, user?.id),
        learningService.getMostRecentLesson(user?.id),
      ]);

      setProgression(progState);
      setSubjects(subList);
      if (sub) setCurrentSubject(sub);
      setNodes(nodeList);
      setBonusNodes(bonusList);
      setArchivedNodes(archivedList);
      setRecentLesson(recent);
    },
    [user?.id]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadData(selectedSubjectId);
    });
    return () => {
      active = false;
    };
  }, [selectedSubjectId, loadData]);

  useEffect(() => {
    const unsubscribe = contentService.subscribe((event) => {
      if (event.changed) {
        setHasNewContentBanner(false);
        void loadData(selectedSubjectId);
      }
    });
    return unsubscribe;
  }, [selectedSubjectId, loadData]);

  useFocusEffect(
    useCallback(() => {
      isScreenOpenRef.current = true;
      setHasNewContentBanner(false);
      void loadData(selectedSubjectId);
      return () => {
        isScreenOpenRef.current = false;
      };
    }, [selectedSubjectId, loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    setHasNewContentBanner(false);
    await contentService.syncIfNeeded('pull_to_refresh', {
      bypassThrottle: true,
      userId: user?.id,
    });
    await loadData(selectedSubjectId);
    setRefreshing(false);
  };

  const handleApplyNewContent = async () => {
    setHasNewContentBanner(false);
    await loadData(selectedSubjectId);
  };

  const handleNodePress = (node: PathNodeType) => {
    if (node.isArchived && !contentService.getLessonSync(node.lessonId)) {
      return;
    }
    router.push(`/(student)/lesson/${node.lessonId}` as any);
  };

  const activeLevel = progression.currentLevel;
  const levelBadgeStyle = LEVEL_BADGE_COLORS[activeLevel] || LEVEL_BADGE_COLORS.BEGINNER;
  const activePastel = SUBJECT_PASTELS[currentSubject.id] || SUBJECT_PASTELS.math;
  const currentSubjectLevelProgress = progression.subjectCompletion[currentSubject.id] || {
    completed: 0,
    total: 10,
  };
  const activeLevelSubjectPercent = Math.round(
    (currentSubjectLevelProgress.completed / Math.max(1, currentSubjectLevelProgress.total)) * 100
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Learn"
        titleBadge={
          <View
            accessibilityLabel={`Current learning level: ${formatLevel(activeLevel)}`}
            style={[styles.headerLevelBadge, { backgroundColor: levelBadgeStyle.bg }]}
          >
            <Text style={[styles.headerLevelBadgeText, { color: levelBadgeStyle.text }]}>
              {formatLevel(activeLevel)}
            </Text>
          </View>
        }
        subtitle="Complete all four subjects in your current level to unlock the next"
        showNotificationBell
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.ink} />
        }
      >
        {hasNewContentBanner ? (
          <View style={styles.newContentBanner} accessibilityLiveRegion="polite">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Ionicons name="sparkles-outline" size={16} color={Colors.ink} />
              <Text style={styles.newContentBannerText}>New lessons available</Text>
            </View>
            <Pressable
              onPress={handleApplyNewContent}
              accessibilityRole="button"
              accessibilityLabel="Refresh new lessons"
              style={styles.newContentRefreshBtn}
            >
              <Text style={styles.newContentRefreshText}>Refresh</Text>
            </Pressable>
          </View>
        ) : null}

        <HighlightText
          prefix="Your learning "
          highlight="paths"
          highlightColor={Colors.mint}
          fontSize={26}
          style={{ marginBottom: 14 }}
        />

        {/* Completed Learning Journey Banner when Advanced is cleared across all 4 subjects */}
        {progression.journeyCompleted ? (
          <View style={styles.journeyCompleteCard}>
            <View style={styles.journeyIconCircle}>
              <Ionicons name="trophy" size={24} color={Colors.butterDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.journeyTitle}>Learning Journey Completed!</Text>
              <Text style={styles.journeySub}>
                You completed Beginner, Intermediate, and Advanced across all four subjects. You can revisit any lesson below anytime.
              </Text>
            </View>
          </View>
        ) : null}

        {/* 1. Recently Opened / Active Lesson — Never uses dummy lessons */}
        {recentLesson ? (
          <View style={[styles.continueCard, { backgroundColor: Colors.orchidLight }]}>
            <View style={styles.continueTopRow}>
              <View style={styles.continueTag}>
                <Text style={styles.continueTagText}>
                  {recentLesson.status === 'COMPLETED' ? 'RECENTLY COMPLETED' : 'RECENTLY OPENED'}
                </Text>
              </View>
              <View style={styles.recentBadgesRow}>
                <Text style={styles.continueSubjectTag}>
                  {SUBJECT_TAG_NAMES[recentLesson.subjectId]}
                </Text>
                <View style={styles.recentLevelBadge}>
                  <Text style={styles.recentLevelText}>
                    {formatLevel(recentLesson.level || activeLevel)}
                  </Text>
                </View>
              </View>
            </View>

            <Text
              style={[
                styles.continueTitle,
                { fontSize: Math.round(20 * settings.textScaleMultiplier) },
              ]}
            >
              {recentLesson.title}
            </Text>

            <View style={styles.recentProgressRow}>
              <View style={{ flex: 1 }}>
                <ProgressBar
                  progressPercent={recentLesson.progressPercent}
                  color={Colors.ink}
                  height={7}
                />
              </View>
              <Text style={styles.recentProgressText}>{recentLesson.progressPercent}%</Text>
            </View>

            <Pressable
              onPress={() => router.push(`/(student)/lesson/${recentLesson.lessonId}` as any)}
              style={styles.resumePillBtn}
              accessibilityRole="button"
              accessibilityLabel={`Continue Learning: ${recentLesson.title}`}
            >
              <Text style={styles.resumePillText}>Continue Learning</Text>
              <View style={styles.resumeArrowCircle}>
                <Ionicons name="arrow-forward" size={14} color={Colors.ink} />
              </View>
            </Pressable>
          </View>
        ) : (
          <View style={styles.firstTimeCard}>
            <View style={styles.firstTimeIcon}>
              <Ionicons name="book-outline" size={20} color={Colors.lavenderDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.firstTimeTitle}>Start your first {formatLevel(activeLevel)} lesson</Text>
              <Text style={styles.firstTimeSub}>
                Select any subject below and tap lesson 1 to begin learning step by step.
              </Text>
            </View>
          </View>
        )}

        {/* 2. Your Subjects Selector */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
            ]}
          >
            Your Subjects
          </Text>
          <Text style={styles.sectionSubtitle}>
            Clear all lessons in each subject at {formatLevel(activeLevel)} level to advance
          </Text>
        </View>

        <View style={styles.subjectsGrid}>
          {subjects.map((sub) => {
            const isSelected = sub.id === selectedSubjectId;
            const pastel = SUBJECT_PASTELS[sub.id] || SUBJECT_PASTELS.math;
            const comp = progression.subjectCompletion[sub.id] || { completed: 0, total: 0 };
            const isSubjectLevelCleared =
              comp.total > 0 && comp.completed >= comp.total;
            return (
              <Pressable
                key={sub.id}
                onPress={async () => {
                  await learningService.recordSubjectOpened(user?.id, sub.id);
                  setSelectedSubjectId(sub.id);
                }}
                style={[
                  styles.subjectCard,
                  { backgroundColor: pastel.cardBg },
                  isSelected && styles.subjectCardSelected,
                ]}
              >
                <View style={styles.subTopRow}>
                  <View style={styles.subIconCircle}>
                    <Ionicons name={sub.icon as any} size={18} color={Colors.ink} />
                  </View>
                  {isSelected ? (
                    <View style={styles.selectedDot}>
                      <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                    </View>
                  ) : isSubjectLevelCleared ? (
                    <View style={[styles.selectedDot, { backgroundColor: Colors.primary }]}>
                      <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>

                <Text style={styles.subCardName} numberOfLines={1}>
                  {sub.name}
                </Text>
                <Text style={styles.subCardProgress}>
                  {comp.completed}/{comp.total} lessons cleared
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* 3. Active Subject Banner (Scoped to current active level) */}
        <View style={styles.subjectBanner}>
          <View style={styles.bannerTop}>
            <View style={[styles.subjectIcon, { backgroundColor: activePastel.cardBg }]}>
              <Ionicons name={currentSubject.icon as any} size={24} color={Colors.ink} />
            </View>
            <View style={styles.bannerInfo}>
              <Text
                style={[
                  styles.subjectTitle,
                  { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
                ]}
              >
                {currentSubject.name}
              </Text>
              <Text style={styles.subjectTagline}>{currentSubject.tagline}</Text>
            </View>
          </View>

          <View style={styles.progressRow}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <ProgressBar
                progressPercent={activeLevelSubjectPercent}
                color={activePastel.pill}
                height={8}
                showThumb
              />
            </View>
            <Text style={styles.progressPercentText}>
              {currentSubjectLevelProgress.completed}/{currentSubjectLevelProgress.total}
            </Text>
          </View>
        </View>

        {/* 4. Current Level Path Lessons (Dynamic active count) */}
        <View style={styles.unitHeader}>
          <View style={styles.unitPill}>
            <Text style={styles.unitText}>
              {activeLevel} • {currentSubject.name.toUpperCase()} ({nodes.length}{' '}
              {nodes.length === 1 ? 'LESSON' : 'LESSONS'})
            </Text>
          </View>
          <Text style={styles.unitDesc}>
            Complete all {nodes.length} {formatLevel(activeLevel)}{' '}
            {nodes.length === 1 ? 'lesson' : 'lessons'} in every subject to unlock the next level.
          </Text>
        </View>

        <View style={styles.nodesList}>
          {nodes.map((node, index) => (
            <LearningPathNode
              key={node.id}
              node={node}
              subjectColor={currentSubject.color}
              darkColor={currentSubject.darkColor}
              onPress={() => handleNodePress(node)}
              isLast={index === nodes.length - 1}
            />
          ))}
        </View>

        {/* Optional Bonus Lessons added to levels the student has already completed */}
        {bonusNodes.length > 0 ? (
          <View style={styles.extraSection}>
            <View style={styles.unitHeader}>
              <View style={[styles.unitPill, { backgroundColor: Colors.butterLight }]}>
                <Text style={styles.unitText}>
                  OPTIONAL BONUS LESSONS ({bonusNodes.length})
                </Text>
              </View>
              <Text style={styles.unitDesc}>
                New lessons added to levels you have already completed. Try them anytime for extra practice!
              </Text>
            </View>
            <View style={styles.nodesList}>
              {bonusNodes.map((node, index) => (
                <LearningPathNode
                  key={`bonus_${node.id}`}
                  node={node}
                  subjectColor={currentSubject.color}
                  darkColor={currentSubject.darkColor}
                  onPress={() => handleNodePress(node)}
                  isLast={index === bonusNodes.length - 1}
                />
              ))}
            </View>
          </View>
        ) : null}

        {/* Completed archived lessons kept viewable in history */}
        {archivedNodes.length > 0 ? (
          <View style={styles.extraSection}>
            <View style={styles.unitHeader}>
              <View style={[styles.unitPill, { backgroundColor: Colors.surfaceMuted }]}>
                <Text style={styles.unitText}>
                  COMPLETED HISTORY ({archivedNodes.length})
                </Text>
              </View>
              <Text style={styles.unitDesc}>
                Previously completed lessons that are archived can still be opened and reviewed here.
              </Text>
            </View>
            <View style={styles.nodesList}>
              {archivedNodes.map((node, index) => (
                <LearningPathNode
                  key={`archived_${node.id}`}
                  node={node}
                  subjectColor={currentSubject.color}
                  darkColor={currentSubject.darkColor}
                  onPress={() => handleNodePress(node)}
                  isLast={index === archivedNodes.length - 1}
                />
              ))}
            </View>
          </View>
        ) : null}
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
  newContentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.lavenderLight,
    borderRadius: Radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
    gap: 10,
  },
  newContentBannerText: {
    ...Typography.caption,
    color: Colors.ink,
    fontWeight: '700',
  },
  newContentRefreshBtn: {
    backgroundColor: Colors.ink,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  newContentRefreshText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  extraSection: {
    marginTop: 18,
  },
  headerLevelBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: 'rgba(20,20,24,0.08)',
  },
  headerLevelBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  journeyCompleteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.butterLight,
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.butter,
    marginBottom: 16,
    gap: 12,
  },
  journeyIconCircle: {
    width: 46,
    height: 46,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  journeyTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
    fontWeight: '800',
  },
  journeySub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  continueCard: {
    borderRadius: Radius.xxl,
    padding: 18,
    marginBottom: 20,
    ...Shadows.card,
  },
  continueTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  continueTag: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  continueTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: 0.4,
  },
  recentBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  continueSubjectTag: {
    ...Typography.caption,
    color: Colors.ink,
    fontWeight: '700',
  },
  recentLevelBadge: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  recentLevelText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.ink,
  },
  continueTitle: {
    fontWeight: '800',
    color: Colors.ink,
    marginBottom: 10,
  },
  recentProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  recentProgressText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.ink,
    minWidth: 36,
    textAlign: 'right',
  },
  resumePillBtn: {
    alignSelf: 'flex-start',
    height: 44,
    backgroundColor: Colors.ink,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 18,
    paddingRight: 5,
    gap: 10,
  },
  resumePillText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  resumeArrowCircle: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  firstTimeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 18,
    gap: 12,
    ...Shadows.subtle,
  },
  firstTimeIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.lavenderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  firstTimeTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  firstTimeSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionHeader: {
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
  subjectsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  subjectCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(20,20,24,0.06)',
    ...Shadows.subtle,
  },
  subjectCardSelected: {
    borderColor: Colors.ink,
    borderWidth: 2,
  },
  subTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  subIconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedDot: {
    width: 22,
    height: 22,
    borderRadius: Radius.full,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subCardName: {
    ...Typography.subtitle,
    color: Colors.ink,
    fontSize: 14,
  },
  subCardProgress: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  subjectBanner: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.card,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  subjectIcon: {
    width: 48,
    height: 48,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  bannerInfo: {
    flex: 1,
  },
  subjectTitle: {
    ...Typography.title,
    color: Colors.ink,
  },
  subjectTagline: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressPercentText: {
    ...Typography.subtitle,
    fontWeight: '800',
    color: Colors.ink,
  },
  unitHeader: {
    alignItems: 'center',
    marginVertical: 8,
  },
  unitPill: {
    backgroundColor: Colors.lavenderLight,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: Radius.full,
    marginBottom: 6,
  },
  unitText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.lavenderDark,
    letterSpacing: 0.4,
    fontSize: 10,
  },
  unitDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
  },
  nodesList: {
    alignItems: 'center',
    marginVertical: 10,
  },
});
