import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { useToast } from '../../../context/ToastContext';

interface DaySchedule {
  day: string;
  active: boolean;
  slots: string[];
}

export default function TeacherAvailabilityScreen() {
  const [schedule, setSchedule] = useState<DaySchedule[]>([
    { day: 'Monday', active: true, slots: ['10:00 AM - 10:45 AM', '02:00 PM - 02:45 PM', '04:00 PM - 04:45 PM'] },
    { day: 'Tuesday', active: false, slots: ['11:00 AM - 11:45 AM'] },
    { day: 'Wednesday', active: true, slots: ['09:30 AM - 10:15 AM', '01:00 PM - 01:45 PM', '03:30 PM - 04:15 PM'] },
    { day: 'Thursday', active: false, slots: ['02:00 PM - 02:45 PM'] },
    { day: 'Friday', active: true, slots: ['11:00 AM - 11:45 AM', '02:30 PM - 03:15 PM'] },
  ]);

  const [saving, setSaving] = useState(false);
  const { showSuccess } = useToast();

  const toggleDay = (dayName: string) => {
    setSchedule((prev) =>
      prev.map((d) => (d.day === dayName ? { ...d, active: !d.active } : d))
    );
  };

  const handleSave = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      showSuccess('Availability Saved! ⏱️', 'Students can now book your active time slots.');
      router.back();
    }, 600);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Manage Availability" subtitle="Set weekly consultation time slots" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Buffer Info Box */}
        <View style={styles.bufferBox}>
          <Ionicons name="time" size={20} color={Colors.blueDark} style={{ marginRight: 8 }} />
          <Text style={styles.bufferText}>
            15-minute sensory buffer automatically added between sessions.
          </Text>
        </View>

        {schedule.map((d) => (
          <View key={d.day} style={styles.dayCard}>
            <View style={styles.dayHeader}>
              <Text style={styles.dayName}>{d.day}</Text>
              <Pressable
                onPress={() => toggleDay(d.day)}
                style={[styles.toggleBtn, d.active && styles.toggleBtnActive]}
              >
                <Text style={[styles.toggleText, d.active && { color: '#FFFFFF' }]}>
                  {d.active ? 'Active' : 'Off'}
                </Text>
              </Pressable>
            </View>

            {d.active ? (
              <View style={styles.slotsList}>
                {d.slots.map((slot, sIdx) => (
                  <View key={sIdx} style={styles.slotPill}>
                    <Ionicons name="calendar-outline" size={14} color={Colors.textSecondary} style={{ marginRight: 6 }} />
                    <Text style={styles.slotText}>{slot}</Text>
                  </View>
                ))}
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
          size="large"
          style={{ marginTop: 12 }}
        />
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
  bufferBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.blueLight,
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: '#CCE7FF',
    marginBottom: 16,
  },
  bufferText: {
    ...Typography.caption,
    color: Colors.blueDark,
    fontWeight: '700',
    flex: 1,
  },
  dayCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.subtle,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  dayName: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  toggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.full,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  toggleBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  toggleText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  slotsList: {
    gap: 8,
  },
  slotPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  slotText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  dayOffText: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
});
