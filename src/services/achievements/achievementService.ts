// ============================================================================
// LUMINA ACHIEVEMENTS SERVICE
// Configurable 20-Achievement Catalog evaluated against real persisted records
// ============================================================================

import { Achievement, SubjectId } from '../../types';
import { Colors } from '../../constants/theme';
import { getItem, setItem, StorageKeys } from '../../lib/storage';
import { request } from '../../lib/apiClient';
import { authService } from '../auth/authService';
import { xpService } from '../rewards/xpService';
import { feedbackService } from '../feedback/feedbackService';
import { notificationService } from '../notifications/notificationService';

export interface AchievementEvaluationMetrics {
  completedLessonsTotal: number;
  subjectCompletedCounts: Record<SubjectId, number>;
  activeDaysCount: number;
  streakCount: number;
  maxStreakCount: number;
  perfectScoreCount: number;
  completedEligibleActivitiesCount: number;
  completedLevelsCount: number;
  totalXP: number;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: Achievement['category'];
  icon: string;
  color: string;
  totalNeeded: number;
  evaluateCount: (m: AchievementEvaluationMetrics) => number;
}

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  {
    id: 'ach_first_steps',
    title: 'First Steps',
    description: 'Complete 1 lesson',
    category: 'LEARNING',
    icon: 'footsteps-outline',
    color: Colors.primary,
    totalNeeded: 1,
    evaluateCount: (m) => m.completedLessonsTotal,
  },
  {
    id: 'ach_hungry_learner',
    title: 'Hungry Learner',
    description: 'Complete 5 lessons',
    category: 'LEARNING',
    icon: 'book-outline',
    color: Colors.blue,
    totalNeeded: 5,
    evaluateCount: (m) => m.completedLessonsTotal,
  },
  {
    id: 'ach_knowledge_seeker',
    title: 'Knowledge Seeker',
    description: 'Complete 10 lessons',
    category: 'LEARNING',
    icon: 'compass-outline',
    color: Colors.purple,
    totalNeeded: 10,
    evaluateCount: (m) => m.completedLessonsTotal,
  },
  {
    id: 'ach_bookworm',
    title: 'Bookworm',
    description: 'Complete 20 lessons',
    category: 'LEARNING',
    icon: 'library-outline',
    color: Colors.teal,
    totalNeeded: 20,
    evaluateCount: (m) => m.completedLessonsTotal,
  },
  {
    id: 'ach_learning_champion',
    title: 'Learning Champion',
    description: 'Complete 30 lessons',
    category: 'LEARNING',
    icon: 'trophy-outline',
    color: Colors.yellowDark,
    totalNeeded: 30,
    evaluateCount: (m) => m.completedLessonsTotal,
  },
  {
    id: 'ach_getting_started',
    title: 'Getting Started',
    description: 'Learn on 3 different days',
    category: 'STREAK',
    icon: 'calendar-outline',
    color: Colors.mintDark,
    totalNeeded: 3,
    evaluateCount: (m) => m.activeDaysCount,
  },
  {
    id: 'ach_5_day_flame',
    title: '5-Day Flame',
    description: 'Maintain a 5-day streak',
    category: 'STREAK',
    icon: 'flame-outline',
    color: Colors.orange,
    totalNeeded: 5,
    evaluateCount: (m) => Math.max(m.streakCount, m.maxStreakCount),
  },
  {
    id: 'ach_10_day_streak',
    title: '10-Day Streak',
    description: 'Maintain a 10-day streak',
    category: 'STREAK',
    icon: 'flame',
    color: Colors.orangeDark,
    totalNeeded: 10,
    evaluateCount: (m) => Math.max(m.streakCount, m.maxStreakCount),
  },
  {
    id: 'ach_unstoppable_learner',
    title: 'Unstoppable Learner',
    description: 'Maintain a 20-day streak',
    category: 'STREAK',
    icon: 'rocket-outline',
    color: Colors.lavenderDark,
    totalNeeded: 20,
    evaluateCount: (m) => Math.max(m.streakCount, m.maxStreakCount),
  },
  {
    id: 'ach_consistency_king',
    title: 'Consistency King',
    description: 'Maintain a 30-day streak',
    category: 'STREAK',
    icon: 'sunny-outline',
    color: Colors.butterDark,
    totalNeeded: 30,
    evaluateCount: (m) => Math.max(m.streakCount, m.maxStreakCount),
  },
  {
    id: 'ach_math_explorer',
    title: 'Mathematics Explorer',
    description: 'Complete 5 Mathematics lessons',
    category: 'MASTERY',
    icon: 'calculator-outline',
    color: Colors.blue,
    totalNeeded: 5,
    evaluateCount: (m) => m.subjectCompletedCounts.math || 0,
  },
  {
    id: 'ach_word_wizard',
    title: 'Word Wizard',
    description: 'Complete 5 English lessons',
    category: 'MASTERY',
    icon: 'chatbubble-ellipses-outline',
    color: Colors.purple,
    totalNeeded: 5,
    evaluateCount: (m) => m.subjectCompletedCounts.english || 0,
  },
  {
    id: 'ach_curious_mind',
    title: 'Curious Mind',
    description: 'Complete 5 General Knowledge lessons',
    category: 'MASTERY',
    icon: 'planet-outline',
    color: Colors.butterDark,
    totalNeeded: 5,
    evaluateCount: (m) => m.subjectCompletedCounts.general || 0,
  },
  {
    id: 'ach_life_skills_star',
    title: 'Life Skills Star',
    description: 'Complete 5 Life Skills lessons',
    category: 'MASTERY',
    icon: 'heart-outline',
    color: Colors.orange,
    totalNeeded: 5,
    evaluateCount: (m) => m.subjectCompletedCounts.lifeskills || 0,
  },
  {
    id: 'ach_subject_explorer',
    title: 'Subject Explorer',
    description: 'Complete lessons in all four subjects',
    category: 'EXPLORER',
    icon: 'grid-outline',
    color: Colors.teal,
    totalNeeded: 4,
    evaluateCount: (m) =>
      (['math', 'english', 'general', 'lifeskills'] as SubjectId[]).filter(
        (sub) => (m.subjectCompletedCounts[sub] || 0) >= 1
      ).length,
  },
  {
    id: 'ach_perfect_score',
    title: 'Perfect Score',
    description: 'Achieve a perfect score in an eligible test',
    category: 'MASTERY',
    icon: 'ribbon-outline',
    color: Colors.mintDark,
    totalNeeded: 1,
    evaluateCount: (m) => m.perfectScoreCount,
  },
  {
    id: 'ach_quick_thinker',
    title: 'Quick Thinker',
    description: 'Complete 5 eligible learning activities',
    category: 'EXPLORER',
    icon: 'bulb-outline',
    color: Colors.skyDark,
    totalNeeded: 5,
    evaluateCount: (m) => m.completedEligibleActivitiesCount,
  },
  {
    id: 'ach_level_up',
    title: 'Level Up',
    description: 'Clear the current learning level',
    category: 'MASTERY',
    icon: 'trending-up-outline',
    color: Colors.primaryDark,
    totalNeeded: 1,
    evaluateCount: (m) => m.completedLevelsCount,
  },
  {
    id: 'ach_xp_collector',
    title: 'XP Collector',
    description: 'Earn 500 XP',
    category: 'EXPLORER',
    icon: 'star-outline',
    color: Colors.butterDark,
    totalNeeded: 500,
    evaluateCount: (m) => m.totalXP,
  },
  {
    id: 'ach_xp_master',
    title: 'XP Master',
    description: 'Earn 1,000 XP',
    category: 'EXPLORER',
    icon: 'medal-outline',
    color: Colors.orchidDark,
    totalNeeded: 1000,
    evaluateCount: (m) => m.totalXP,
  },
];

type PersistedUnlockMap = Record<string, Record<string, string>>; // userId -> achievementId -> unlockedAt

class AchievementService {
  private async readUnlockStore(): Promise<PersistedUnlockMap> {
    const raw = await getItem<PersistedUnlockMap | null>(StorageKeys.ACHIEVEMENTS, null);
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  /**
   * Returns ONLY achievements actually unlocked by the authenticated student.
   * Locked achievements are intentionally omitted per visibility specification.
   */
  async getUnlockedAchievements(userId?: string): Promise<Achievement[]> {
    if (!userId) return [];
    const token = authService.getCurrentSession()?.token;

    const apiRes = await request<Achievement[]>(
      `/achievements?userId=${encodeURIComponent(userId)}`,
      { method: 'GET', token, timeoutMs: 2500 }
    );
    if (!apiRes.error && Array.isArray(apiRes.data)) {
      return apiRes.data.filter((a) => a.unlocked);
    }

    const store = await this.readUnlockStore();
    const userUnlocks = store[userId] || {};

    return ACHIEVEMENT_CATALOG.filter((def) => Boolean(userUnlocks[def.id])).map((def) => ({
      id: def.id,
      title: def.title,
      description: def.description,
      category: def.category,
      icon: def.icon,
      color: def.color,
      unlocked: true,
      unlockedAt: userUnlocks[def.id],
      progress: 100,
      totalNeeded: def.totalNeeded,
      currentCount: def.totalNeeded,
    }));
  }

  /**
   * Evaluates all 20 achievement conditions against real persisted activity/metrics.
   * Newly unlocked achievements are persisted once and award +25 XP idempotently.
   */
  async evaluateAndUnlockAchievements(
    userId: string | undefined,
    metrics: AchievementEvaluationMetrics
  ): Promise<Achievement[]> {
    if (!userId) return [];
    const token = authService.getCurrentSession()?.token;
    const store = await this.readUnlockStore();
    const userUnlocks = { ...(store[userId] || {}) };
    const newlyUnlockedIds: string[] = [];

    const runPass = (currentMetrics: AchievementEvaluationMetrics) => {
      for (const def of ACHIEVEMENT_CATALOG) {
        if (userUnlocks[def.id]) continue;
        const count = def.evaluateCount(currentMetrics);
        if (count >= def.totalNeeded) {
          userUnlocks[def.id] = new Date().toISOString();
          newlyUnlockedIds.push(def.id);
        }
      }
    };

    runPass(metrics);

    if (newlyUnlockedIds.length > 0) {
      store[userId] = userUnlocks;
      await setItem(StorageKeys.ACHIEVEMENTS, store);

      for (const achId of newlyUnlockedIds) {
        const def = ACHIEVEMENT_CATALOG.find((d) => d.id === achId);
        const rewardRes = await xpService.awardReward({
          userId,
          type: 'ACHIEVEMENT_UNLOCK',
          referenceKey: `achievement:${achId}`,
          sourceId: achId,
          description: `Unlocked achievement: ${def?.title || achId}`,
        });

        await request('/achievements/unlock', {
          method: 'POST',
          body: { userId, achievementId: achId, unlockedAt: userUnlocks[achId] },
          token,
          timeoutMs: 2500,
        });

        // Re-check XP threshold achievements (XP Collector / XP Master) if bonus crossed threshold
        const nextTotalXP = rewardRes.totalXP;
        const extraUnlocksBefore = newlyUnlockedIds.length;
        runPass({ ...metrics, totalXP: nextTotalXP });
        if (newlyUnlockedIds.length > extraUnlocksBefore) {
          store[userId] = userUnlocks;
          await setItem(StorageKeys.ACHIEVEMENTS, store);
        }
      }

      for (const achId of newlyUnlockedIds) {
        const def = ACHIEVEMENT_CATALOG.find((d) => d.id === achId);
        if (def) {
          await notificationService.notifyAchievementUnlocked(userId, def);
        }
      }

      void feedbackService.trigger('ACHIEVEMENT_UNLOCKED');
    }

    return this.getUnlockedAchievements(userId);
  }
}

export const achievementService = new AchievementService();
