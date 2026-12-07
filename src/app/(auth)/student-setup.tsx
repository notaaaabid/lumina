import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SecondaryButton } from '../../components/common/SecondaryButton';
import { useAuth } from '../../context/AuthContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useToast } from '../../context/ToastContext';
import { SubjectId } from '../../types';

const AVATAR_OPTIONS = ['🌱', '🌟', '🚀', '🎨', '🦁', '🦉', '🐬', '🌈'];

const GOAL_OPTIONS = [
  { minutes: 10, label: '10 mins / day', desc: 'Gentle & relaxed pace' },
  { minutes: 15, label: '15 mins / day', desc: 'Steady balanced rhythm (Recommended)' },
  { minutes: 20, label: '20 mins / day', desc: 'Active daily focus' },
  { minutes: 30, label: '30 mins / day', desc: 'Deep learning exploration' },
];

export default function StudentSetupScreen() {
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 5;

  const [selectedAvatar, setSelectedAvatar] = useState('🌱');
  const [selectedGoal, setSelectedGoal] = useState(15);
  const [visualAids, setVisualAids] = useState(true);
  const [audioPrompt, setAudioPrompt] = useState(true);
  const [selectedSubjects, setSelectedSubjects] = useState<SubjectId[]>(['math', 'english']);

  const { updateStudentProfile } = useAuth();
  const { settings, setTextSize, toggleSimpleInterface, toggleReducedAnimation } = useAccessibility();
  const { showSuccess } = useToast();

  const handleNext = async () => {
    if (currentStep < totalSteps) {
      setCurrentStep((prev) => prev + 1);
    } else {
      // Complete setup
      await updateStudentProfile({
        dailyGoalMinutes: selectedGoal,
        favoriteSubjects: selectedSubjects,
        learningPreferences: {
          visualAids,
          audioAssistance: audioPrompt,
          handsOnPractice: true,
          simplifiedInterface: settings.simpleInterface,
          pacePreference: 'RELAXED',
        },
      });

      showSuccess('Profile Ready! 🎉', 'Welcome to Lumina. Let’s take your calm diagnostic check!');
      router.replace('/(student)/assessment');
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const toggleSubject = (s: SubjectId) => {
    if (selectedSubjects.includes(s)) {
      if (selectedSubjects.length > 1) {
        setSelectedSubjects(selectedSubjects.filter((x) => x !== s));
      }
    } else {
      setSelectedSubjects([...selectedSubjects, s]);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Header Bar */}
      <View style={styles.topBar}>
        {currentStep > 1 ? (
          <Pressable onPress={handleBack} style={styles.backBtn} accessibilityLabel="Back">
            <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
          </Pressable>
        ) : (
          <View style={{ width: 40 }} />
        )}

        <View style={styles.stepIndicator}>
          <Text style={styles.stepText}>
            Step {currentStep} of {totalSteps}
          </Text>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                { width: `${(currentStep / totalSteps) * 100}%` },
              ]}
            />
          </View>
        </View>

        <Pressable
          onPress={() => router.replace('/(student)/home')}
          style={styles.skipBtn}
          accessibilityLabel="Skip setup"
        >
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Step 1: Avatar Selection */}
        {currentStep === 1 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Choose your companion avatar</Text>
            <Text style={styles.stepSubtitle}>
              Pick a friendly icon that represents your learning spirit.
            </Text>

            <View style={styles.avatarGrid}>
              {AVATAR_OPTIONS.map((emoji) => {
                const isSelected = emoji === selectedAvatar;
                return (
                  <Pressable
                    key={emoji}
                    onPress={() => setSelectedAvatar(emoji)}
                    style={[styles.avatarBox, isSelected && styles.avatarBoxSelected]}
                  >
                    <Text style={styles.avatarEmoji}>{emoji}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* Step 2: Learning Preferences */}
        {currentStep === 2 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>How do you learn best?</Text>
            <Text style={styles.stepSubtitle}>
              Lumina customizes every lesson to match your comfort.
            </Text>

            <Pressable
              onPress={() => setVisualAids(!visualAids)}
              style={[styles.toggleCard, visualAids && styles.toggleCardActive]}
            >
              <Ionicons
                name="image"
                size={24}
                color={visualAids ? Colors.primaryDark : Colors.textSecondary}
              />
              <View style={styles.toggleTextCol}>
                <Text style={styles.toggleTitle}>Visual Pictures & Color Blocks</Text>
                <Text style={styles.toggleDesc}>Show visual diagrams and icons alongside words</Text>
              </View>
              <Ionicons
                name={visualAids ? 'checkbox' : 'square-outline'}
                size={24}
                color={visualAids ? Colors.primary : Colors.textMuted}
              />
            </Pressable>

            <Pressable
              onPress={() => setAudioPrompt(!audioPrompt)}
              style={[styles.toggleCard, audioPrompt && styles.toggleCardActive]}
            >
              <Ionicons
                name="volume-high"
                size={24}
                color={audioPrompt ? Colors.primaryDark : Colors.textSecondary}
              />
              <View style={styles.toggleTextCol}>
                <Text style={styles.toggleTitle}>Audio Prompts & Read-Aloud</Text>
                <Text style={styles.toggleDesc}>Offer gentle read-aloud buttons for all text</Text>
              </View>
              <Ionicons
                name={audioPrompt ? 'checkbox' : 'square-outline'}
                size={24}
                color={audioPrompt ? Colors.primary : Colors.textMuted}
              />
            </Pressable>
          </View>
        )}

        {/* Step 3: Accessibility Settings */}
        {currentStep === 3 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Sensory & Display Comfort</Text>
            <Text style={styles.stepSubtitle}>
              Customize text size, simplified interface, and animations.
            </Text>

            {/* Text Size */}
            <Text style={styles.sectionLabel}>TEXT SIZE</Text>
            <View style={styles.textSizeRow}>
              {(['STANDARD', 'LARGE', 'EXTRA_LARGE'] as const).map((size) => {
                const isSelected = settings.textSize === size;
                return (
                  <Pressable
                    key={size}
                    onPress={() => setTextSize(size)}
                    style={[styles.textSizeBtn, isSelected && styles.textSizeBtnActive]}
                  >
                    <Text
                      style={[
                        styles.textSizeBtnText,
                        isSelected && { color: Colors.primaryDark, fontWeight: '800' },
                      ]}
                    >
                      {size === 'STANDARD' ? 'Normal' : size === 'LARGE' ? 'Large' : 'Extra Lg'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Simple Interface Mode */}
            <Pressable
              onPress={toggleSimpleInterface}
              style={[styles.toggleCard, settings.simpleInterface && styles.toggleCardActive]}
            >
              <Ionicons
                name="sparkles-outline"
                size={24}
                color={settings.simpleInterface ? Colors.primaryDark : Colors.textSecondary}
              />
              <View style={styles.toggleTextCol}>
                <Text style={styles.toggleTitle}>Simple Interface Mode</Text>
                <Text style={styles.toggleDesc}>
                  Removes visual clutter, extra badges, and increases breathing room
                </Text>
              </View>
              <Ionicons
                name={settings.simpleInterface ? 'checkbox' : 'square-outline'}
                size={24}
                color={settings.simpleInterface ? Colors.primary : Colors.textMuted}
              />
            </Pressable>

            {/* Reduced Animation */}
            <Pressable
              onPress={toggleReducedAnimation}
              style={[styles.toggleCard, settings.reducedAnimation && styles.toggleCardActive]}
            >
              <Ionicons
                name="pause-circle-outline"
                size={24}
                color={settings.reducedAnimation ? Colors.primaryDark : Colors.textSecondary}
              />
              <View style={styles.toggleTextCol}>
                <Text style={styles.toggleTitle}>Reduced Animation</Text>
                <Text style={styles.toggleDesc}>Minimizes screen motion and pulsing effects</Text>
              </View>
              <Ionicons
                name={settings.reducedAnimation ? 'checkbox' : 'square-outline'}
                size={24}
                color={settings.reducedAnimation ? Colors.primary : Colors.textMuted}
              />
            </Pressable>
          </View>
        )}

        {/* Step 4: Daily Goal */}
        {currentStep === 4 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Pick a calm daily goal</Text>
            <Text style={styles.stepSubtitle}>
              You can always adjust this later. There is never any penalty for missed goals!
            </Text>

            {GOAL_OPTIONS.map((opt) => {
              const isSelected = selectedGoal === opt.minutes;
              return (
                <Pressable
                  key={opt.minutes}
                  onPress={() => setSelectedGoal(opt.minutes)}
                  style={[styles.goalCard, isSelected && styles.goalCardActive]}
                >
                  <View style={styles.goalInfo}>
                    <Text style={[styles.goalLabel, isSelected && { color: Colors.primaryDark }]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.goalDesc}>{opt.desc}</Text>
                  </View>
                  <Ionicons
                    name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                    color={isSelected ? Colors.primary : Colors.textMuted}
                  />
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Step 5: Subjects of Interest */}
        {currentStep === 5 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Which subjects excite you?</Text>
            <Text style={styles.stepSubtitle}>
              Select the topics you would like to explore first.
            </Text>

            <View style={styles.subjectList}>
              {[
                { id: 'math' as SubjectId, label: 'Mathematics', color: Colors.blue, icon: 'calculator' },
                { id: 'english' as SubjectId, label: 'English & Literacy', color: Colors.purple, icon: 'book' },
                { id: 'general' as SubjectId, label: 'General Knowledge', color: Colors.yellowDark, icon: 'compass' },
                { id: 'lifeskills' as SubjectId, label: 'Life Skills & Routine', color: Colors.orange, icon: 'heart' },
              ].map((sub) => {
                const isSelected = selectedSubjects.includes(sub.id);
                return (
                  <Pressable
                    key={sub.id}
                    onPress={() => toggleSubject(sub.id)}
                    style={[styles.subjectCard, isSelected && { borderColor: sub.color, borderWidth: 2.5 }]}
                  >
                    <View style={[styles.subjectIcon, { backgroundColor: sub.color + '20' }]}>
                      <Ionicons name={sub.icon as any} size={24} color={sub.color} />
                    </View>
                    <Text style={styles.subjectCardText}>{sub.label}</Text>
                    <Ionicons
                      name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                      size={22}
                      color={isSelected ? sub.color : Colors.textMuted}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Bottom Navigation Bar */}
      <View style={styles.bottomBar}>
        <PrimaryButton
          title={currentStep === totalSteps ? 'START INITIAL ASSESSMENT' : 'CONTINUE'}
          onPress={handleNext}
          size="large"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F7',
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
  },
  stepIndicator: {
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 12,
  },
  stepText: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginBottom: 4,
    fontWeight: '700',
  },
  progressBar: {
    width: 140,
    height: 6,
    backgroundColor: '#EBEBEB',
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  skipBtn: {
    padding: 8,
  },
  skipText: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
    alignItems: 'center',
  },
  stepContainer: {
    width: '100%',
    maxWidth: 440,
  },
  stepTitle: {
    ...Typography.heading,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  stepSubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 16,
  },
  avatarBox: {
    width: 76,
    height: 76,
    borderRadius: Radius.xl,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E5E5E5',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  avatarBoxSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#F0F9ED',
    borderWidth: 3,
  },
  avatarEmoji: {
    fontSize: 38,
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.subtle,
  },
  toggleCardActive: {
    borderColor: Colors.primary,
    backgroundColor: '#F8FCF5',
  },
  toggleTextCol: {
    flex: 1,
    marginHorizontal: 12,
  },
  toggleTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  toggleDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  sectionLabel: {
    ...Typography.small,
    color: Colors.textMuted,
    fontWeight: '800',
    marginBottom: 8,
  },
  textSizeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  textSizeBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  textSizeBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: '#F0F9ED',
  },
  textSizeBtnText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.subtle,
  },
  goalCardActive: {
    borderColor: Colors.primary,
    backgroundColor: '#F8FCF5',
  },
  goalInfo: {
    flex: 1,
  },
  goalLabel: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  goalDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  subjectList: {
    gap: 10,
  },
  subjectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  subjectIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  subjectCardText: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    flex: 1,
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
});
