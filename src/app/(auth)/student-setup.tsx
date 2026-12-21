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
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { HighlightText } from '../../components/common/HighlightText';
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
  const { settings, setTextSize, toggleSoundEffects, toggleHapticFeedback } = useAccessibility();
  const { showSuccess } = useToast();

  const handleNext = async () => {
    if (currentStep < totalSteps) {
      setCurrentStep((prev) => prev + 1);
    } else {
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
            <Ionicons name="chevron-back" size={22} color={Colors.ink} />
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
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
          onPress={() => router.replace('/(student)/assessment')}
          style={styles.skipPill}
          accessibilityLabel="Continue to onboarding assessment"
        >
          <Text style={styles.skipText}>Skip setup</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Step 1: Avatar Selection */}
        {currentStep === 1 && (
          <View style={styles.stepContainer}>
            <HighlightText
              prefix="Choose your "
              highlight="avatar"
              highlightColor={Colors.lavender}
              fontSize={26}
              align="center"
              style={{ marginBottom: 8 }}
            />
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
            <HighlightText
              prefix="How do you "
              highlight="learn"
              suffix=" best?"
              highlightColor={Colors.butter}
              fontSize={26}
              align="center"
              style={{ marginBottom: 8 }}
            />
            <Text style={styles.stepSubtitle}>
              Lumina customizes every lesson to match your comfort.
            </Text>

            <Pressable
              onPress={() => setVisualAids(!visualAids)}
              style={[styles.toggleCard, visualAids && styles.toggleCardActive]}
            >
              <View style={[styles.toggleIconBox, { backgroundColor: Colors.skyLight }]}>
                <Ionicons name="image" size={22} color={Colors.skyDark} />
              </View>
              <View style={styles.toggleTextCol}>
                <Text style={styles.toggleTitle}>Visual Pictures & Color Blocks</Text>
                <Text style={styles.toggleDesc}>Show visual diagrams and icons alongside words</Text>
              </View>
              <Ionicons
                name={visualAids ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={visualAids ? Colors.ink : Colors.textMuted}
              />
            </Pressable>

            <Pressable
              onPress={() => setAudioPrompt(!audioPrompt)}
              style={[styles.toggleCard, audioPrompt && styles.toggleCardActive]}
            >
              <View style={[styles.toggleIconBox, { backgroundColor: Colors.lavenderLight }]}>
                <Ionicons name="volume-high" size={22} color={Colors.lavenderDark} />
              </View>
              <View style={styles.toggleTextCol}>
                <Text style={styles.toggleTitle}>Audio Prompts & Read-Aloud</Text>
                <Text style={styles.toggleDesc}>Offer gentle read-aloud buttons for all text</Text>
              </View>
              <Ionicons
                name={audioPrompt ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={audioPrompt ? Colors.ink : Colors.textMuted}
              />
            </Pressable>
          </View>
        )}

        {/* Step 3: Accessibility Settings */}
        {currentStep === 3 && (
          <View style={styles.stepContainer}>
            <HighlightText
              prefix="Sensory "
              highlight="comfort"
              highlightColor={Colors.mint}
              fontSize={26}
              align="center"
              style={{ marginBottom: 8 }}
            />
            <Text style={styles.stepSubtitle}>
              Customize text size, gentle sound chimes, and haptic feedback.
            </Text>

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
                        isSelected && { color: '#FFFFFF', fontWeight: '800' },
                      ]}
                    >
                      {size === 'STANDARD' ? 'Normal' : size === 'LARGE' ? 'Large' : 'Extra Lg'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={toggleSoundEffects}
              style={[styles.toggleCard, settings.soundEnabled && styles.toggleCardActive]}
            >
              <View style={[styles.toggleIconBox, { backgroundColor: Colors.lavenderLight }]}>
                <Ionicons name="volume-medium-outline" size={22} color={Colors.lavenderDark} />
              </View>
              <View style={styles.toggleTextCol}>
                <Text style={styles.toggleTitle}>Sound Effects & Chimes</Text>
                <Text style={styles.toggleDesc}>
                  Plays gentle sounds for correct answers, achievements and learning milestones.
                </Text>
              </View>
              <Ionicons
                name={settings.soundEnabled ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={settings.soundEnabled ? Colors.ink : Colors.textMuted}
              />
            </Pressable>

            <Pressable
              onPress={toggleHapticFeedback}
              style={[styles.toggleCard, settings.hapticsEnabled && styles.toggleCardActive]}
            >
              <View style={[styles.toggleIconBox, { backgroundColor: Colors.mintLight }]}>
                <Ionicons name="phone-portrait-outline" size={22} color={Colors.mintDark} />
              </View>
              <View style={styles.toggleTextCol}>
                <Text style={styles.toggleTitle}>Haptic Feedback</Text>
                <Text style={styles.toggleDesc}>
                  Provides gentle vibrations for learning interactions and achievements.
                </Text>
              </View>
              <Ionicons
                name={settings.hapticsEnabled ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={settings.hapticsEnabled ? Colors.ink : Colors.textMuted}
              />
            </Pressable>
          </View>
        )}

        {/* Step 4: Daily Goal */}
        {currentStep === 4 && (
          <View style={styles.stepContainer}>
            <HighlightText
              prefix="Pick a calm "
              highlight="daily goal"
              highlightColor={Colors.orchid}
              fontSize={26}
              align="center"
              style={{ marginBottom: 8 }}
            />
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
                    <Text style={styles.goalLabel}>{opt.label}</Text>
                    <Text style={styles.goalDesc}>{opt.desc}</Text>
                  </View>
                  <Ionicons
                    name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={24}
                    color={isSelected ? Colors.ink : Colors.textMuted}
                  />
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Step 5: Subjects of Interest */}
        {currentStep === 5 && (
          <View style={styles.stepContainer}>
            <HighlightText
              prefix="Subjects that "
              highlight="excite"
              suffix=" you"
              highlightColor={Colors.butter}
              fontSize={26}
              align="center"
              style={{ marginBottom: 8 }}
            />
            <Text style={styles.stepSubtitle}>
              Select the topics you would like to explore first.
            </Text>

            <View style={styles.subjectList}>
              {[
                { id: 'math' as SubjectId, label: 'Mathematics', bg: Colors.skyLight, iconColor: Colors.skyDark, icon: 'calculator' },
                { id: 'english' as SubjectId, label: 'English & Literacy', bg: Colors.lavenderLight, iconColor: Colors.lavenderDark, icon: 'book' },
                { id: 'general' as SubjectId, label: 'General Knowledge', bg: Colors.butterLight, iconColor: Colors.butterDark, icon: 'compass' },
                { id: 'lifeskills' as SubjectId, label: 'Life Skills & Routine', bg: Colors.peachLight, iconColor: Colors.peachDark, icon: 'heart' },
              ].map((sub) => {
                const isSelected = selectedSubjects.includes(sub.id);
                return (
                  <Pressable
                    key={sub.id}
                    onPress={() => toggleSubject(sub.id)}
                    style={[styles.subjectCard, isSelected && styles.subjectCardSelected]}
                  >
                    <View style={[styles.subjectIcon, { backgroundColor: sub.bg }]}>
                      <Ionicons name={sub.icon as any} size={22} color={sub.iconColor} />
                    </View>
                    <Text style={styles.subjectCardText}>{sub.label}</Text>
                    <Ionicons
                      name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                      size={24}
                      color={isSelected ? Colors.ink : Colors.textMuted}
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
          title={currentStep === totalSteps ? 'Start Initial Assessment' : 'Continue'}
          onPress={handleNext}
          size="large"
          trailingIcon={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  stepIndicator: {
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 12,
  },
  stepText: {
    ...Typography.small,
    color: Colors.textSecondary,
    marginBottom: 6,
    fontWeight: '700',
  },
  progressBar: {
    width: 140,
    height: 6,
    backgroundColor: '#E5E2F0',
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.ink,
    borderRadius: Radius.full,
  },
  skipPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  skipText: {
    ...Typography.caption,
    color: Colors.ink,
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
    gap: 14,
  },
  avatarBox: {
    width: 76,
    height: 76,
    borderRadius: Radius.xl,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  avatarBoxSelected: {
    borderColor: Colors.ink,
    backgroundColor: Colors.lavenderLight,
    borderWidth: 2,
  },
  avatarEmoji: {
    fontSize: 36,
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  toggleCardActive: {
    borderColor: Colors.ink,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
  },
  toggleIconBox: {
    width: 44,
    height: 44,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleTextCol: {
    flex: 1,
    marginHorizontal: 12,
  },
  toggleTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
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
    borderRadius: Radius.full,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  textSizeBtnActive: {
    borderColor: Colors.ink,
    backgroundColor: Colors.ink,
  },
  textSizeBtnText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.ink,
  },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  goalCardActive: {
    borderColor: Colors.ink,
    borderWidth: 1.5,
    backgroundColor: Colors.lavenderSoft,
  },
  goalInfo: {
    flex: 1,
  },
  goalLabel: {
    ...Typography.subtitle,
    color: Colors.ink,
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
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  subjectCardSelected: {
    borderColor: Colors.ink,
    borderWidth: 1.5,
    backgroundColor: Colors.lavenderSoft,
  },
  subjectIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  subjectCardText: {
    ...Typography.subtitle,
    color: Colors.ink,
    flex: 1,
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: Colors.background,
  },
});
