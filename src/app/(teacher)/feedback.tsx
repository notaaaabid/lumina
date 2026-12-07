import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { PrimaryButton } from '../../components/common/PrimaryButton';

export default function TeacherFeedbackScreen() {
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Session Feedback"
        subtitle="Educational guidance & private clinical notes"
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.topCard}>
          <Text style={styles.topTitle}>Student Consultations</Text>
          <Text style={styles.topDesc}>
            Provide structured evaluation following video sessions. Keep student-visible encouragement separate from private notes.
          </Text>

          <PrimaryButton
            title="WRITE NEW FEEDBACK"
            onPress={() => router.push('/(teacher)/feedback/create')}
            size="large"
            style={{ marginTop: 12 }}
          />
        </View>

        <Text style={styles.sectionTitle}>Recent Evaluated Sessions</Text>

        {/* Feedback Record 1 */}
        <View style={styles.recordCard}>
          <View style={styles.recordHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.studentName}>Alex Rivera</Text>
              <Text style={styles.topicText}>Visual Addition with Color Blocks</Text>
            </View>
            <View style={styles.levelPill}>
              <Text style={styles.levelText}>EXCELLENT</Text>
            </View>
          </View>

          <Text style={styles.notesLabel}>STUDENT-VISIBLE NOTES:</Text>
          <Text style={styles.notesText}>
            "Alex did a fantastic job recognizing patterns with colorful blocks! Wonderful focus and great self-regulation during our 45-minute lesson."
          </Text>

          <View style={styles.privateBox}>
            <Ionicons name="lock-closed" size={13} color={Colors.tealDark} style={{ marginRight: 6 }} />
            <Text style={styles.privateLabel}>PRIVATE TEACHER NOTE:</Text>
          </View>
          <Text style={styles.privateText}>
            "Alex responded exceptionally well to the 3-step visual timer. Continue using high-contrast block cards for multi-step addition."
          </Text>
        </View>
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
  topCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 20,
    ...Shadows.card,
  },
  topTitle: {
    ...Typography.title,
    color: Colors.textPrimary,
  },
  topDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: 4,
    lineHeight: 22,
  },
  sectionTitle: {
    ...Typography.title,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  recordCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.subtle,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  studentName: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  topicText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  levelPill: {
    backgroundColor: '#E5F9D3',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  levelText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.primaryDark,
    fontSize: 10,
  },
  notesLabel: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 9,
    marginBottom: 4,
  },
  notesText: {
    ...Typography.body,
    color: Colors.textPrimary,
    lineHeight: 20,
    marginBottom: 12,
  },
  privateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  privateLabel: {
    ...Typography.small,
    color: Colors.tealDark,
    fontSize: 9,
    fontWeight: '800',
  },
  privateText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    fontStyle: 'italic',
  },
});
