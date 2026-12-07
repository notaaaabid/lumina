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
import { LearningPathNode } from '../../../components/learning/LearningPathNode';
import { ProgressBar } from '../../../components/learning/ProgressBar';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { useAccessibility } from '../../../context/AccessibilityContext';
import {
  learningService,
  INITIAL_SUBJECTS,
} from '../../../services/learning/learningService';
import { Subject, SubjectId, LearningPathNode as PathNodeType, AIRecommendation } from '../../../types';

export default function StudentLearnScreen() {
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>('math');
  const [subjects, setSubjects] = useState<Subject[]>(INITIAL_SUBJECTS);
  const [currentSubject, setCurrentSubject] = useState<Subject>(INITIAL_SUBJECTS[0]);
  const [nodes, setNodes] = useState<PathNodeType[]>([]);
  const [recommendation, setRecommendation] = useState<AIRecommendation | null>(null);

  const { settings } = useAccessibility();

  const loadData = async (subId: SubjectId) => {
    const [subList, sub, nodeList, recs] = await Promise.all([
      learningService.getSubjects(),
      learningService.getSubjectById(subId),
      learningService.getPathNodesForSubject(subId),
      learningService.getRecommendations(),
    ]);

    setSubjects(subList);
    if (sub) setCurrentSubject(sub);
    setNodes(nodeList);
    setRecommendation(recs[0] || null);
  };

  useEffect(() => {
    loadData(selectedSubjectId);
  }, [selectedSubjectId]);

  const handleNodePress = (node: PathNodeType) => {
    router.push(`/(student)/lesson/${node.lessonId}` as any);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Learn"
        subtitle="Explore subjects and visual learning paths"
        showNotificationBell
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ================= 1. CONTINUE LEARNING HERO ================= */}
        <View style={styles.continueCard}>
          <View style={styles.continueTopRow}>
            <View style={styles.continueTag}>
              <Ionicons name="play" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
              <Text style={styles.continueTagText}>CONTINUE LEARNING</Text>
            </View>
            <Text style={styles.continueSubjectTag}>{currentSubject.name}</Text>
          </View>

          <Text
            style={[
              styles.continueTitle,
              { fontSize: Typography.heading.fontSize * 0.9 * settings.textScaleMultiplier },
            ]}
          >
            {nodes.find((n) => n.status === 'IN_PROGRESS')?.title || 'Visual Addition Patterns'}
          </Text>

          <Text style={styles.continueDesc}>
            Step-by-step visual practice with calming colors and zero countdowns.
          </Text>

          <PrimaryButton
            title="RESUME LESSON →"
            onPress={() => {
              const activeNode = nodes.find((n) => n.status === 'IN_PROGRESS') || nodes[0];
              if (activeNode) router.push(`/(student)/lesson/${activeNode.lessonId}` as any);
            }}
            size="medium"
            style={{ marginTop: 12 }}
          />
        </View>

        {/* ================= 2. YOUR SUBJECTS SELECTOR ================= */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { fontSize: Typography.title.fontSize * settings.textScaleMultiplier },
            ]}
          >
            Your Subjects 📚
          </Text>
          <Text style={styles.sectionSubtitle}>Select a topic to view its stepping stones</Text>
        </View>

        <View style={styles.subjectsGrid}>
          {subjects.map((sub) => {
            const isSelected = sub.id === selectedSubjectId;
            return (
              <Pressable
                key={sub.id}
                onPress={() => setSelectedSubjectId(sub.id)}
                style={[
                  styles.subjectCard,
                  isSelected && { borderColor: sub.color, backgroundColor: '#FFFFFF' },
                ]}
              >
                <View style={[styles.subIconCircle, { backgroundColor: sub.color }]}>
                  <Ionicons name={sub.icon as any} size={22} color="#FFFFFF" />
                </View>
                <Text
                  style={[
                    styles.subCardName,
                    isSelected && { color: sub.color, fontWeight: '800' },
                  ]}
                  numberOfLines={1}
                >
                  {sub.name}
                </Text>
                <Text style={styles.subCardProgress}>{sub.progressPercent}% Mastered</Text>
              </Pressable>
            );
          })}
        </View>

        {/* ================= 3. ACTIVE SUBJECT BANNER ================= */}
        <View style={[styles.subjectBanner, { borderColor: currentSubject.color }]}>
          <View style={styles.bannerTop}>
            <View style={[styles.subjectIcon, { backgroundColor: currentSubject.color }]}>
              <Ionicons name={currentSubject.icon as any} size={28} color="#FFFFFF" />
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
                progressPercent={currentSubject.progressPercent}
                color={currentSubject.color}
                height={10}
              />
            </View>
            <Text style={styles.progressPercentText}>{currentSubject.progressPercent}% Mastered</Text>
          </View>
        </View>

        {/* ================= 4. RECOMMENDED FOR YOU ================= */}
        {recommendation && (
          <View style={styles.recBanner}>
            <View style={styles.recLeft}>
              <Ionicons name="sparkles" size={18} color={Colors.tealDark} style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.recTitle}>Recommended: {recommendation.activityTitle}</Text>
                <Text style={styles.recSub} numberOfLines={1}>
                  {recommendation.reason}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => router.push(`/(student)/lesson/${recommendation.lessonId}` as any)}
              style={styles.recBtn}
            >
              <Text style={styles.recBtnText}>START</Text>
            </Pressable>
          </View>
        )}

        {/* ================= 5. LEARNING PATH STEPPING STONES ================= */}
        <View style={styles.unitHeader}>
          <View style={styles.unitPill}>
            <Text style={styles.unitText}>UNIT 1: FOUNDATION & SIGHT PATTERNS</Text>
          </View>
          <Text style={styles.unitDesc}>
            Explore friendly shapes, counting pairs, and calming visual routines.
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

        {/* ================= 6. DIAGNOSTIC ASSESSMENT & AI HELP ================= */}
        <View style={styles.assessmentCard}>
          <View style={styles.assessmentIcon}>
            <Ionicons name="compass" size={24} color={Colors.purple} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.assessmentTitle}>Diagnostic Level Check</Text>
            <Text style={styles.assessmentDesc}>
              Calibrate your starting level with our 5-question gentle assessment.
            </Text>
            <Pressable
              onPress={() => router.push('/(student)/assessment')}
              style={styles.assessmentBtn}
            >
              <Text style={styles.assessmentBtnText}>Take Assessment →</Text>
            </Pressable>
          </View>
        </View>

        {/* Lumina AI Helper */}
        <Pressable
          onPress={() => router.push('/(student)/ai/assistant')}
          style={styles.aiHelperBar}
        >
          <View style={styles.aiIconCircle}>
            <Ionicons name="sparkles" size={20} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.aiBarTitle}>Need help with a lesson?</Text>
            <Text style={styles.aiBarSub}>Ask Lumina AI for visual explanations</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
        </Pressable>
      </ScrollView>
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
  continueCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 2,
    borderColor: '#D4EFC3',
    marginBottom: 16,
    ...Shadows.card,
  },
  continueTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  continueTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  continueTagText: {
    ...Typography.small,
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  continueSubjectTag: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  continueTitle: {
    ...Typography.heading,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  continueDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  sectionHeader: {
    marginBottom: 10,
    marginTop: 4,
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
  subjectsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  subjectCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  subIconCircle: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  subCardName: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    fontSize: 13,
  },
  subCardProgress: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  subjectBanner: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 2,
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
    color: Colors.textPrimary,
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
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  recBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.tealLight,
    padding: 12,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: '#BFEFEB',
    marginBottom: 16,
  },
  recLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  recTitle: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.tealDark,
  },
  recSub: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontSize: 11,
  },
  recBtn: {
    backgroundColor: Colors.tealDark,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.md,
  },
  recBtnText: {
    ...Typography.small,
    fontWeight: '800',
    color: '#FFFFFF',
    fontSize: 10,
  },
  unitHeader: {
    alignItems: 'center',
    marginVertical: 14,
  },
  unitPill: {
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: Radius.full,
    marginBottom: 6,
  },
  unitText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: 0.5,
    fontSize: 10,
  },
  unitDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
  },
  nodesList: {
    alignItems: 'center',
    marginVertical: 12,
  },
  assessmentCard: {
    flexDirection: 'row',
    backgroundColor: '#FAF5FF',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E9D8FD',
    marginTop: 10,
    marginBottom: 14,
  },
  assessmentIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: '#E9D8FD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  assessmentTitle: {
    ...Typography.subtitle,
    color: Colors.purple,
    marginBottom: 2,
  },
  assessmentDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 8,
  },
  assessmentBtn: {
    alignSelf: 'flex-start',
  },
  assessmentBtnText: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.purple,
  },
  aiHelperBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  aiIconCircle: {
    width: 40,
    height: 40,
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
  },
});
