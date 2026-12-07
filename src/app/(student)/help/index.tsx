import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { useToast } from '../../../context/ToastContext';

const FAQS = [
  {
    q: 'How does Lumina support autistic and neurodivergent learners?',
    a: 'Lumina removes stressful countdown timers, loud jarring sounds, and harsh failure messaging. We use visual block modeling, optional audio read-aloud, predictable step-by-step routines, and high-contrast simple interfaces.',
  },
  {
    q: 'Does Lumina diagnose autism or medical conditions?',
    a: 'No. Lumina is strictly an educational learning and teacher-support tool. Our initial assessment calibrates learning levels and practice starting points—it never provides medical or psychological diagnoses.',
  },
  {
    q: 'What happens if I lose internet connection?',
    a: 'Your learning progress and completed activities are saved locally on your device. Once your connection returns, Lumina automatically syncs your milestones without losing your streak!',
  },
  {
    q: 'How do I book a teacher consultation?',
    a: 'Visit the "Teachers" tab, select an educator that matches your learning style, pick a calm available slot, and confirm. You can join the LiveKit video call right inside Lumina.',
  },
];

export default function HelpScreen() {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);
  const { showSuccess } = useToast();

  const toggleFaq = (idx: number) => {
    setExpandedIdx(expandedIdx === idx ? null : idx);
  };

  const handleContact = () => {
    showSuccess('Message sent to Lumina Support! 📬', 'Our team will reply to your registered email.');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Help & Support" subtitle="Frequently asked questions & assistance" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* About Lumina Banner */}
        <View style={styles.aboutCard}>
          <Text style={styles.brandTitle}>LUMINA</Text>
          <Text style={styles.tagline}>“Learn at your own pace.”</Text>
          <Text style={styles.aboutText}>
            Personalized, AI-assisted, and teacher-supported educational mobile application built specifically for calm, structured neurodivergent learning.
          </Text>
          <Text style={styles.versionText}>Version 1.0.0 • Production Build</Text>
        </View>

        {/* FAQs */}
        <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>

        {FAQS.map((faq, idx) => {
          const isOpen = expandedIdx === idx;
          return (
            <Pressable
              key={idx}
              onPress={() => toggleFaq(idx)}
              style={styles.faqCard}
              accessibilityRole="button"
              accessibilityLabel={faq.q}
            >
              <View style={styles.faqHeader}>
                <Text style={styles.faqQ}>{faq.q}</Text>
                <Ionicons
                  name={isOpen ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={Colors.textSecondary}
                />
              </View>

              {isOpen ? <Text style={styles.faqA}>{faq.a}</Text> : null}
            </Pressable>
          );
        })}

        {/* Contact Support Card */}
        <View style={styles.contactCard}>
          <Ionicons name="chatbubbles-outline" size={32} color={Colors.tealDark} style={{ marginBottom: 8 }} />
          <Text style={styles.contactTitle}>Still need assistance?</Text>
          <Text style={styles.contactSub}>
            Our friendly accessibility and support team is here to assist anytime.
          </Text>

          <PrimaryButton
            title="CONTACT LUMINA SUPPORT"
            onPress={handleContact}
            size="medium"
            variant="blue"
            style={{ marginTop: 12 }}
          />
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
  aboutCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    marginBottom: 20,
    ...Shadows.card,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: 1.5,
  },
  tagline: {
    ...Typography.subtitle,
    color: Colors.primaryDark,
    marginTop: 2,
    marginBottom: 10,
  },
  aboutText: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 12,
  },
  versionText: {
    ...Typography.small,
    color: Colors.textMuted,
  },
  sectionTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  faqCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 10,
    ...Shadows.subtle,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  faqQ: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    flex: 1,
    marginRight: 8,
  },
  faqA: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: 10,
    lineHeight: 22,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    paddingTop: 10,
  },
  contactCard: {
    backgroundColor: Colors.tealLight,
    borderRadius: Radius.xl,
    padding: 20,
    alignItems: 'center',
    marginTop: 16,
    borderWidth: 1.5,
    borderColor: '#BFEFEB',
  },
  contactTitle: {
    ...Typography.subtitle,
    color: Colors.tealDark,
    textAlign: 'center',
  },
  contactSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
});
