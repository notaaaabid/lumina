import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Input } from '../../../components/common/Input';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { EmptyState } from '../../../components/common/EmptyState';
import { OfflineNoticeBar } from '../../../components/common/OfflineNoticeBar';
import { useToast } from '../../../context/ToastContext';
import { useIsOnline } from '../../../hooks/useIsOnline';
import {
  PutTeacherAvailabilityInput,
  teacherService,
} from '../../../services/teachers/teacherService';

const WEEKDAYS: { weekday: number; label: string }[] = [
  { weekday: 1, label: 'Monday' },
  { weekday: 2, label: 'Tuesday' },
  { weekday: 3, label: 'Wednesday' },
  { weekday: 4, label: 'Thursday' },
  { weekday: 5, label: 'Friday' },
  { weekday: 6, label: 'Saturday' },
  { weekday: 0, label: 'Sunday' },
];

interface DayState {
  weekday: number;
  label: string;
  active: boolean;
  startTime: string; // HH:mm (24h)
  endTime: string; // HH:mm (24h)
  slotMinutes: number;
}

const DEFAULT_DAYS: DayState[] = WEEKDAYS.map((w) => ({
  weekday: w.weekday,
  label: w.label,
  active: false,
  startTime: '10:00',
  endTime: '13:00',
  slotMinutes: 30,
}));

function toHHmm(value?: string | null): string {
  if (!value) return '10:00';
  const match = /^(\d{2}:\d{2})/.exec(value.trim());
  return match ? match[1] : '10:00';
}

function isValid24HourHHmm(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());
}

export default function TeacherAvailabilityScreen() {
  const [days, setDays] = useState<DayState[]>(DEFAULT_DAYS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const { showSuccess } = useToast();
  const isOnline = useIsOnline();

  const loadAvailability = useCallback(async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    try {
      const items = await teacherService.getMyAvailability();
      const byWeekday = new Map<number, typeof items[number]>();
      for (const item of items) {
        if (typeof item.weekday === 'number' && !byWeekday.has(item.weekday)) {
          byWeekday.set(item.weekday, item);
        }
      }
      setDays(
        WEEKDAYS.map((w) => {
          const match = byWeekday.get(w.weekday);
          return {
            weekday: w.weekday,
            label: w.label,
            active: Boolean(match && match.isActive !== false),
            startTime: match ? toHHmm(match.startTime) : '10:00',
            endTime: match ? toHHmm(match.endTime) : '13:00',
            slotMinutes: match?.slotMinutes || 30,
          };
        })
      );
    } catch (e: any) {
      setLoadError(e?.message || 'Could not load availability.');
    } finally {
      setLoading(false);
    }
  }, [isOnline]);

  useFocusEffect(
    useCallback(() => {
      void loadAvailability();
    }, [loadAvailability])
  );

  const toggleDay = (weekday: number) => {
    if (!isOnline) return;
    setDays((prev) =>
      prev.map((d) => (d.weekday === weekday ? { ...d, active: !d.active } : d))
    );
  };

  const updateField = (
    weekday: number,
    patch: Partial<Pick<DayState, 'startTime' | 'endTime' | 'slotMinutes'>>
  ) => {
    setDays((prev) =>
      prev.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d))
    );
  };

  const handleSave = async () => {
    if (!isOnline) {
      setSaveNotice('Editing availability needs an internet connection. Connect to save changes.');
      return;
    }

    const activeDays = days.filter((d) => d.active);
    for (const d of activeDays) {
      if (!isValid24HourHHmm(d.startTime) || !isValid24HourHHmm(d.endTime)) {
        setSaveNotice(`${d.label}: Please enter 24-hour HH:mm times (e.g. 09:00 and 13:00).`);
        return;
      }
      if (d.startTime >= d.endTime) {
        setSaveNotice(`${d.label}: End time must be after start time.`);
        return;
      }
    }

    const slots: PutTeacherAvailabilityInput[] = activeDays.map((d) => ({
      weekday: d.weekday,
      startTime: d.startTime.trim(),
      endTime: d.endTime.trim(),
      slotMinutes: d.slotMinutes,
      isActive: true,
    }));

    setSaveNotice(null);
    setSaving(true);
    const res = await teacherService.putMyAvailability(slots);
    setSaving(false);

    if (!res.success) {
      setSaveNotice(res.error || 'Could not save availability.');
      return;
    }

    showSuccess('Availability Saved!', 'Students can now book your 24-hour IST time slots.');
    router.back();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Manage Availability"
        subtitle="Weekly 24-hour IST schedule (Asia/Kolkata)"
        showBack
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.bufferBox}>
          <Ionicons name="time" size={20} color={Colors.lavenderDark} style={{ marginRight: 8 }} />
          <Text style={styles.bufferText}>
            All windows use 24-hour time in Asia/Kolkata (for example 09:00 to 13:00, or 14:00 to 17:30).
          </Text>
        </View>

        {!isOnline ? (
          <OfflineNoticeBar
            message="Editing availability needs an internet connection. Connect to update your slots."
            style={{ marginBottom: 14 }}
          />
        ) : saveNotice ? (
          <OfflineNoticeBar message={saveNotice} style={{ marginBottom: 14 }} />
        ) : null}

        {loading ? (
          <EmptyState
            title="Loading availability..."
            message="Fetching your weekly teaching windows."
          />
        ) : loadError ? (
          <EmptyState
            title="Could not load availability"
            message={loadError}
            actionTitle="Try Again"
            onAction={() => {
              setLoading(true);
              void loadAvailability();
            }}
          />
        ) : (
          <>
            {days.map((d) => (
              <View key={d.weekday} style={styles.dayCard}>
                <View style={styles.dayHeader}>
                  <Text style={styles.dayName}>{d.label}</Text>
                  <Pressable
                    onPress={() => toggleDay(d.weekday)}
                    disabled={!isOnline}
                    style={[
                      styles.toggleBtn,
                      d.active && styles.toggleBtnActive,
                      !isOnline && { opacity: 0.5 },
                    ]}
                  >
                    <Text style={[styles.toggleText, d.active && { color: '#FFFFFF' }]}>
                      {d.active ? 'Active' : 'Off'}
                    </Text>
                  </Pressable>
                </View>

                {d.active ? (
                  <View style={{ marginTop: 4 }}>
                    <View style={styles.timeInputsRow}>
                      <View style={{ flex: 1 }}>
                        <Input
                          label="Start (24h)"
                          placeholder="09:00"
                          value={d.startTime}
                          onChangeText={(txt) => updateField(d.weekday, { startTime: txt })}
                          editable={isOnline}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Input
                          label="End (24h)"
                          placeholder="13:00"
                          value={d.endTime}
                          onChangeText={(txt) => updateField(d.weekday, { endTime: txt })}
                          editable={isOnline}
                        />
                      </View>
                    </View>

                    <Text style={styles.durationLabel}>SLOT LENGTH</Text>
                    <View style={styles.durationRow}>
                      {[30, 45, 60].map((mins) => {
                        const selected = d.slotMinutes === mins;
                        return (
                          <Pressable
                            key={mins}
                            onPress={() => updateField(d.weekday, { slotMinutes: mins })}
                            disabled={!isOnline}
                            style={[
                              styles.durationPill,
                              selected && styles.durationPillActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.durationText,
                                selected && { color: '#FFFFFF', fontWeight: '800' },
                              ]}
                            >
                              {mins} min
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : (
                  <Text style={styles.dayOffText}>No consultation hours scheduled</Text>
                )}
              </View>
            ))}

            <PrimaryButton
              title="SAVE AVAILABILITY"
              onPress={handleSave}
              loading={saving}
              disabled={!isOnline || saving}
              size="large"
              style={{ marginTop: 12 }}
            />
          </>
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
    paddingBottom: 40,
  },
  bufferBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.lavenderSoft,
    padding: 14,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.lavenderLight,
    marginBottom: 16,
  },
  bufferText: {
    ...Typography.caption,
    color: Colors.lavenderDark,
    fontWeight: '700',
    flex: 1,
  },
  dayCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  dayName: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  toggleBtnActive: {
    backgroundColor: Colors.ink,
    borderColor: Colors.ink,
  },
  toggleText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  timeInputsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  durationLabel: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 6,
  },
  durationRow: {
    flexDirection: 'row',
    gap: 8,
  },
  durationPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  durationPillActive: {
    backgroundColor: Colors.ink,
    borderColor: Colors.ink,
  },
  durationText: {
    ...Typography.small,
    color: Colors.ink,
    fontWeight: '700',
  },
  dayOffText: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
});
