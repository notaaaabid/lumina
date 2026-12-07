import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { Header } from '../../components/navigation/Header';
import { Input } from '../../components/common/Input';
import { FilterChips } from '../../components/navigation/FilterChips';
import { TeacherCard } from '../../components/teacher/TeacherCard';
import { SessionCard } from '../../components/teacher/SessionCard';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { EmptyState } from '../../components/common/EmptyState';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useToast } from '../../context/ToastContext';
import {
  teacherService,
  TeacherListItem,
} from '../../services/teachers/teacherService';
import {
  sessionService,
} from '../../services/sessions/sessionService';
import { TeacherSession, SubjectId } from '../../types';

export default function StudentTeachersScreen() {
  const [activeTab, setActiveTab] = useState<'FIND' | 'SESSIONS'>('FIND');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [teachers, setTeachers] = useState<TeacherListItem[]>([]);
  const [sessions, setSessions] = useState<TeacherSession[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Cancellation modal state
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [sessionToCancel, setSessionToCancel] = useState<TeacherSession | null>(null);

  const { settings } = useAccessibility();
  const { showSuccess, showInfo } = useToast();

  const filterOptions = [
    { id: 'all', label: 'All Specialists' },
    { id: 'math', label: '🔢 Math' },
    { id: 'english', label: '📖 Literacy' },
    { id: 'lifeskills', label: '❤️ Life Skills' },
    { id: 'today', label: '⚡ Available Today' },
  ];

  const loadData = async () => {
    let subFilter: SubjectId | undefined = undefined;
    let todayFilter = false;

    if (selectedFilter === 'math') subFilter = 'math';
    if (selectedFilter === 'english') subFilter = 'english';
    if (selectedFilter === 'lifeskills') subFilter = 'lifeskills';
    if (selectedFilter === 'today') todayFilter = true;

    const list = await teacherService.getTeachers({
      search: searchQuery,
      subject: subFilter,
      availableTodayOnly: todayFilter,
    });
    setTeachers(list);

    const booked = await sessionService.getSessions();
    setSessions(booked);
  };

  useEffect(() => {
    loadData();
  }, [searchQuery, selectedFilter]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleBook = (teacher: TeacherListItem) => {
    router.push(`/(student)/teachers/${teacher.id}` as any);
  };

  const handleCancelPrompt = (session: TeacherSession) => {
    setSessionToCancel(session);
    setCancelModalVisible(true);
  };

  const handleConfirmCancel = async () => {
    if (!sessionToCancel) return;
    await sessionService.cancelSession(sessionToCancel.id);
    setCancelModalVisible(false);
    setSessionToCancel(null);
    showInfo('Session Cancelled', 'Your time slot was freed up without any penalty.');
    await loadData();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Find a Teacher"
        subtitle="1-on-1 sensory-safe consultations"
        showBack
        showNotificationBell
      />

      {/* Main Tabs: Find Teachers vs My Sessions */}
      <View style={styles.tabToggleRow}>
        <Pressable
          onPress={() => setActiveTab('FIND')}
          style={[styles.tabToggleBtn, activeTab === 'FIND' && styles.tabToggleBtnActive]}
        >
          <Text style={[styles.tabToggleText, activeTab === 'FIND' && styles.tabToggleTextActive]}>
            Find Teachers
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('SESSIONS')}
          style={[styles.tabToggleBtn, activeTab === 'SESSIONS' && styles.tabToggleBtnActive]}
        >
          <Text
            style={[styles.tabToggleText, activeTab === 'SESSIONS' && styles.tabToggleTextActive]}
          >
            My Sessions ({sessions.filter((s) => s.status === 'UPCOMING').length})
          </Text>
        </Pressable>
      </View>

      {/* Tab 1: Discovery */}
      {activeTab === 'FIND' && (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
          }
        >
          <Input
            placeholder="Search by name, subject, or teaching style..."
            leadingIcon="search-outline"
            value={searchQuery}
            onChangeText={setSearchQuery}
            containerStyle={{ marginBottom: 8 }}
          />

          <FilterChips
            options={filterOptions}
            selectedId={selectedFilter}
            onSelect={setSelectedFilter}
            style={{ paddingHorizontal: 0, marginBottom: 16 }}
          />

          {teachers.length === 0 ? (
            <EmptyState
              title="No teachers matched"
              message="Try clearing your filters or searching for general subjects."
              actionTitle="Reset Filters"
              onAction={() => {
                setSearchQuery('');
                setSelectedFilter('all');
              }}
            />
          ) : (
            teachers.map((t) => (
              <TeacherCard
                key={t.id}
                teacher={t}
                onBook={() => handleBook(t)}
                onPressProfile={() => handleBook(t)}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* Tab 2: My Booked Sessions */}
      {activeTab === 'SESSIONS' && (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
          }
        >
          {sessions.length === 0 ? (
            <EmptyState
              title="No sessions booked yet"
              message="Connect with a patient teacher for step-by-step guidance."
              actionTitle="Find a Teacher"
              onAction={() => setActiveTab('FIND')}
            />
          ) : (
            sessions.map((sess) => (
              <SessionCard
                key={sess.id}
                session={sess}
                onJoin={() => router.push(`/(student)/sessions/call/${sess.id}` as any)}
                onCancel={sess.status === 'UPCOMING' ? () => handleCancelPrompt(sess) : undefined}
                onViewFeedback={() => router.push(`/(student)/sessions/${sess.id}` as any)}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* Cancel Confirmation Modal */}
      {sessionToCancel && (
        <ConfirmationModal
          visible={cancelModalVisible}
          title="Cancel this session?"
          message={`Are you sure you want to cancel your session with ${sessionToCancel.teacherName} on ${sessionToCancel.date}?`}
          confirmLabel="Yes, Cancel Session"
          cancelLabel="Keep Session"
          confirmVariant="red"
          icon="calendar-outline"
          iconColor={Colors.red}
          onConfirm={handleConfirmCancel}
          onCancel={() => setCancelModalVisible(false)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F7',
  },
  tabToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 10,
  },
  tabToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: Radius.lg,
    backgroundColor: '#F3F4F6',
  },
  tabToggleBtnActive: {
    backgroundColor: Colors.primary,
  },
  tabToggleText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  tabToggleTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
});
