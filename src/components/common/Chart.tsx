import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';
import { ProgressBar } from '../learning/ProgressBar';
import { DailyLearningStat } from '../../services/learning/sessionTimeService';

const BAR_MAX_HEIGHT = 92;
const BAR_WIDTH = 26;

export interface ChartProps {
  data: DailyLearningStat[];
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  totalWeekSeconds?: number;
  dailyGoalMinutes?: number;
}

function formatDurationLabel(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 minutes';
  if (totalSeconds < 60) return `${totalSeconds}s (< 1 min)`;
  const mins = Math.round(totalSeconds / 60);
  return `${mins} ${mins === 1 ? 'minute' : 'minutes'}`;
}

export const Chart: React.FC<ChartProps> = ({
  data,
  selectedDateKey,
  onSelectDate,
  totalWeekSeconds,
  dailyGoalMinutes,
}) => {
  const { settings } = useAccessibility();

  const weekSeconds =
    totalWeekSeconds !== undefined
      ? totalWeekSeconds
      : data.reduce((sum, d) => sum + (d.activeSeconds ?? d.durationSeconds), 0);
  const weekTotalMinutes = Math.round(weekSeconds / 60);
  const hours = Math.floor(weekTotalMinutes / 60);
  const mins = weekTotalMinutes % 60;
  const weekDurationText =
    weekSeconds > 0 && weekSeconds < 60
      ? `${weekSeconds}s active this week`
      : `${hours}h ${mins}m active this week`;

  // Highest XP earned in the displayed 7-day period scales bars cleanly without overflowing
  const maxXP = Math.max(...data.map((d) => d.xp), 0);
  const selectedDay =
    data.find((d) => d.dateKey === selectedDateKey) ||
    data.find((d) => d.isToday) ||
    data[0];

  const hasGoal = typeof dailyGoalMinutes === 'number' && dailyGoalMinutes > 0;
  const selectedSeconds = selectedDay
    ? selectedDay.activeSeconds ?? selectedDay.durationSeconds
    : 0;
  const goalSeconds = hasGoal ? dailyGoalMinutes * 60 : 0;
  const computedGoalPercent =
    hasGoal && goalSeconds > 0 ? Math.round((selectedSeconds / goalSeconds) * 100) : 0;
  const rawGoalPercent =
    selectedSeconds > 0 && hasGoal && computedGoalPercent === 0 ? 1 : computedGoalPercent;
  const clampedGoalPercent = Math.min(100, Math.max(0, rawGoalPercent));

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.iconBadge}>
            <Ionicons name="time-outline" size={18} color={Colors.butterDark} />
          </View>
          <View>
            <Text
              style={[
                styles.title,
                { fontSize: Typography.subtitle.fontSize * settings.textScaleMultiplier },
              ]}
            >
              Progress learning
            </Text>
            <Text style={styles.subtitle}>{weekDurationText}</Text>
          </View>
        </View>

        <View style={styles.xpLegendPill}>
          <Text style={styles.xpLegendText}>⚡ XP</Text>
        </View>
      </View>

      <View style={styles.chartArea}>
        {data.map((item) => {
          const isSelected = item.dateKey === selectedDay?.dateKey;
          const hasEarnedXP = item.xp > 0 && maxXP > 0;
          const barHeightPx = hasEarnedXP
            ? Math.min(BAR_MAX_HEIGHT, Math.max(12, Math.round((item.xp / maxXP) * BAR_MAX_HEIGHT)))
            : 0;
          const barRadius = hasEarnedXP
            ? Math.min(Radius.sm, Math.floor(barHeightPx / 2))
            : Radius.sm;

          return (
            <Pressable
              key={item.dateKey}
              onPress={() => onSelectDate(item.dateKey)}
              accessibilityRole="button"
              accessibilityLabel={`${item.fullDateLabel}, ${item.xp} XP, ${formatDurationLabel(
                item.activeSeconds ?? item.durationSeconds
              )}`}
              accessibilityState={{ selected: isSelected }}
              style={styles.barCol}
            >
              <View style={styles.labelSlot}>
                {isSelected ? (
                  <View style={styles.activeTooltip}>
                    <Text style={styles.activeTooltipText}>{item.xp} XP</Text>
                  </View>
                ) : (
                  <Text style={styles.barVal}>{item.xp}</Text>
                )}
              </View>

              <View style={styles.barTrack}>
                {hasEarnedXP ? (
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: barHeightPx,
                        borderRadius: barRadius,
                        backgroundColor: isSelected ? Colors.orchid : '#ECE9F6',
                      },
                      isSelected && styles.barFillActive,
                    ]}
                  />
                ) : null}
              </View>

              <Text
                style={[
                  styles.dayLabel,
                  isSelected && { color: Colors.ink, fontWeight: '800' },
                ]}
              >
                {item.day}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {selectedDay ? (
        <View style={styles.detailArea}>
          <View style={styles.detailHeaderRow}>
            <Text style={styles.detailDateText}>
              {selectedDay.isToday
                ? `Today • ${selectedDay.fullDateLabel}`
                : selectedDay.fullDateLabel}
            </Text>
            <Text style={styles.detailXpText}>{selectedDay.xp} XP earned</Text>
          </View>

          {hasGoal ? (
            <>
              <Text style={styles.detailGoalText}>
                {formatDurationLabel(selectedSeconds)} / {dailyGoalMinutes}-minute daily goal •{' '}
                {rawGoalPercent}%
              </Text>
              <ProgressBar
                progressPercent={clampedGoalPercent}
                color={Colors.orchid}
                height={6}
                style={{ marginTop: 8 }}
              />
            </>
          ) : (
            <Text style={styles.detailGoalText}>
              Learning time: {formatDurationLabel(selectedSeconds)}
            </Text>
          )}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
    marginVertical: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.butterLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  subtitle: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginTop: 1,
  },
  xpLegendPill: {
    backgroundColor: Colors.lavenderLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  xpLegendText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.lavenderDark,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 150,
    paddingTop: 4,
    paddingBottom: 4,
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
  },
  labelSlot: {
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  activeTooltip: {
    backgroundColor: Colors.ink,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  activeTooltipText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  barVal: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  barTrack: {
    width: BAR_WIDTH + 4,
    height: BAR_MAX_HEIGHT,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: BAR_WIDTH,
  },
  barFillActive: {
    borderWidth: 2,
    borderColor: Colors.ink,
  },
  dayLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginTop: 8,
  },
  detailArea: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  detailHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 8,
  },
  detailDateText: {
    ...Typography.caption,
    color: Colors.ink,
    fontWeight: '700',
  },
  detailXpText: {
    ...Typography.small,
    color: Colors.lavenderDark,
    fontWeight: '800',
  },
  detailGoalText: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
});
