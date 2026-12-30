import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Input } from '../../../components/common/Input';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { EmptyState } from '../../../components/common/EmptyState';
import { OfflineNoticeBar } from '../../../components/common/OfflineNoticeBar';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useToast } from '../../../context/ToastContext';
import { useIsOnline } from '../../../hooks/useIsOnline';
import { teacherService } from '../../../services/teachers/teacherService';
import { SubjectId, TeacherApplication } from '../../../types';

export default function TeacherApplicationScreen() {
  const { user, refreshSessionFromBackend } = useAuth();
  const { settings } = useAccessibility();
  const { showSuccess, showError } = useToast();
  const isOnline = useIsOnline();

  const [existingApp, setExistingApp] = useState<TeacherApplication | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isReapplying, setIsReapplying] = useState(false);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Eligibility Checklist State
  const [hasCredential, setHasCredential] = useState(false);
  const [pledgeSensorySafe, setPledgeSensorySafe] = useState(false);
  const [understandAdminReview, setUnderstandAdminReview] = useState(false);

  const userName = user?.name || '';
  const userEmail = user?.email || '';

  // Form Fields matching CreateTeacherApplicationDto
  const [fullName, setFullName] = useState(userName);
  const [email, setEmail] = useState(userEmail);
  const [qualifications, setQualifications] = useState('');
  const [experienceYears, setExperienceYears] = useState('3');
  const [coverNote, setCoverNote] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<SubjectId[]>(['math', 'english']);

  const [submitting, setSubmitting] = useState(false);

  const loadApplications = useCallback(async () => {
    if (!isOnline) {
      setLoadingInitial(false);
      return;
    }
    setLoadError(null);
    try {
      const apps = await teacherService.getMyTeacherApplications();
      const latest = apps[0] || null;
      setExistingApp(latest);
      if (latest) {
        setFullName(latest.fullName || userName);
        setEmail(latest.email || userEmail);
        setQualifications(latest.qualifications || '');
        setExperienceYears(String(latest.experienceYears ?? 0));
        setCoverNote(latest.coverNote || '');
        if (latest.subjects?.length) {
          setSelectedSubjects(latest.subjects);
        }
      }
    } catch (e: any) {
      setLoadError(e?.message || 'Could not load your application status.');
    } finally {
      setLoadingInitial(false);
    }
  }, [isOnline, userName, userEmail]);

  useFocusEffect(
    useCallback(() => {
      void loadApplications();
    }, [loadApplications])
  );

  const toggleSubject = (s: SubjectId) => {
    if (selectedSubjects.includes(s)) {
      if (selectedSubjects.length > 1) {
        setSelectedSubjects(selectedSubjects.filter((x) => x !== s));
      }
    } else {
      setSelectedSubjects([...selectedSubjects, s]);
    }
  };

  const handleStep1Continue = () => {
    if (!hasCredential || !pledgeSensorySafe || !understandAdminReview) {
      showError('Please confirm all eligibility requirements to proceed.');
      return;
    }
    setCurrentStep(2);
  };

  const handleStep2Continue = () => {
    if (!fullName.trim()) {
      showError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      showError('Please enter a valid contact email.');
      return;
    }
    if (!qualifications.trim()) {
      showError('Please enter your degrees or teaching credentials.');
      return;
    }
    const years = parseInt(experienceYears, 10);
    if (Number.isNaN(years) || years < 0 || years > 60) {
      showError('Experience years must be between 0 and 60.');
      return;
    }
    setCurrentStep(3);
  };

  const handleSubmit = async () => {
    if (!isOnline) {
      showError('Submitting a teacher application requires an internet connection.');
      return;
    }
    setSubmitting(true);
    try {
      const app = await teacherService.submitTeacherApplication({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        qualifications: qualifications.trim(),
        experienceYears: Math.max(0, Math.min(60, parseInt(experienceYears, 10) || 0)),
        subjects: selectedSubjects,
        coverNote: coverNote.trim() || undefined,
      });

      setExistingApp(app);
      setIsReapplying(false);
      await refreshSessionFromBackend().catch(() => {});
      showSuccess(
        'Application Submitted',
        'Your application is pending Admin review. Your account role has not changed.'
      );
    } catch (e: any) {
      showError(e?.message || 'Could not submit application. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReapply = () => {
    setIsReapplying(true);
    setCurrentStep(1);
    setHasCredential(false);
    setPledgeSensorySafe(false);
    setUnderstandAdminReview(false);
  };

  if (loadingInitial) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Teacher Application" showBack />
        <View style={{ padding: 24 }}>
          <EmptyState
            title="Loading application status..."
            message="Checking your submitted educator application."
          />
        </View>
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Teacher Application" showBack />
        <View style={{ padding: 24 }}>
          <EmptyState
            title="Could not check status"
            message={loadError}
            actionTitle="Try Again"
            onAction={() => {
              setLoadingInitial(true);
              void loadApplications();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const effectiveStatus = !isReapplying ? existingApp?.status : undefined;

  // STATE 1: APPROVED (by Admin — teacher role provisioned separately by Admin)
  if (effectiveStatus === 'APPROVED') {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Teacher Application" subtitle="Admin Review Complete" showBack />
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <View style={styles.iconCircleApproved}>
              <Ionicons name="checkmark-circle" size={54} color={Colors.primary} />
            </View>

            <View style={{ alignItems: 'center', marginBottom: 12 }}>
              <StatusBadge status="APPROVED" />
            </View>

            <Text
              style={[
                styles.headline,
                { fontSize: Typography.heading.fontSize * settings.textScaleMultiplier },
              ]}
            >
              Application Approved
            </Text>

            <Text style={styles.bodyText}>
              An administrator approved your educator application. Teacher accounts are provisioned by an administrator; once activated on your account, refresh your session to enter Teacher mode.
            </Text>

            <PrimaryButton
              title="REFRESH ACCOUNT STATUS"
              onPress={async () => {
                setSubmitting(true);
                await refreshSessionFromBackend().catch(() => {});
                setSubmitting(false);
              }}
              loading={submitting}
              size="large"
              style={{ marginTop: 16 }}
            />

            <SecondaryButton
              title="Return to Student Profile"
              onPress={() => router.replace('/(student)/profile')}
              size="large"
              style={{ marginTop: 10 }}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // STATE 2: PENDING
  if (effectiveStatus === 'PENDING' && existingApp) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Teacher Application" subtitle="Application Under Review" showBack />
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <View style={styles.iconCirclePending}>
              <Ionicons name="hourglass-outline" size={50} color={Colors.yellowDark} />
            </View>

            <View style={{ alignItems: 'center', marginBottom: 10 }}>
              <StatusBadge status="PENDING" />
            </View>

            <Text
              style={[
                styles.headline,
                { fontSize: Typography.heading.fontSize * settings.textScaleMultiplier },
              ]}
            >
              Pending Admin Review
            </Text>

            <Text style={styles.bodyText}>
              Teachers are verified and provisioned by an administrator. You can continue using Lumina normally while your application is reviewed.
            </Text>

            <View style={styles.summaryBox}>
              <Text style={styles.summaryTitle}>SUBMITTED DETAILS</Text>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Name:</Text>
                <Text style={styles.summaryVal}>{existingApp.fullName}</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Qualifications:</Text>
                <Text style={styles.summaryVal}>{existingApp.qualifications}</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Experience:</Text>
                <Text style={styles.summaryVal}>{existingApp.experienceYears} Years</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Subjects:</Text>
                <Text style={styles.summaryVal}>
                  {existingApp.subjects.map((s) => s.toUpperCase()).join(', ')}
                </Text>
              </View>
            </View>

            <PrimaryButton
              title="RETURN TO PROFILE"
              onPress={() => router.replace('/(student)/profile')}
              size="large"
              style={{ marginTop: 20 }}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // STATE 3: REJECTED
  if (effectiveStatus === 'REJECTED' && existingApp) {
    const reason =
      existingApp.rejectionReason ||
      'Additional certified special education or teaching credentials are required.';

    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Teacher Application" subtitle="Application Status" showBack />
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <View style={styles.iconCircleRejected}>
              <Ionicons name="alert-circle-outline" size={50} color={Colors.red} />
            </View>

            <View style={{ alignItems: 'center', marginBottom: 10 }}>
              <StatusBadge status="REJECTED" />
            </View>

            <Text
              style={[
                styles.headline,
                { fontSize: Typography.heading.fontSize * settings.textScaleMultiplier },
              ]}
            >
              Application Not Approved
            </Text>

            <Text style={styles.bodyText}>
              Your teacher application was reviewed by the Lumina Admin team. Please review the notes below before re-applying.
            </Text>

            <View style={styles.rejectionReasonBox}>
              <Text style={styles.rejectionReasonLabel}>ADMIN REVIEW FEEDBACK:</Text>
              <Text style={styles.rejectionReasonText}>{reason}</Text>
            </View>

            <PrimaryButton
              title="REVISE & RE-APPLY"
              onPress={handleReapply}
              disabled={!isOnline}
              size="large"
              style={{ marginTop: 12 }}
            />

            <SecondaryButton
              title="Return to Student Profile"
              onPress={() => router.replace('/(student)/profile')}
              size="large"
              style={{ marginTop: 10 }}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // STATE 4: APPLICATION WIZARD
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Teacher Application"
        subtitle={`Step ${currentStep} of 3: ${
          currentStep === 1
            ? 'Eligibility & Pledge'
            : currentStep === 2
              ? 'Credentials & Subjects'
              : 'Review & Submit'
        }`}
        showBack
      />

      <View style={styles.stepperWrap}>
        {[1, 2, 3].map((step) => (
          <View key={step} style={styles.stepItem}>
            <View
              style={[
                styles.stepCircle,
                currentStep === step && styles.stepCircleActive,
                currentStep > step && styles.stepCircleDone,
              ]}
            >
              {currentStep > step ? (
                <Ionicons name="checkmark" size={14} color="#FFFFFF" />
              ) : (
                <Text
                  style={[
                    styles.stepNum,
                    (currentStep === step || currentStep > step) && { color: '#FFFFFF' },
                  ]}
                >
                  {step}
                </Text>
              )}
            </View>
            <Text
              style={[
                styles.stepLabel,
                currentStep === step && { color: Colors.ink, fontWeight: '800' },
              ]}
            >
              {step === 1 ? 'Eligibility' : step === 2 ? 'Details' : 'Review'}
            </Text>
          </View>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {!isOnline ? (
          <OfflineNoticeBar
            message="Submitting a teacher application needs an internet connection."
            style={{ marginBottom: 14 }}
          />
        ) : null}

        {currentStep === 1 && (
          <View style={styles.card}>
            <View style={styles.infoBanner}>
              <Ionicons name="shield-checkmark" size={24} color={Colors.lavenderDark} style={{ marginRight: 10 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoTitle}>Admin-Provisioned Educator Accounts</Text>
                <Text style={styles.infoText}>
                  Submitting an application requests an admin review. Educator accounts and roles are provisioned exclusively by Lumina administrators.
                </Text>
              </View>
            </View>

            <Text style={styles.sectionHeader}>ELIGIBILITY CHECKLIST</Text>

            <Pressable
              onPress={() => setHasCredential(!hasCredential)}
              style={[styles.checkRow, hasCredential && styles.checkRowActive]}
            >
              <Ionicons
                name={hasCredential ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={hasCredential ? Colors.ink : Colors.textMuted}
                style={{ marginRight: 12 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.checkTitle}>Accredited Credentials</Text>
                <Text style={styles.checkDesc}>
                  I hold a relevant degree, special education certification, BCBA, SLP, or verified teaching qualification.
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => setPledgeSensorySafe(!pledgeSensorySafe)}
              style={[styles.checkRow, pledgeSensorySafe && styles.checkRowActive]}
            >
              <Ionicons
                name={pledgeSensorySafe ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={pledgeSensorySafe ? Colors.ink : Colors.textMuted}
                style={{ marginRight: 12 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.checkTitle}>Calm Teaching Pledge</Text>
                <Text style={styles.checkDesc}>
                  I commit to calm vocal tone, predictable structure, and sensory-safe guidance for autistic learners.
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => setUnderstandAdminReview(!understandAdminReview)}
              style={[styles.checkRow, understandAdminReview && styles.checkRowActive]}
            >
              <Ionicons
                name={understandAdminReview ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={understandAdminReview ? Colors.ink : Colors.textMuted}
                style={{ marginRight: 12 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.checkTitle}>Admin Provisioning Process</Text>
                <Text style={styles.checkDesc}>
                  I understand this form submits a review request only and does not grant educator access immediately.
                </Text>
              </View>
            </Pressable>

            <PrimaryButton
              title="CONTINUE TO APPLICATION FORM"
              onPress={handleStep1Continue}
              size="large"
            />
          </View>
        )}

        {currentStep === 2 && (
          <View style={styles.card}>
            <Input
              label="Full Name"
              placeholder="e.g. Priya Nair"
              value={fullName}
              onChangeText={setFullName}
            />

            <Input
              label="Contact Email"
              placeholder="e.g. priya@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />

            <Input
              label="Degrees, Certifications & Credentials"
              placeholder="e.g. M.Ed. Special Education, BCBA"
              value={qualifications}
              onChangeText={setQualifications}
            />

            <Input
              label="Years of Experience (0–60)"
              placeholder="e.g. 5"
              keyboardType="number-pad"
              value={experienceYears}
              onChangeText={setExperienceYears}
            />

            <Text style={styles.sectionLabel}>SUBJECTS YOU CAN SUPPORT</Text>
            <View style={styles.subjectsRow}>
              {[
                { id: 'math' as SubjectId, label: 'Mathematics' },
                { id: 'english' as SubjectId, label: 'English' },
                { id: 'general' as SubjectId, label: 'General Knowledge' },
                { id: 'lifeskills' as SubjectId, label: 'Life Skills' },
              ].map((sub) => {
                const isSelected = selectedSubjects.includes(sub.id);
                return (
                  <Pressable
                    key={sub.id}
                    onPress={() => toggleSubject(sub.id)}
                    style={[styles.subPill, isSelected && styles.subPillActive]}
                  >
                    <Ionicons
                      name={isSelected ? 'checkmark' : 'add'}
                      size={16}
                      color={isSelected ? '#FFFFFF' : Colors.textPrimary}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.subPillText, isSelected && { color: '#FFFFFF', fontWeight: '800' }]}>
                      {sub.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Input
              label="Cover Note (Optional)"
              placeholder="Share your experience supporting neurodivergent learners..."
              value={coverNote}
              onChangeText={setCoverNote}
              multiline
              numberOfLines={3}
              style={{ height: 80, textAlignVertical: 'top' }}
              containerStyle={{ marginTop: 12 }}
            />

            <PrimaryButton
              title="NEXT: REVIEW APPLICATION"
              onPress={handleStep2Continue}
              size="large"
              style={{ marginTop: 16 }}
            />

            <SecondaryButton
              title="Back to Eligibility"
              onPress={() => setCurrentStep(1)}
              size="large"
              style={{ marginTop: 10 }}
            />
          </View>
        )}

        {currentStep === 3 && (
          <View style={styles.card}>
            <Text style={styles.sectionHeader}>APPLICATION SUMMARY</Text>
            <Text style={styles.bodyText}>
              Confirm your details before submitting to Lumina administrators:
            </Text>

            <View style={styles.reviewBox}>
              <View style={styles.reviewItem}>
                <Text style={styles.reviewLabel}>Full Name:</Text>
                <Text style={styles.reviewVal}>{fullName}</Text>
              </View>

              <View style={styles.reviewItem}>
                <Text style={styles.reviewLabel}>Email:</Text>
                <Text style={styles.reviewVal}>{email}</Text>
              </View>

              <View style={styles.reviewItem}>
                <Text style={styles.reviewLabel}>Qualifications:</Text>
                <Text style={styles.reviewVal}>{qualifications}</Text>
              </View>

              <View style={styles.reviewItem}>
                <Text style={styles.reviewLabel}>Experience:</Text>
                <Text style={styles.reviewVal}>{experienceYears} Years</Text>
              </View>

              <View style={styles.reviewItem}>
                <Text style={styles.reviewLabel}>Subjects:</Text>
                <Text style={styles.reviewVal}>
                  {selectedSubjects.map((s) => s.toUpperCase()).join(', ')}
                </Text>
              </View>

              {coverNote.trim() ? (
                <View style={styles.reviewItem}>
                  <Text style={styles.reviewLabel}>Cover Note:</Text>
                  <Text style={styles.reviewVal}>{coverNote}</Text>
                </View>
              ) : null}
            </View>

            <PrimaryButton
              title="SUBMIT APPLICATION FOR REVIEW"
              onPress={handleSubmit}
              loading={submitting}
              disabled={!isOnline || submitting}
              size="large"
              style={{ marginTop: 16 }}
            />

            <SecondaryButton
              title="Edit Details"
              onPress={() => setCurrentStep(2)}
              size="large"
              style={{ marginTop: 10 }}
            />
          </View>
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
    paddingBottom: 40,
  },
  stepperWrap: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  stepItem: {
    alignItems: 'center',
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepCircleActive: {
    backgroundColor: Colors.ink,
  },
  stepCircleDone: {
    backgroundColor: Colors.mintDark,
  },
  stepNum: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textSecondary,
    fontSize: 12,
  },
  stepLabel: {
    ...Typography.small,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xxl,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.lavenderSoft,
    padding: 14,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.lavenderLight,
    marginBottom: 16,
  },
  infoTitle: {
    ...Typography.subtitle,
    color: Colors.lavenderDark,
    marginBottom: 2,
  },
  infoText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  sectionHeader: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.ink,
    marginBottom: 12,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.surfaceMuted,
    padding: 14,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  checkRowActive: {
    borderColor: Colors.ink,
    borderWidth: 1.5,
    backgroundColor: Colors.lavenderSoft,
  },
  checkTitle: {
    ...Typography.subtitle,
    color: Colors.ink,
    marginBottom: 4,
  },
  checkDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  sectionLabel: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.ink,
    marginBottom: 10,
    marginTop: 6,
  },
  subjectsRow: {
    gap: 8,
  },
  subPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  subPillActive: {
    backgroundColor: Colors.ink,
    borderColor: Colors.ink,
  },
  subPillText: {
    ...Typography.body,
    color: Colors.ink,
  },
  reviewBox: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginVertical: 14,
  },
  reviewItem: {
    marginBottom: 10,
  },
  reviewLabel: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  reviewVal: {
    ...Typography.body,
    color: Colors.ink,
  },
  iconCircleApproved: {
    width: 80,
    height: 80,
    borderRadius: Radius.full,
    backgroundColor: Colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  iconCirclePending: {
    width: 80,
    height: 80,
    borderRadius: Radius.full,
    backgroundColor: Colors.butterLight,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  iconCircleRejected: {
    width: 80,
    height: 80,
    borderRadius: Radius.full,
    backgroundColor: Colors.redLight,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  headline: {
    ...Typography.heading,
    textAlign: 'center',
    color: Colors.ink,
    marginBottom: 8,
  },
  bodyText: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 16,
  },
  summaryBox: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginVertical: 10,
  },
  summaryTitle: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginBottom: 10,
  },
  summaryItem: {
    marginBottom: 8,
  },
  summaryLabel: {
    ...Typography.small,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  summaryVal: {
    ...Typography.body,
    color: Colors.ink,
  },
  rejectionReasonBox: {
    backgroundColor: Colors.redLight,
    borderWidth: 1,
    borderColor: '#F9C6CA',
    borderRadius: Radius.xl,
    padding: 14,
    marginBottom: 16,
  },
  rejectionReasonLabel: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.redDark,
    marginBottom: 4,
  },
  rejectionReasonText: {
    ...Typography.body,
    color: Colors.ink,
    lineHeight: 20,
  },
});
