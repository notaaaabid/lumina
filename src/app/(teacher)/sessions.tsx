import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { SessionCard } from '../../components/teacher/SessionCard';
import { sessionService } from '../../services/sessions/sessionService';
import { TeacherSession } from '../../types';

export default function TeacherSessionsScreen() {
  const [sessions, setSessions] = useState<TeacherSession[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    const list = await sessionService.getSessions();
    setSessions(list);
  };

  useEffect(() => {
    loadData();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Schedule & Sessions"
        subtitle="Live consultation schedule"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Availability Banner */}
        <View style={styles.availCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.availTitle}>Weekly Teaching Availability</Text>
            <Text style={styles.availDesc}>
              Active slots: Monday, Wednesday, Friday (10:00 AM - 4:45 PM)
            </Text>
          </View>
          <SecondaryButton
            title="Edit Slots"
            onPress={() => router.push('/(teacher)/availability')}
            size="small"
            style={{ width: 110, marginLeft: 10 }}
          />
        </View>

        <Text style={styles.sectionTitle}>Consultation Schedule</Text>

        {sessions.map((sess) => (
          <SessionCard
            key={sess.id}
            session={sess}
            isTeacherRole
            onJoin={() => router.push(`/(teacher)/sessions/call/${sess.id}` as any)}
            onViewFeedback={() => router.push(`/(student)/sessions/${sess.id}` as any)}
          />
        ))}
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
  availCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.lavenderSoft,
    borderRadius: Radius.xxl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.lavenderLight,
    marginBottom: 20,
    ...Shadows.subtle,
  },
  availTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
  },
  availDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionTitle: {
    ...Typography.title,
    color: Colors.ink,
    marginBottom: 12,
  },
});
