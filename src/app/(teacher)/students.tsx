import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { Input } from '../../components/common/Input';
import { FilterChips } from '../../components/navigation/FilterChips';
import { StudentCard } from '../../components/teacher/StudentCard';
import { EmptyState } from '../../components/common/EmptyState';
import { OfflineNoticeBar } from '../../components/common/OfflineNoticeBar';
import { useIsOnline } from '../../hooks/useIsOnline';
import { teacherService, TeacherStudentListItem } from '../../services/teachers/teacherService';
import { LearningLevel } from '../../types';

export default function TeacherStudentsScreen() {
  const isOnline = useIsOnline();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | LearningLevel>('ALL');
  const [students, setStudents] = useState<TeacherStudentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    setErrorMsg(null);
    try {
      const roster = await teacherService.getMyStudents();
      setStudents(roster);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Could not load student roster.');
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [isOnline]);

  useFocusEffect(
    useCallback(() => {
      void loadStudents();
    }, [loadStudents])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStudents();
    setRefreshing(false);
  };

  const filterOptions = [
    { id: 'ALL', label: `All (${students.length})` },
    { id: 'BEGINNER', label: 'Beginner' },
    { id: 'INTERMEDIATE', label: 'Intermediate' },
    { id: 'ADVANCED', label: 'Advanced' },
  ];

  const filteredStudents = students.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (filter !== 'ALL' && s.learningLevel !== filter) return false;
    return true;
  });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Student Roster"
        subtitle="Students connected via sessions or assignments"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        <View style={styles.securityBanner}>
          <Ionicons name="shield-checkmark" size={20} color={Colors.mintDark} style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.securityTitle}>Active Educational Relationships</Text>
            <Text style={styles.securityDesc}>
              Students appear here once they have a session booking or assignment with you.
            </Text>
          </View>
        </View>

        {!isOnline ? (
          <OfflineNoticeBar
            message="Viewing your student roster needs an internet connection. Connect to continue."
            style={{ marginBottom: 14 }}
          />
        ) : null}

        <Input
          placeholder="Search students by name..."
          leadingIcon="search-outline"
          value={search}
          onChangeText={setSearch}
        />

        <FilterChips
          options={filterOptions}
          selectedId={filter}
          onSelect={(val) => setFilter(val as 'ALL' | LearningLevel)}
          style={{ paddingHorizontal: 0, marginBottom: 16 }}
        />

        {errorMsg ? (
          <EmptyState
            title="Could not load students"
            message={errorMsg}
            actionTitle="Try Again"
            onAction={() => {
              setLoading(true);
              void loadStudents();
            }}
          />
        ) : filteredStudents.length === 0 ? (
          <EmptyState
            title={
              !isOnline
                ? 'Student roster is offline'
                : loading
                  ? 'Loading students...'
                  : students.length === 0
                    ? 'No students yet'
                    : 'No students matched'
            }
            message={
              !isOnline
                ? 'Connect to the internet to view your assigned students.'
                : loading
                  ? 'Retrieving student progress records...'
                  : students.length === 0
                    ? 'Students will appear here once they book a session with you.'
                    : 'Try clearing your search or level filter.'
            }
          />
        ) : (
          filteredStudents.map((st) => (
            <StudentCard
              key={st.id}
              id={st.id}
              name={st.name}
              level={st.learningLevel}
              totalXP={st.totalXp}
              completedLessonsCount={st.completedLessonsCount}
              upcomingBookingsCount={st.upcomingBookingsCount}
              pendingAssignmentsCount={st.pendingAssignmentsCount}
              onViewProgress={() => router.push(`/(teacher)/students/${st.id}` as any)}
              onAssignLearning={() =>
                router.push(`/(teacher)/assignments/create?studentId=${st.id}` as any)
              }
            />
          ))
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
  securityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.mintLight,
    padding: 12,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.mint,
    marginBottom: 14,
  },
  securityTitle: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.mintDark,
  },
  securityDesc: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 1,
  },
});
