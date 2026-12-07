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
  const { showSuccess, showError, showInfo } = useToast();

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
        applicantId: user?.id || 'usr_student_alex_01',
        applicantName: user?.name || 'Alex Rivera',
        applicantEmail: user?.email || 'alex@lumina.app',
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

  const handleSimulateAdminAction = async (action: 'APPROVE' | 'REJECT') => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const reason =
        action === 'REJECT'
          ? 'Requires accredited clinical or special education certification documentation (e.g. BCBA, M.Ed.).'
          : undefined;

      await teacherService.simulateAdminReviewApplication(user.id, action, reason);
      await refreshSessionFromBackend();
      const updatedApp = await teacherService.getApplicationByApplicantId(user.id);
      setExistingApp(updatedApp);
      setLoading(false);

      if (action === 'APPROVE') {
        showSuccess('Admin Approved! 🎉', 'Your application was approved by the Admin team.');
      } else {
        showInfo('Admin Decision: Rejection Recorded', 'Rejection reason updated from Admin review.');
      }
    } catch {
      setLoading(false);
      showError('Failed to simulate admin review action.');
    }
  };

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
              Congratulations! Your teacher credentials and sensory-safe pledge have been approved by the Lumina Administration team. You are now authorized to guide learners.
            </Text>

            <View style={styles.approvedHighlights}>
              <View style={styles.highlightRow}>
                <Ionicons name="shield-checkmark" size={18} color={Colors.primary} style={{ marginRight: 8 }} />
                <Text style={styles.highlightText}>Certified Special Education & Sensory-Safe Educator</Text>
              </View>
              <View style={styles.highlightRow}>
                <Ionicons name="people" size={18} color={Colors.blue} style={{ marginRight: 8 }} />
                <Text style={styles.highlightText}>Authorized 1-on-1 consultations with matched students</Text>
              </View>
              <View style={styles.highlightRow}>
                <Ionicons name="videocam" size={18} color={Colors.purple} style={{ marginRight: 8 }} />
                <Text style={styles.highlightText}>Access to sensory-friendly LiveKit video sessions</Text>
              </View>
            </View>

            <PrimaryButton
              title="CONTINUE TO TEACHER ONBOARDING"
              onPress={() => router.replace('/(teacher)/onboarding' as any)}
              size="large"
              style={{ marginTop: 20 }}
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

          {/* Admin Web App Simulator Card */}
          <View style={[styles.card, { marginTop: 16, borderColor: Colors.teal }]}>
            <View style={styles.adminSimHeader}>
              <Ionicons name="server-outline" size={20} color={Colors.tealDark} style={{ marginRight: 8 }} />
              <Text style={styles.adminSimTitle}>Admin Web App Review Pipeline (Simulator)</Text>
            </View>
            <Text style={styles.adminSimDesc}>
              The Admin Web App is authoritative for approving applications and assigning the TEACHER role. Use these controls to test backend sync:
            </Text>

            <View style={styles.adminSimBtnRow}>
              <Pressable
                onPress={() => handleSimulateAdminAction('APPROVE')}
                disabled={loading}
                style={[styles.simBtn, { backgroundColor: Colors.primary }]}
              >
                <Ionicons name="checkmark" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.simBtnText}>Simulate Approval</Text>
              </Pressable>

              <Pressable
                onPress={() => handleSimulateAdminAction('REJECT')}
                disabled={loading}
                style={[styles.simBtn, { backgroundColor: Colors.red }]}
              >
                <Ionicons name="close" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.simBtnText}>Simulate Rejection</Text>
              </Pressable>
            </View>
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
                currentStep === step && { color: Colors.primaryDark, fontWeight: '800' },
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
              <Ionicons name="shield-checkmark" size={24} color={Colors.tealDark} style={{ marginRight: 10 }} />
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
                name={hasCredential ? 'checkbox' : 'square-outline'}
                size={24}
                color={hasCredential ? Colors.primary : Colors.textMuted}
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
                name={pledgeSensorySafe ? 'checkbox' : 'square-outline'}
                size={24}
                color={pledgeSensorySafe ? Colors.primary : Colors.textMuted}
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
                name={understandAdminReview ? 'checkbox' : 'square-outline'}
                size={24}
                color={understandAdminReview ? Colors.primary : Colors.textMuted}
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
    backgroundColor: '#F7F7F7',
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
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepCircleActive: {
    backgroundColor: Colors.primary,
  },
  stepCircleDone: {
    backgroundColor: Colors.primaryDark,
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
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.tealLight,
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: '#BFEFEB',
    marginBottom: 16,
  },
  infoTitle: {
    ...Typography.subtitle,
    color: Colors.tealDark,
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
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F9FAFB',
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  checkRowActive: {
    borderColor: Colors.primary,
    backgroundColor: '#F2FAF0',
  },
  checkTitle: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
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
    color: Colors.textPrimary,
    marginBottom: 10,
    marginTop: 6,
  },
  subjectsRow: {
    gap: 8,
  },
  subPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  subPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  subPillText: {
    ...Typography.body,
    color: Colors.textPrimary,
  },
  reviewBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: Radius.lg,
    padding: 14,
    borderWidth: 1.5,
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
    color: Colors.textPrimary,
  },
  pledgeVerifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9ED',
    padding: 12,
    borderRadius: Radius.md,
  },
  pledgeVerifiedText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  iconCircleApproved: {
    width: 80,
    height: 80,
    borderRadius: Radius.full,
    backgroundColor: '#F0F9ED',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  iconCirclePending: {
    width: 80,
    height: 80,
    borderRadius: Radius.full,
    backgroundColor: '#FFF8D9',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  iconCircleRejected: {
    width: 80,
    height: 80,
    borderRadius: Radius.full,
    backgroundColor: '#FEECEC',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  headline: {
    ...Typography.heading,
    textAlign: 'center',
    color: Colors.textPrimary,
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
    backgroundColor: '#F9FAFB',
    borderRadius: Radius.lg,
    padding: 14,
    gap: 10,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  highlightText: {
    ...Typography.body,
    color: Colors.textPrimary,
    flex: 1,
  },
  summaryBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: Radius.lg,
    padding: 14,
    borderWidth: 1.5,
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
    color: Colors.textPrimary,
  },
  adminSimHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  adminSimTitle: {
    ...Typography.subtitle,
    color: Colors.tealDark,
  },
  adminSimDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 12,
  },
  adminSimBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  simBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: Radius.lg,
  },
  simBtnText: {
    ...Typography.small,
    color: '#FFFFFF',
    fontWeight: '800',
  },
  rejectionReasonBox: {
    backgroundColor: '#FFF2F2',
    borderWidth: 1.5,
    borderColor: '#FFD4D4',
    borderRadius: Radius.lg,
    padding: 14,
    marginBottom: 16,
  },
  rejectionReasonLabel: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.red,
    marginBottom: 4,
  },
  rejectionReasonText: {
    ...Typography.body,
    color: Colors.textPrimary,
    lineHeight: 20,
  },
  criteriaChecklist: {
    backgroundColor: '#F9FAFB',
    borderRadius: Radius.lg,
    padding: 14,
    marginBottom: 10,
  },
  criteriaTitle: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  criteriaItem: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 4,
  },
});
