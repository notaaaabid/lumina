import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';

export interface AudioControlProps {
  textToRead: string;
  label?: string;
  autoplay?: boolean;
}

export const AudioControl: React.FC<AudioControlProps> = ({
  textToRead,
  label = 'Read Aloud',
  autoplay = false,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const { settings } = useAccessibility();

  useEffect(() => {
    if (autoplay || settings.audioInstructionsAutoplay) {
      handlePlay();
    }
    return () => {
      Speech.stop().catch(() => {});
    };
  }, [textToRead]);

  const handlePlay = async () => {
    try {
      const isSpeaking = await Speech.isSpeakingAsync();
      if (isSpeaking) {
        await Speech.stop();
        setIsPlaying(false);
        return;
      }

      setIsPlaying(true);
      Speech.speak(textToRead, {
        rate: 0.85,
        pitch: 1.0,
        onDone: () => setIsPlaying(false),
        onStopped: () => setIsPlaying(false),
        onError: () => setIsPlaying(false),
      });
    } catch {
      setIsPlaying(false);
    }
  };

  return (
    <Pressable
      onPress={handlePlay}
      accessibilityRole="button"
      accessibilityLabel={isPlaying ? 'Pause reading aloud' : label}
      style={[
        styles.container,
        {
          backgroundColor: isPlaying ? Colors.lavenderLight : '#FFFFFF',
          borderColor: isPlaying ? Colors.ink : Colors.border,
        },
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: isPlaying ? Colors.ink : Colors.lavenderLight },
        ]}
      >
        <Ionicons
          name={isPlaying ? 'pause' : 'volume-high'}
          size={15}
          color={isPlaying ? '#FFFFFF' : Colors.lavenderDark}
        />
      </View>
      <Text
        style={[
          styles.label,
          {
            color: Colors.ink,
            fontSize: Typography.caption.fontSize * settings.textScaleMultiplier,
          },
        ]}
      >
        {isPlaying ? 'Reading... (Tap to pause)' : label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    alignSelf: 'flex-start',
    marginVertical: 6,
    ...Shadows.subtle,
  },
  iconWrap: {
    width: 26,
    height: 26,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  label: {
    ...Typography.caption,
    fontWeight: '700',
  },
});
