import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FloatingTabBar } from '../../components/navigation/FloatingTabBar';
import { useAuth } from '../../context/AuthContext';

export default function TeacherTabsLayout() {
  const {
    isLoaded,
    isInitialized,
    isSignedIn,
    session,
    role,
    studentProfile,
    accountDisabled,
  } = useAuth();

  if (accountDisabled) {
    return <Redirect href="/(auth)/account-disabled" />;
  }

  if (!isLoaded || !isInitialized) {
    return null;
  }

  if (role === 'ADMIN') {
    return <Redirect href="/(auth)/login" />;
  }

  if (!isSignedIn || !session) {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (role !== 'TEACHER') {
    return (
      <Redirect
        href={
          studentProfile?.onboardingAssessmentCompleted === false
            ? '/(student)/assessment'
            : '/(student)/home'
        }
      />
    );
  }

  return (
    <Tabs
      tabBar={(props) => (
        <FloatingTabBar
          {...props}
          visibleRouteNames={['dashboard', 'students', 'sessions', 'feedback', 'profile']}
        />
      )}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarAccessibilityLabel: 'Dashboard',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="students"
        options={{
          title: 'Students',
          tabBarAccessibilityLabel: 'Students',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'people' : 'people-outline'} size={21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="sessions"
        options={{
          title: 'Sessions',
          tabBarAccessibilityLabel: 'Sessions',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="feedback"
        options={{
          title: 'Feedback',
          tabBarAccessibilityLabel: 'Feedback',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'star' : 'star-outline'} size={21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarAccessibilityLabel: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={21} color={color} />
          ),
        }}
      />
      <Tabs.Screen name="assignments/create" options={{ href: null }} />
      <Tabs.Screen name="availability/index" options={{ href: null }} />
      <Tabs.Screen name="onboarding" options={{ href: null }} />
      <Tabs.Screen name="messaging/index" options={{ href: null }} />
      <Tabs.Screen name="messaging/[studentId]" options={{ href: null }} />
      <Tabs.Screen name="students/[id]" options={{ href: null }} />
      <Tabs.Screen name="feedback/create" options={{ href: null }} />
      <Tabs.Screen name="sessions/call/[id]" options={{ href: null }} />
    </Tabs>
  );
}
