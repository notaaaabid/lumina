import React from 'react';
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FloatingTabBar } from '../../../components/navigation/FloatingTabBar';
import { FloatingAiButton } from '../../../components/navigation/FloatingAiButton';

export default function StudentTabsLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Tabs
      initialRouteName="home"
      tabBar={(props) => (
        <FloatingTabBar
          {...props}
          visibleRouteNames={['home', 'learn', 'assignments', 'progress', 'profile']}
        />
      )}
      screenOptions={{
        headerShown: false,
      }}
    >
      {/* 1. HOME */}
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarLabel: 'Home',
          tabBarAccessibilityLabel: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={21} color={color} />
          ),
        }}
      />

      {/* 2. LEARN */}
      <Tabs.Screen
        name="learn"
        options={{
          title: 'Learn',
          tabBarLabel: 'Learn',
          tabBarAccessibilityLabel: 'Learn',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'book' : 'book-outline'} size={21} color={color} />
          ),
        }}
      />

      {/* 3. ASSIGNMENTS */}
      <Tabs.Screen
        name="assignments"
        options={{
          title: 'Assignments',
          tabBarLabel: 'Assignments',
          tabBarAccessibilityLabel: 'Assignments',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'clipboard' : 'clipboard-outline'} size={21} color={color} />
          ),
        }}
      />

      {/* 4. PROGRESS */}
      <Tabs.Screen
        name="progress"
        options={{
          title: 'Progress',
          tabBarLabel: 'Progress',
          tabBarAccessibilityLabel: 'Progress',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'ribbon' : 'ribbon-outline'} size={21} color={color} />
          ),
        }}
      />

      {/* 5. PROFILE */}
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarAccessibilityLabel: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={21} color={color} />
          ),
        }}
      />
      </Tabs>
      <FloatingAiButton />
    </View>
  );
}
