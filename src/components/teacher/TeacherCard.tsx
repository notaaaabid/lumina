import React from 'react';
import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { TeacherListItem } from '../../services/teachers/teacherService';
import { PrimaryButton } from '../common/PrimaryButton';
import { useAccessibility } from '../../context/AccessibilityContext';
import { SubjectId } from '../../types';

const SUBJECT_LABELS: Record<SubjectId, string> = {
  math: 'Mathematics',
  english: 'English',
  general: 'General Knowledge',
  lifeskills: 'Life Skills',
};

function isImageUri(val?: string): boolean {
  return Boolean(
    val &&
      (val.startsWith('http://') ||
        val.startsWith('https://') ||
        val.startsWith('data:') ||
        val.startsWith('/'))
  );
}

export interface TeacherCardProps {
  teacher: TeacherListItem;
  onBook: () => void;
  onPressProfile?: () => void;
  bookDisabled?: boolean;
}

export const TeacherCard: React.FC<TeacherCardProps> = ({
  teacher,
  onBook,
  onPressProfile,
  bookDisabled = false,
}) => {
  const { settings } = useAccessibility();

  const availabilityText =
    teacher.nextSlotText ||
    (teacher.availableDays.length > 0 ? teacher.availableDays.join(', ') : null);

  return (
    <Pressable
      onPress={onPressProfile}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`Teacher ${teacher.name}${teacher.specialization ? `, ${teacher.specialization}` : ''}.`}
    >
      <View style={styles.topRow}>
        <View style={styles.avatarWrap}>
          {isImageUri(teacher.avatar) ? (
            <Image source={{ uri: teacher.avatar }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarEmoji}>{teacher.avatar}</Text>
          )}
        </View>

        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <Text
              style={[
                styles.name,
                { fontSize: Typography.subtitle.fontSize * settings.textScaleMultiplier },
              ]}
            >
              {teacher.name}
            </Text>
            {typeof teacher.rating === 'number' && teacher.rating > 0 ? (
              <View style={styles.ratingBadge}>
                <Ionicons name="star" size={12} color={Colors.butterDark} />
                <Text style={styles.ratingText}>{teacher.rating}</Text>
              </View>
            ) : null}
          </View>
          {teacher.title ? (
            <Text style={styles.title} numberOfLines={1}>
              {teacher.title}
            </Text>
          ) : null}
          {teacher.specialization ? (
            <Text style={styles.specialization} numberOfLines={1}>
              {teacher.specialization}
            </Text>
          ) : null}
        </View>
      </View>

      {teacher.subjects.length > 0 ? (
        <View style={styles.subjectsRow}>
          {teacher.subjects.map((sub) => (
            <View key={sub} style={styles.subjectChip}>
              <Text style={styles.subjectChipText}>{SUBJECT_LABELS[sub] || sub}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {teacher.about ? (
        <Text style={styles.aboutSnippet} numberOfLines={2}>
          {teacher.about}
        </Text>
      ) : null}

      {/* Teaching Style & Experience */}
      {teacher.teachingStyle || typeof teacher.experienceYears === 'number' ? (
        <View style={styles.metaRow}>
          {teacher.teachingStyle ? (
            <View style={styles.styleBadge}>
              <Ionicons name="sparkles" size={12} color={Colors.lavenderDark} style={{ marginRight: 4 }} />
              <Text style={styles.styleText} numberOfLines={1}>
                {teacher.teachingStyle}
              </Text>
            </View>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {typeof teacher.experienceYears === 'number' ? (
            <Text style={styles.expText}>{teacher.experienceYears} yrs exp</Text>
          ) : null}
        </View>
      ) : null}

      {/* Footer Booking Bar */}
      <View style={styles.footerRow}>
        <View style={styles.slotCol}>
          {availabilityText ? (
            <>
              <Text style={styles.slotLabel}>AVAILABILITY</Text>
              <Text style={styles.slotTime} numberOfLines={1}>
                {availabilityText}
              </Text>
            </>
          ) : (
            <Text style={styles.slotTime}>Active Teacher</Text>
          )}
        </View>
        <PrimaryButton
          title="Book"
          onPress={onBook}
          disabled={bookDisabled}
          size="small"
          trailingIcon={
            <Ionicons
              name="arrow-forward"
              size={15}
              color={bookDisabled ? Colors.textMuted : '#FFFFFF'}
            />
          }
          style={styles.bookBtn}
        />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.card,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatarWrap: {
    width: 60,
    height: 60,
    borderRadius: Radius.lg,
    backgroundColor: Colors.lavenderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarEmoji: {
    fontSize: 30,
  },
  infoCol: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    ...Typography.subtitle,
    color: Colors.ink,
    flex: 1,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.butterLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  ratingText: {
    ...Typography.small,
    fontWeight: '800',
    color: Colors.butterDark,
    marginLeft: 3,
  },
  title: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  specialization: {
    ...Typography.small,
    color: Colors.lavenderDark,
    marginTop: 3,
    fontWeight: '700',
  },
  subjectsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  subjectChip: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  subjectChipText: {
    ...Typography.small,
    color: Colors.ink,
    fontWeight: '700',
  },
  aboutSnippet: {
    ...Typography.caption,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  styleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.lavenderSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    flex: 1,
    marginRight: 8,
  },
  styleText: {
    ...Typography.small,
    color: Colors.lavenderDark,
    fontWeight: '600',
    flex: 1,
  },
  expText: {
    ...Typography.small,
    color: Colors.textMuted,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    gap: 10,
  },
  slotCol: {
    flex: 1,
  },
  slotLabel: {
    ...Typography.small,
    color: Colors.textMuted,
    fontSize: 9,
  },
  slotTime: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.mintDark,
    marginTop: 1,
  },
  bookBtn: {
    minWidth: 104,
  },
});
