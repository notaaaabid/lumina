import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface DayActivity {
  day: string;
  xp: number;
  minutes: number;
  isToday?: boolean;
}

export interface ChartProps {
  data?: DayActivity[];
}

const DEFAULT_WEEK: DayActivity[] = [
  { day: 'Mon', xp: 40, minutes: 12 },
  { day: 'Tue', xp: 60, minutes: 18 },
  { day: 'Wed', xp: 85, minutes: 25 },
  { day: 'Thu', xp: 50, minutes: 15 },
  { day: 'Fri', xp: 95, minutes: 30 },
  { day: 'Sat', xp: 45, minutes: 14 },
  { day: 'Sun', xp: 70, minutes: 20, isToday: true },
];

export const Chart: React.FC<ChartProps> = ({ data = DEFAULT_WEEK }) => {
  const { settings } = useAccessibility();
  const maxXP = Math.max(...data.map((d) => d.xp), 100);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Weekly Learning Pace</Text>
        <Text style={styles.legend}>⚡ XP Earned</Text>
      </View>

      <View style={styles.chartArea}>
        {data.map((item, index) => {
          const barHeightPercent = Math.min(100, Math.max(15, (item.xp / maxXP) * 100));
          return (
            <View key={index} style={styles.barCol}>
              <Text style={styles.barVal}>{item.xp}</Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      height: `${barHeightPercent}%`,
                      backgroundColor: item.isToday ? Colors.primary : Colors.blue,
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.dayLabel,
                  item.isToday && { color: Colors.primaryDark, fontWeight: '800' },
                ]}
              >
                {item.day}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.footerNote}>
          Consistent calm pace • Total this week: 445 XP
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.card,
    marginVertical: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  legend: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 140,
    paddingTop: 10,
    paddingBottom: 4,
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
  },
  barVal: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 10,
    marginBottom: 4,
  },
  barTrack: {
    width: 20,
    height: 90,
    backgroundColor: '#F0F0F0',
    borderRadius: Radius.sm,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: Radius.sm,
  },
  dayLabel: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginTop: 6,
  },
  footerRow: {
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  footerNote: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
