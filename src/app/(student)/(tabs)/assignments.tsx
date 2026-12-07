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
import { StatusBadge } from '../../../components/common/StatusBadge';
import { FilterChips } from '../../../components/navigation/FilterChips';
import { EmptyState } from '../../../components/common/EmptyState';
import { ProgressBar } from '../../../components/learning/ProgressBar';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { assignmentService } from '../../../services/assignments/assignmentService';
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

  const getSubjectColor = (subId: string) => {
    switch (subId) {
      case 'math':
        return Colors.blue;
      case 'english':
        return Colors.purple;
      case 'lifeskills':
        return Colors.orange;
      case 'general':
      default:
        return Colors.yellowDark;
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

      {/* Filter Tabs */}
      <View style={styles.filterWrap}>
        <FilterChips
          options={filterOptions}
          selectedId={selectedFilter}
          onSelect={(id) => setSelectedFilter(id as any)}
          style={{ paddingHorizontal: 0 }}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Calm encouragement banner */}
        <View style={styles.bannerCard}>
          <Ionicons name="sparkles" size={20} color={Colors.tealDark} style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Practice at your own calm pace</Text>
            <Text style={styles.bannerSub}>
              There are no harsh countdowns or penalties. Take as many sensory breaks as you need.
            </Text>
          </View>
        </View>

        {filtered.length === 0 ? (
          <EmptyState
            title={loading ? 'Loading assignments...' : 'No assignments in this list'}
            message={
              loading
                ? 'Retrieving tasks assigned by your verified educators...'
                : 'You are all caught up! Practice lessons or check back after your next consultation.'
            }
          />
        ) : (
          filtered.map((item) => {
            const subjectColor = getSubjectColor(item.subjectId);
            const progress = getProgressPercentage(item.status);
            const isFinished =
              item.status === 'COMPLETED' || item.status === 'REVIEWED' || item.status === 'SUBMITTED';

            return (
              <Pressable
                key={item.id}
                onPress={() => router.push(`/(student)/assignments/${item.id}` as any)}
                style={styles.card}
              >
                {/* Header Row: Subject Badge + Status + XP */}
                <View style={styles.cardHeaderRow}>
                  <View style={[styles.subjectPill, { backgroundColor: subjectColor + '15' }]}>
                    <Text style={[styles.subjectPillText, { color: subjectColor }]}>
                      {item.subjectId.toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.headerRight}>
                    <StatusBadge status={item.status} />
                    <View style={styles.xpPill}>
                      <Ionicons name="flash" size={12} color="#B58300" />
                      <Text style={styles.xpText}>+{item.xpReward} XP</Text>
                    </View>
                  </View>
                </View>

                {/* Assignment Title */}
                <Text
                  style={[
                    styles.title,
                    { fontSize: Typography.heading.fontSize * 0.85 * settings.textScaleMultiplier },
                  ]}
                >
                  {item.title}
                </Text>

                {/* Description */}
                <Text style={styles.description} numberOfLines={2}>
                  {item.description}
                </Text>

                {/* Progress bar */}
                <View style={styles.progressSection}>
                  <View style={styles.progressLabelRow}>
                    <Text style={styles.progressLabel}>Progress</Text>
                    <Text style={styles.progressPercent}>{progress}%</Text>
                  </View>
                  <ProgressBar progressPercent={progress} color={subjectColor} height={6} />
                </View>

                {/* Feedback snippet if reviewed */}
                {item.teacherFeedbackNotes ? (
                  <View style={styles.feedbackSnippet}>
                    <Ionicons name="chatbubble-ellipses" size={14} color={Colors.tealDark} style={{ marginRight: 6 }} />
                    <Text style={styles.feedbackSnippetText} numberOfLines={1}>
                      Teacher Feedback: "{item.teacherFeedbackNotes}"
                    </Text>
                  </View>
                ) : null}

                {/* Footer Info: Teacher & Due Date & Button */}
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

                {/* Action CTA Button */}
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
                        isFinished && { color: Colors.textPrimary },
                      ]}
                    >
                      {item.status === 'REVIEWED'
                        ? 'View Teacher Feedback 💬'
                        : item.status === 'SUBMITTED'
                        ? 'View Submitted Work ✓'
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
    backgroundColor: '#F7F7F7',
  },
  filterWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.tealLight,
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: '#BFEFEB',
    marginBottom: 16,
  },
  bannerTitle: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.tealDark,
  },
  bannerSub: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 2,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 16,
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
    letterSpacing: 0.5,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8D9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  xpText: {
    ...Typography.small,
    fontWeight: '800',
    color: '#8A6200',
    marginLeft: 3,
    fontSize: 11,
  },
  title: {
    ...Typography.title,
    color: Colors.textPrimary,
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
    color: Colors.textPrimary,
    fontWeight: '700',
    fontSize: 11,
  },
  feedbackSnippet: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.tealLight,
    padding: 10,
    borderRadius: Radius.md,
    marginBottom: 12,
  },
  feedbackSnippetText: {
    ...Typography.small,
    color: Colors.tealDark,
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
    paddingVertical: 10,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnPrimary: {
    backgroundColor: Colors.primary,
  },
  actionBtnOutline: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionBtnText: {
    ...Typography.caption,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
