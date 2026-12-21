import React, { useState, useEffect } from 'react';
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
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../constants/theme';
import { Header } from '../../../components/navigation/Header';
import { Input } from '../../../components/common/Input';
import { PrimaryButton } from '../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../components/common/SecondaryButton';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { useAuth } from '../../../context/AuthContext';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { useToast } from '../../../context/ToastContext';
import { teacherService } from '../../../services/teachers/teacherService';
import { SubjectId, TeacherApplicationStatus, TeacherApplication } from '../../../types';

export default function TeacherApplicationScreen() {
  const { user, studentProfile, updateStudentProfile, refreshSessionFromBackend } = useAuth();
  const { settings } = useAccessibility();
  const { showSuccess, showError } = useToast();

  const [existingApp, setExistingApp] = useState<TeacherApplication | null>(null);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1); // 1: Eligibility, 2: Form, 3: Review

  // Eligibility Checklist State
  const [hasCredential, setHasCredential] = useState(false);
  const [pledgeSensorySafe, setPledgeSensorySafe] = useState(false);
  const [understandAdminReview, setUnderstandAdminReview] = useState(false);

  // Form Fields State
  const [qualifications, setQualifications] = useState('');
  const [experienceYears, setExperienceYears] = useState('5');
  const [specialization, setSpecialization] = useState('');
  const [teachingStyle, setTeachingStyle] = useState('Gentle, visual, patient, step-by-step with zero pressure');
  const [availabilityNotes, setAvailabilityNotes] = useState('Weekday afternoons 2:00 PM - 6:00 PM');
  const [selectedSubjects, setSelectedSubjects] = useState<SubjectId[]>(['math', 'english']);

  const [loading, setLoading] = useState(false);

  const status: TeacherApplicationStatus =
    studentProfile?.teacherApplicationStatus || 'NOT_APPLIED';

  useEffect(() => {
    if (user?.id) {
      teacherService.getApplicationByApplicantId(user.id).then((app) => {
        if (app) {
          setExistingApp(app);
          setQualifications(app.qualifications || '');
          setExperienceYears(String(app.experienceYears || 5));
          setSpecialization(app.specialization || '');
          setTeachingStyle(app.teachingStyle || '');
          setAvailabilityNotes(app.availabilityNotes || '');
          setSelectedSubjects(app.subjects || ['math']);
        }
      });
    }
  }, [user?.id, status]);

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
      showError('Please check all eligibility requirements and sensory pledge items to proceed.');
      return;
    }
    setCurrentStep(2);
  };

  const handleStep2Continue = () => {
    if (!qualifications.trim()) {
      showError('Please enter your degrees, certifications, or credentials.');
      return;
    }
    if (!specialization.trim()) {
      showError('Please specify your specialization or focus areas.');
      return;
    }
    setCurrentStep(3);
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const app = await teacherService.submitTeacherApplication({
        applicantId: user?.id || '',
        applicantName: user?.name || 'Learner',
        applicantEmail: user?.email || '',
        qualifications: qualifications.trim(),
        experienceYears: parseInt(experienceYears, 10) || 1,
        subjects: selectedSubjects,
        specialization: specialization.trim(),
        teachingStyle: teachingStyle.trim(),
        availabilityNotes: availabilityNotes.trim(),
      });

      setExistingApp(app);
      await updateStudentProfile({ teacherApplicationStatus: 'PENDING' });
      await refreshSessionFromBackend();

      setLoading(false);
      showSuccess('Application Submitted! 📋', 'Your application is now pending Admin Web App review.');
    } catch {
      setLoading(false);
      showError('Could not submit application. Your data has been preserved.');
    }
  };

  // NOTE (Development): To test the Teacher role, an Admin sets `publicMetadata: { "role": "TEACHER" }`
  // via the Admin portal/Backend API or manually in Clerk Dashboard -> Users -> Metadata -> Public.
  // Submitting this form never changes the authenticated user's role.

  const handleReapply = async () => {
    await updateStudentProfile({
      teacherApplicationStatus: 'NOT_APPLIED',
      teacherApplicationReason: undefined,
    });
    setCurrentStep(1);
    setHasCredential(false);
    setPledgeSensorySafe(false);
    setUnderstandAdminReview(false);
  };

  // --------------------------------------------------------------------------
  // STATE 1: APPROVED
  // --------------------------------------------------------------------------
  if (status === 'APPROVED') {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Teacher Application" subtitle="Verified Lumina Educator" showBack />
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
              Application Approved! 🎉
            </Text>

            <Text style={styles.bodyText}>
              Your educator application was approved by the Lumina Administration team. Once your administrator activates your Teacher role in Clerk, sign back in (or refresh your session) to open the Teacher portal.
            </Text>

            <PrimaryButton
              title="REFRESH ACCOUNT STATUS"
              onPress={async () => {
                setLoading(true);
                await refreshSessionFromBackend();
                setLoading(false);
              }}
              loading={loading}
              size="large"
              style={{ marginTop: 20 }}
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

  // --------------------------------------------------------------------------
  // STATE 2: PENDING
  // --------------------------------------------------------------------------
  if (status === 'PENDING') {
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
              Pending Admin Review 📋
            </Text>

            <Text style={styles.bodyText}>
              Thank you for applying to support learners on Lumina! Our administration team is reviewing your credentials and sensory pledge. You can continue learning as a student in the meantime.
            </Text>

            {existingApp && (
              <View style={styles.summaryBox}>
                <Text style={styles.summaryTitle}>SUBMITTED DETAILS</Text>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Qualifications:</Text>
                  <Text style={styles.summaryVal}>{existingApp.qualifications}</Text>
                </View>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Specialization:</Text>
                  <Text style={styles.summaryVal}>{existingApp.specialization}</Text>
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
            )}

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

  // --------------------------------------------------------------------------
  // STATE 3: REJECTED
  // --------------------------------------------------------------------------
  if (status === 'REJECTED') {
    const reason =
      existingApp?.rejectionReason ||
      studentProfile?.teacherApplicationReason ||
      'Additional certified special education or clinical documentation required.';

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
              Your teacher application was reviewed by the Lumina Admin team. At this time, we are unable to approve your application based on the information provided.
            </Text>

            <View style={styles.rejectionReasonBox}>
              <Text style={styles.rejectionReasonLabel}>ADMIN REVIEW FEEDBACK:</Text>
              <Text style={styles.rejectionReasonText}>{reason}</Text>
            </View>

            <View style={styles.criteriaChecklist}>
              <Text style={styles.criteriaTitle}>Verification Requirements to Review:</Text>
              <Text style={styles.criteriaItem}>• Accredited teaching credential, degree, or BCBA/SLP certification</Text>
              <Text style={styles.criteriaItem}>• Documented experience with neurodivergent or autistic learners</Text>
              <Text style={styles.criteriaItem}>• Commitment to sensory-safe, zero-pressure interaction</Text>
            </View>

            <PrimaryButton
              title="REVISE & RE-APPLY"
              onPress={handleReapply}
              size="large"
              style={{ marginTop: 20 }}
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

  // --------------------------------------------------------------------------
  // STATE 4: APPLICATION WIZARD (NOT_APPLIED / DRAFT)
  // --------------------------------------------------------------------------
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title="Teacher Application"
        subtitle={`Step ${currentStep} of 3: ${
          currentStep === 1
            ? 'Eligibility & Pledge'
            : currentStep === 2
            ? 'Teaching Profile'
            : 'Review & Submit'
        }`}
        showBack
      />

      {/* Wizard Step Indicator */}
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
        {/* ================= STEP 1: ELIGIBILITY ================= */}
        {currentStep === 1 && (
          <View style={styles.card}>
            <View style={styles.infoBanner}>
              <Ionicons name="shield-checkmark" size={24} color={Colors.lavenderDark} style={{ marginRight: 10 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoTitle}>Lumina Educator Standards</Text>
                <Text style={styles.infoText}>
                  Every educator on Lumina is verified to ensure sensory-safe, patient, and scientifically sound guidance for neurodivergent learners.
                </Text>
              </View>
            </View>

            <Text style={styles.sectionHeader}>ELIGIBILITY CHECKLIST & PLEDGE</Text>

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
                  I hold an accredited educational degree, special education certification, BCBA, SLP, or verified tutoring qualification.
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
                <Text style={styles.checkTitle}>Sensory-Safe Teaching Pledge</Text>
                <Text style={styles.checkDesc}>
                  I pledge to respect individual learning paces with zero pressure, calm vocal tone, predictable routines, and sensory accommodations.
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
                <Text style={styles.checkTitle}>Admin Authorization Process</Text>
                <Text style={styles.checkDesc}>
                  I understand that submitting this application puts it in PENDING review by the Admin Web App team.
                </Text>
              </View>
            </Pressable>

            <PrimaryButton
              title="CONTINUE TO APPLICATION FORM"
              onPress={handleStep1Continue}
              size="large"
              style={{ marginTop: 24 }}
            />
          </View>
        )}

        {/* ================= STEP 2: FORM ================= */}
        {currentStep === 2 && (
          <View style={styles.card}>
            <Input
              label="Degrees, Certifications & Credentials"
              placeholder="e.g. M.Ed. Special Education, BCBA, B.S. Cognitive Science"
              value={qualifications}
              onChangeText={setQualifications}
            />

            <Input
              label="Years of Experience in Special Education / Tutoring"
              placeholder="e.g. 5"
              keyboardType="number-pad"
              value={experienceYears}
              onChangeText={setExperienceYears}
            />

            <Input
              label="Specialization & Focus Areas"
              placeholder="e.g. Visual Math, ASD Sensory Routines, Early Literacy"
              value={specialization}
              onChangeText={setSpecialization}
            />

            <Input
              label="Teaching Approach & Philosophy"
              placeholder="e.g. Gentle, step-by-step, zero pressure, highly visual"
              value={teachingStyle}
              onChangeText={setTeachingStyle}
            />

            <Text style={styles.sectionLabel}>SUBJECTS YOU ARE QUALIFIED TO TEACH</Text>
            <View style={styles.subjectsRow}>
              {[
                { id: 'math' as SubjectId, label: 'Mathematics' },
                { id: 'english' as SubjectId, label: 'English & Literacy' },
                { id: 'general' as SubjectId, label: 'General Knowledge' },
                { id: 'lifeskills' as SubjectId, label: 'Life Skills & Routine' },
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
              label="Availability Notes"
              placeholder="e.g. Monday and Wednesday afternoons 2-6 PM"
              value={availabilityNotes}
              onChangeText={setAvailabilityNotes}
              containerStyle={{ marginTop: 12 }}
            />

            <PrimaryButton
              title="NEXT: REVIEW APPLICATION"
              onPress={handleStep2Continue}
              size="large"
              style={{ marginTop: 20 }}
            />

            <SecondaryButton
              title="Back to Eligibility"
              onPress={() => setCurrentStep(1)}
              size="large"
              style={{ marginTop: 10 }}
            />
          </View>
        )}

        {/* ================= STEP 3: REVIEW ================= */}
        {currentStep === 3 && (
          <View style={styles.card}>
            <Text style={styles.sectionHeader}>APPLICATION SUMMARY</Text>
            <Text style={styles.bodyText}>
              Please verify your information before submitting to the Lumina Admin Team:
            </Text>

            <View style={styles.reviewBox}>
              <View style={styles.reviewItem}>
                <Text style={styles.reviewLabel}>Credentials & Degrees:</Text>
                <Text style={styles.reviewVal}>{qualifications}</Text>
              </View>

              <View style={styles.reviewItem}>
                <Text style={styles.reviewLabel}>Experience:</Text>
                <Text style={styles.reviewVal}>{experienceYears} Years</Text>
              </View>

              <View style={styles.reviewItem}>
                <Text style={styles.reviewLabel}>Specialization:</Text>
                <Text style={styles.reviewVal}>{specialization}</Text>
              </View>

              <View style={styles.reviewItem}>
                <Text style={styles.reviewLabel}>Teaching Approach:</Text>
                <Text style={styles.reviewVal}>{teachingStyle}</Text>
              </View>

              <View style={styles.reviewItem}>
                <Text style={styles.reviewLabel}>Subjects:</Text>
                <Text style={styles.reviewVal}>
                  {selectedSubjects.map((s) => s.toUpperCase()).join(', ')}
                </Text>
              </View>

              <View style={styles.reviewItem}>
                <Text style={styles.reviewLabel}>Availability:</Text>
                <Text style={styles.reviewVal}>{availabilityNotes}</Text>
              </View>
            </View>

            <View style={styles.pledgeVerifiedRow}>
              <Ionicons name="shield-checkmark" size={20} color={Colors.primary} style={{ marginRight: 8 }} />
              <Text style={styles.pledgeVerifiedText}>Sensory-Safe Pledge Verified ✓</Text>
            </View>

            <PrimaryButton
              title="SUBMIT APPLICATION FOR REVIEW"
              onPress={handleSubmit}
              loading={loading}
              size="large"
              style={{ marginTop: 20 }}
            />

            <SecondaryButton
              title="Edit Application Details"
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
  pledgeVerifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.mintLight,
    padding: 12,
    borderRadius: Radius.xl,
  },
  pledgeVerifiedText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.mintDark,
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
  approvedHighlights: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.xl,
    padding: 14,
    gap: 10,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  highlightText: {
    ...Typography.body,
    color: Colors.ink,
    flex: 1,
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
  criteriaChecklist: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.xl,
    padding: 14,
    marginBottom: 10,
  },
  criteriaTitle: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.ink,
    marginBottom: 6,
  },
  criteriaItem: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 4,
  },
});
