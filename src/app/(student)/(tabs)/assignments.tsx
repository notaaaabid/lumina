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
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { FilterChips } from '../../../components/navigation/FilterChips';
import { EmptyState } from '../../../components/common/EmptyState';
import { ProgressBar } from '../../../components/learning/ProgressBar';
import { HighlightText } from '../../../components/common/HighlightText';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { assignmentService, isAssignmentVerifiedCompleted } from '../../../services/assignments/assignmentService';
import { XP_REWARD_RULES } from '../../../services/rewards/xpService';
import { StudentAssignment } from '../../../types';

export default function StudentAssignmentsScreen() {
  const { user } = useAuth();
  const { settings } = useAccessibility();

  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<'ALL' | 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAssignments = async () => {
    try {
      const data = await assignmentService.getAssignments(user?.id);
      setAssignments(data);
    } catch {
      setAssignments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssignments();
  }, [user?.id]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAssignments();
    setRefreshing(false);
  };

  const filterOptions = [
    { id: 'ALL', label: `All (${assignments.length})` },
    {
      id: 'PENDING',
      label: `Pending (${assignments.filter((a) => a.status === 'ASSIGNED').length})`,
    },
    {
      id: 'IN_PROGRESS',
      label: `In Progress (${assignments.filter((a) => a.status === 'IN_PROGRESS').length})`,
    },
    {
      id: 'COMPLETED',
      label: `Completed (${
        assignments.filter((a) => a.status === 'COMPLETED' || a.status === 'REVIEWED' || a.status === 'SUBMITTED').length
      })`,
    },
  ];

  const filtered = assignments.filter((a) => {
    if (selectedFilter === 'ALL') return true;
    if (selectedFilter === 'PENDING') return a.status === 'ASSIGNED';
    if (selectedFilter === 'IN_PROGRESS') return a.status === 'IN_PROGRESS';
    if (selectedFilter === 'COMPLETED') {
      return a.status === 'COMPLETED' || a.status === 'REVIEWED' || a.status === 'SUBMITTED';
    }
    return true;
  });

  const getSubjectPastel = (subId: string) => {
    switch (subId) {
      case 'math':
        return { bg: Colors.skyLight, text: Colors.skyDark, bar: Colors.sky };
      case 'english':
        return { bg: Colors.lavenderLight, text: Colors.lavenderDark, bar: Colors.lavender };
      case 'lifeskills':
        return { bg: Colors.peachLight, text: Colors.peachDark, bar: Colors.peach };
      case 'general':
      default:
        return { bg: Colors.butterLight, text: Colors.butterDark, bar: Colors.butter };
    }
  };

  const getProgressPercentage = (status: StudentAssignment['status']) => {
    switch (status) {
      case 'COMPLETED':
      case 'REVIEWED':
        return 100;
      case 'SUBMITTED':
        return 90;
      case 'IN_PROGRESS':
        return 50;
      case 'ASSIGNED':
      default:
        return 10;
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Assignments"
        subtitle="Tasks and practice curated by your educators"
        showNotificationBell
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.ink} />
        }
      >
        <HighlightText
          prefix="Your "
          highlight="assignments"
          highlightColor={Colors.butter}
          fontSize={26}
          style={{ marginBottom: 10 }}
        />

        <FilterChips
          options={filterOptions}
          selectedId={selectedFilter}
          onSelect={(id) => setSelectedFilter(id as any)}
          style={{ paddingHorizontal: 0, marginBottom: 12 }}
        />

        {/* Assignments List (Practice banner removed per requirement) */}

        {filtered.length === 0 ? (
          <EmptyState
            title={
              loading
                ? 'Loading assignments...'
                : assignments.length === 0
                ? 'No assignments yet'
                : 'No assignments in this list'
            }
            message={
              loading
                ? 'Retrieving tasks assigned by your educators...'
                : assignments.length === 0
                ? 'Assignments from your teacher or admin will appear here once assigned.'
                : 'Try switching filters or check back after new tasks are assigned.'
            }
          />
        ) : (
          filtered.map((item) => {
            const pastel = getSubjectPastel(item.subjectId);
            const progress = getProgressPercentage(item.status);
            const isVerified = isAssignmentVerifiedCompleted(item);
            const isPendingVerification =
              item.status === 'SUBMITTED' ||
              item.status === 'REVIEWED' ||
              (item.status === 'COMPLETED' && !item.adminVerified);
            const isFinished = isVerified || isPendingVerification;

            return (
              <Pressable
                key={item.id}
                onPress={() => router.push(`/(student)/assignments/${item.id}` as any)}
                style={styles.card}
              >
                <View style={styles.cardHeaderRow}>
                  <View style={[styles.subjectPill, { backgroundColor: pastel.bg }]}>
                    <Text style={[styles.subjectPillText, { color: pastel.text }]}>
                      {item.subjectId.toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.headerRight}>
                    <StatusBadge
                      status={item.status}
                      customLabel={
                        isVerified
                          ? 'Verified'
                          : isPendingVerification
                          ? 'Pending Verification'
                          : item.status === 'REJECTED'
                          ? 'Needs Revision'
                          : undefined
                      }
                    />
                    <View style={styles.xpPill}>
                      <Ionicons name="flash" size={12} color={Colors.butterDark} />
                      <Text style={styles.xpText}>
                        +{item.xpReward || XP_REWARD_RULES.ASSIGNMENT_VERIFIED} XP
                      </Text>
                    </View>
                  </View>
                </View>

                <Text
                  style={[
                    styles.title,
                    { fontSize: Typography.title.fontSize * 0.9 * settings.textScaleMultiplier },
                  ]}
                >
                  {item.title}
                </Text>

                <Text style={styles.description} numberOfLines={2}>
                  {item.description}
                </Text>

                <View style={styles.progressSection}>
                  <View style={styles.progressLabelRow}>
                    <Text style={styles.progressLabel}>Progress</Text>
                    <Text style={styles.progressPercent}>{progress}%</Text>
                  </View>
                  <ProgressBar progressPercent={progress} color={pastel.bar} height={6} />
                </View>

                {item.teacherFeedbackNotes ? (
                  <View style={styles.feedbackSnippet}>
                    <Ionicons name="chatbubble-ellipses" size={14} color={Colors.lavenderDark} style={{ marginRight: 6 }} />
                    <Text style={styles.feedbackSnippetText} numberOfLines={1}>
                      Teacher Feedback: "{item.teacherFeedbackNotes}"
                    </Text>
                  </View>
                ) : null}

                <View style={styles.footerRow}>
                  <View style={styles.teacherMeta}>
                    <Ionicons name="person-circle-outline" size={18} color={Colors.textSecondary} />
                    <Text style={styles.teacherName}>{item.teacherName}</Text>
                  </View>

                  <View style={styles.dueDateBadge}>
                    <Ionicons name="calendar-outline" size={14} color={Colors.textMuted} style={{ marginRight: 4 }} />
                    <Text style={styles.dueDateText}>{item.dueDate}</Text>
                  </View>
                </View>

                <View style={styles.ctaRow}>
                  <Pressable
                    onPress={() => router.push(`/(student)/assignments/${item.id}` as any)}
                    style={[
                      styles.actionBtn,
                      isFinished ? styles.actionBtnOutline : styles.actionBtnPrimary,
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionBtnText,
                        isFinished && { color: Colors.ink },
                      ]}
                    >
                      {isVerified
                        ? 'Verified & Completed ✓'
                        : isPendingVerification
                        ? 'Awaiting Admin Verification'
                        : item.status === 'REJECTED'
                        ? 'Needs Revision →'
                        : item.status === 'IN_PROGRESS'
                        ? 'Continue Task →'
                        : 'Start Assignment →'}
                    </Text>
                  </Pressable>
                </View>
              </Pressable>
            );
          })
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.card,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  subjectPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  subjectPillText: {
    ...Typography.small,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.butterLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  xpText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.butterDark,
    marginLeft: 3,
    fontSize: 11,
  },
  title: {
    ...Typography.title,
    color: Colors.ink,
    marginBottom: 6,
  },
  description: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 12,
  },
  progressSection: {
    marginBottom: 12,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  progressLabel: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 11,
  },
  progressPercent: {
    ...Typography.small,
    color: Colors.ink,
    fontWeight: '800',
    fontSize: 11,
  },
  feedbackSnippet: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.lavenderLight,
    padding: 10,
    borderRadius: Radius.md,
    marginBottom: 12,
  },
  feedbackSnippetText: {
    ...Typography.small,
    color: Colors.lavenderDark,
    fontSize: 11,
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  teacherMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  teacherName: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginLeft: 6,
    fontWeight: '600',
  },
  dueDateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dueDateText: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 11,
  },
  ctaRow: {
    marginTop: 12,
  },
  actionBtn: {
    paddingVertical: 11,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnPrimary: {
    backgroundColor: Colors.ink,
  },
  actionBtnOutline: {
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionBtnText: {
    ...Typography.caption,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
