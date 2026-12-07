import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../constants/theme';
import { TeacherListItem } from '../../services/teachers/teacherService';
import { PrimaryButton } from '../common/PrimaryButton';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface TeacherCardProps {
  teacher: TeacherListItem;
  onBook: () => void;
  onPressProfile?: () => void;
}

export const TeacherCard: React.FC<TeacherCardProps> = ({
  teacher,
  onBook,
  onPressProfile,
}) => {
  const { settings } = useAccessibility();

  return (
    <Pressable
      onPress={onPressProfile}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`Teacher ${teacher.name}, ${teacher.specialization}. Rating ${teacher.rating}.`}
    >
      <View style={styles.topRow}>
        <View style={styles.avatarWrap}>
          <Text style={styles.avatarEmoji}>{teacher.avatar}</Text>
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
            <View style={styles.ratingBadge}>
              <Ionicons name="star" size={13} color="#E5B200" />
              <Text style={styles.ratingText}>{teacher.rating}</Text>
            </View>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {teacher.title}
          </Text>
          <Text style={styles.specialization} numberOfLines={1}>
            🎯 {teacher.specialization}
          </Text>
        </View>
      </View>

      <Text style={styles.aboutSnippet} numberOfLines={2}>
        {teacher.about}
      </Text>

      {/* Teaching Style & Experience */}
      <View style={styles.metaRow}>
        <View style={styles.styleBadge}>
          <Ionicons name="sparkles" size={12} color={Colors.tealDark} style={{ marginRight: 4 }} />
          <Text style={styles.styleText} numberOfLines={1}>
            {teacher.teachingStyle}
          </Text>
        </View>
        <Text style={styles.expText}>{teacher.experienceYears} yrs exp</Text>
      </View>

      {/* Footer Booking Bar */}
      <View style={styles.footerRow}>
        <View style={styles.slotCol}>
          <Text style={styles.slotLabel}>NEXT AVAILABLE</Text>
          <Text style={styles.slotTime}>{teacher.nextSlotText}</Text>
        </View>
        <PrimaryButton
          title="Book Session"
          onPress={onBook}
          size="small"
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
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 14,
    ...Shadows.card,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarWrap: {
    width: 60,
    height: 60,
    borderRadius: Radius.lg,
    backgroundColor: '#EAF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: '#CCE7FF',
  },
  avatarEmoji: {
    fontSize: 32,
  },
  infoCol: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  name: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
    flex: 1,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF9E5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  ratingText: {
    ...Typography.small,
    fontWeight: '800',
    color: '#8A6200',
    marginLeft: 3,
  },
  title: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  specialization: {
    ...Typography.small,
    color: Colors.primaryDark,
    marginTop: 3,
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
    backgroundColor: Colors.tealLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    flex: 1,
    marginRight: 8,
  },
  styleText: {
    ...Typography.small,
    color: Colors.tealDark,
    fontWeight: '600',
    flex: 1,
  },
  expText: {
    ...Typography.small,
    color: Colors.textMuted,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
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
    color: Colors.primaryDark,
    marginTop: 1,
  },
  bookBtn: {
    width: 140,
  },
});
