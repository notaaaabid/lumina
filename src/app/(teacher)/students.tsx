import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { Input } from '../../components/common/Input';
import { FilterChips } from '../../components/navigation/FilterChips';
import { StudentCard } from '../../components/teacher/StudentCard';
import { EmptyState } from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { teacherService, AuthorizedStudent } from '../../services/teachers/teacherService';

export default function TeacherStudentsScreen() {
  const { user } = useAuth();
  const { settings } = useAccessibility();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [students, setStudents] = useState<AuthorizedStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const teacherId = user?.id || 'usr_teacher_sarah_01';

  const loadStudents = async () => {
    try {
      const roster = await teacherService.getAuthorizedStudents(teacherId);
      setStudents(roster);
    } catch {
      setStudents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, [teacherId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStudents();
    setRefreshing(false);
  };

  const filterOptions = [
    { id: 'all', label: `All Authorized (${students.length})` },
    { id: 'math', label: 'Math Focus' },
    { id: 'literacy', label: 'Literacy Focus' },
  ];

  const filteredStudents = students.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (filter === 'math') {
      return s.supportArea.toLowerCase().includes('math');
    }
    if (filter === 'literacy') {
      return (
        s.supportArea.toLowerCase().includes('literacy') ||
        s.supportArea.toLowerCase().includes('vocabulary')
      );
    }
    return true;
  });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Student Roster"
        subtitle="Authorized learners under your educational guidance"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Authorization Security Banner */}
        <View style={styles.securityBanner}>
          <Ionicons name="shield-checkmark" size={20} color={Colors.mintDark} style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.securityTitle}>Enforced Authorization</Text>
            <Text style={styles.securityDesc}>
              Only learners with verified guardian consent and active educational relationships are accessible.
            </Text>
          </View>
        </View>

        <Input
          placeholder="Search authorized learners by name..."
          leadingIcon="search-outline"
          value={search}
          onChangeText={setSearch}
        />

        <FilterChips
          options={filterOptions}
          selectedId={filter}
          onSelect={setFilter}
          style={{ paddingHorizontal: 0, marginBottom: 16 }}
        />

        {filteredStudents.length === 0 ? (
          <EmptyState
            title={loading ? 'Loading roster...' : 'No authorized learners found'}
            message={
              loading
                ? 'Retrieving authorized records from backend...'
                : 'Check your search query or verify your educational matches.'
            }
          />
        ) : (
          filteredStudents.map((st) => (
            <StudentCard
              key={st.id}
              id={st.id}
              name={st.name}
              avatar={st.avatar}
              level={st.level}
              streak={st.streak}
              totalXP={st.totalXP}
              recentTopic={st.recentTopic}
              supportArea={st.supportArea}
              onViewProgress={() => router.push(`/(teacher)/students/${st.id}` as any)}
              onAssignLearning={() => router.push(`/(teacher)/assignments/create?studentId=${st.id}` as any)}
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
