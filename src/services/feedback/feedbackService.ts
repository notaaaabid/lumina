// ============================================================================
// LUMINA CENTRAL SOUND & HAPTIC FEEDBACK SERVICE
// Single source of truth for calm educational chimes and subtle haptics.
// Enforces independent `soundEnabled` and `hapticsEnabled` student preferences.
// ============================================================================

import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';

export type FeedbackEventType =
  | 'CORRECT_ANSWER'
  | 'INCORRECT_ANSWER'
  | 'LESSON_COMPLETED'
  | 'ASSESSMENT_COMPLETED'
  | 'ACHIEVEMENT_UNLOCKED'
  | 'ASSIGNMENT_SUBMITTED'
  | 'MILESTONE_REACHED';

interface ToneStep {
  freqHz: number;
  startSec: number;
  durationSec: number;
  gain: number;
}

const SAMPLE_RATE = 22050;
const SOUND_COOLDOWN_MS = 220;

// Gentle, original harmonic chime definitions (warm, calm, non-startling)
const CHIME_DEFINITIONS: Record<FeedbackEventType, ToneStep[]> = {
  CORRECT_ANSWER: [
    { freqHz: 523.25, startSec: 0.0, durationSec: 0.14, gain: 0.24 }, // C5
    { freqHz: 659.25, startSec: 0.09, durationSec: 0.22, gain: 0.26 }, // E5
  ],
  INCORRECT_ANSWER: [
    { freqHz: 349.23, startSec: 0.0, durationSec: 0.13, gain: 0.16 }, // Soft F4
    { freqHz: 311.13, startSec: 0.09, durationSec: 0.18, gain: 0.14 }, // Gentle Eb4
  ],
  LESSON_COMPLETED: [
    { freqHz: 523.25, startSec: 0.0, durationSec: 0.14, gain: 0.24 }, // C5
    { freqHz: 659.25, startSec: 0.11, durationSec: 0.14, gain: 0.24 }, // E5
    { freqHz: 783.99, startSec: 0.22, durationSec: 0.30, gain: 0.28 }, // G5
  ],
  ASSESSMENT_COMPLETED: [
    { freqHz: 587.33, startSec: 0.0, durationSec: 0.14, gain: 0.23 }, // D5
    { freqHz: 739.99, startSec: 0.12, durationSec: 0.14, gain: 0.23 }, // F#5
    { freqHz: 880.0, startSec: 0.24, durationSec: 0.32, gain: 0.27 }, // A5
  ],
  ACHIEVEMENT_UNLOCKED: [
    { freqHz: 523.25, startSec: 0.0, durationSec: 0.11, gain: 0.22 }, // C5
    { freqHz: 659.25, startSec: 0.09, durationSec: 0.11, gain: 0.23 }, // E5
    { freqHz: 783.99, startSec: 0.18, durationSec: 0.12, gain: 0.25 }, // G5
    { freqHz: 1046.5, startSec: 0.28, durationSec: 0.34, gain: 0.26 }, // C6
  ],
  ASSIGNMENT_SUBMITTED: [
    { freqHz: 493.88, startSec: 0.0, durationSec: 0.12, gain: 0.20 }, // B4
    { freqHz: 659.25, startSec: 0.09, durationSec: 0.22, gain: 0.22 }, // E5
  ],
  MILESTONE_REACHED: [
    { freqHz: 587.33, startSec: 0.0, durationSec: 0.12, gain: 0.22 }, // D5
    { freqHz: 783.99, startSec: 0.10, durationSec: 0.12, gain: 0.24 }, // G5
    { freqHz: 987.77, startSec: 0.21, durationSec: 0.34, gain: 0.26 }, // B5
  ],
};

function writeAscii(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i += 1) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/**
 * Synthesizes an original 16-bit mono PCM WAV buffer with warm fundamental + soft octave harmonic
 * and smooth attack/exponential decay so chimes sound gentle without external assets.
 */
function buildChimeWavBytes(steps: ToneStep[]): Uint8Array {
  const totalDurationSec =
    Math.max(...steps.map((s) => s.startSec + s.durationSec), 0.2) + 0.04;
  const numSamples = Math.ceil(totalDurationSec * SAMPLE_RATE);
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / SAMPLE_RATE;
    let sample = 0;

    for (const step of steps) {
      if (t < step.startSec || t > step.startSec + step.durationSec) continue;
      const localT = t - step.startSec;
      const attack = Math.min(1, localT / 0.014);
      const decay = Math.exp(-5.5 * (localT / step.durationSec));
      const releaseTail =
        localT > step.durationSec - 0.03
          ? Math.max(0, (step.durationSec - localT) / 0.03)
          : 1;
      const env = attack * decay * releaseTail;
      const fundamental = Math.sin(2 * Math.PI * step.freqHz * localT);
      const warmOvertone = 0.22 * Math.sin(2 * Math.PI * step.freqHz * 2 * localT);
      sample += (fundamental + warmOvertone) * step.gain * env;
    }

    const clamped = Math.max(-0.92, Math.min(0.92, sample));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  return new Uint8Array(buffer);
}

class FeedbackService {
  private soundEnabled = true;
  private hapticsEnabled = true;

  private nativePlayers = new Map<FeedbackEventType, AudioPlayer>();
  private preloadPromise: Promise<void> | null = null;
  private activeNativePlayer: AudioPlayer | null = null;
  private webAudioCtx: AudioContext | null = null;

  private lastEventTimestamps = new Map<FeedbackEventType, number>();
  private lastSoundPlayedAt = 0;

  setPreferences(prefs: { soundEnabled: boolean; hapticsEnabled: boolean }): void {
    this.soundEnabled = Boolean(prefs.soundEnabled);
    this.hapticsEnabled = Boolean(prefs.hapticsEnabled);

    if (this.soundEnabled) {
      void this.preloadSounds();
    } else {
      this.stopActiveAudio();
    }
  }

  getPreferences(): { soundEnabled: boolean; hapticsEnabled: boolean } {
    return {
      soundEnabled: this.soundEnabled,
      hapticsEnabled: this.hapticsEnabled,
    };
  }

  private stopActiveAudio(): void {
    if (this.activeNativePlayer) {
      try {
        this.activeNativePlayer.pause();
      } catch {
        // Ignore playback stop errors
      }
      this.activeNativePlayer = null;
    }
  }

  async preloadSounds(): Promise<void> {
    if (!this.soundEnabled) return;
    if (Platform.OS === 'web') return;
    if (this.preloadPromise) return this.preloadPromise;

    this.preloadPromise = (async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          interruptionMode: 'mixWithOthers',
        });

        const eventKeys = Object.keys(CHIME_DEFINITIONS) as FeedbackEventType[];
        for (const event of eventKeys) {
          if (this.nativePlayers.has(event)) continue;
          const filename = `lumina_chime_${event.toLowerCase()}.wav`;
          const file = new File(Paths.cache, filename);
          if (!file.exists) {
            const wavBytes = buildChimeWavBytes(CHIME_DEFINITIONS[event]);
            file.create({ overwrite: true });
            file.write(wavBytes);
          }
          const player = createAudioPlayer(file.uri);
          player.volume = 0.55;
          this.nativePlayers.set(event, player);
        }
      } catch {
        // Gracefully ignore audio initialization failures on unsupported environments
      }
    })();

    return this.preloadPromise;
  }

  releaseResources(): void {
    this.stopActiveAudio();
    for (const player of this.nativePlayers.values()) {
      try {
        player.release();
      } catch {
        // Ignore release errors
      }
    }
    this.nativePlayers.clear();
    this.preloadPromise = null;

    if (this.webAudioCtx && typeof this.webAudioCtx.close === 'function') {
      this.webAudioCtx.close().catch(() => {});
      this.webAudioCtx = null;
    }
  }

  private playWebChime(event: FeedbackEventType): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
        .AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!this.webAudioCtx || this.webAudioCtx.state === 'closed') {
        this.webAudioCtx = new AudioCtx();
      }
      const ctx = this.webAudioCtx;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      for (const step of CHIME_DEFINITIONS[event]) {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gainNode = ctx.createGain();
        const overtoneGain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(step.freqHz, now + step.startSec);

        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(step.freqHz * 2, now + step.startSec);

        const peak = step.gain * 0.45;
        gainNode.gain.setValueAtTime(0.0001, now + step.startSec);
        gainNode.gain.linearRampToValueAtTime(peak, now + step.startSec + 0.015);
        gainNode.gain.exponentialRampToValueAtTime(
          0.0001,
          now + step.startSec + step.durationSec
        );

        overtoneGain.gain.setValueAtTime(0.2, now + step.startSec);

        osc.connect(gainNode);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(now + step.startSec);
        overtone.start(now + step.startSec);
        osc.stop(now + step.startSec + step.durationSec + 0.02);
        overtone.stop(now + step.startSec + step.durationSec + 0.02);
      }
    } catch {
      // Ignore Web Audio autoplay/hardware blocks cleanly
    }
  }

  private async playSoundForEvent(event: FeedbackEventType): Promise<void> {
    if (!this.soundEnabled) return;

    const now = Date.now();
    // Prevent overlapping chimes when multiple rewards fire simultaneously
    if (now - this.lastSoundPlayedAt < SOUND_COOLDOWN_MS) {
      return;
    }
    this.lastSoundPlayedAt = now;

    if (Platform.OS === 'web') {
      this.playWebChime(event);
      return;
    }

    try {
      await this.preloadSounds();
      if (!this.soundEnabled) return;

      const player = this.nativePlayers.get(event);
      if (!player) return;

      if (this.activeNativePlayer && this.activeNativePlayer !== player) {
        try {
          this.activeNativePlayer.pause();
        } catch {
          // Ignore
        }
      }

      this.activeNativePlayer = player;
      await player.seekTo(0);
      player.play();
    } catch {
      // Fail silently on restricted devices
    }
  }

  private async playHapticForEvent(event: FeedbackEventType): Promise<void> {
    if (!this.hapticsEnabled) return;

    try {
      switch (event) {
        case 'CORRECT_ANSWER':
        case 'ASSIGNMENT_SUBMITTED':
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          break;
        case 'INCORRECT_ANSWER':
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
          break;
        case 'ACHIEVEMENT_UNLOCKED':
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          break;
        case 'LESSON_COMPLETED':
        case 'ASSESSMENT_COMPLETED':
        case 'MILESTONE_REACHED':
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          break;
      }
    } catch {
      // Gracefully handle devices/simulators/web without haptic hardware
    }
  }

  async trigger(event: FeedbackEventType): Promise<void> {
    const now = Date.now();
    const prev = this.lastEventTimestamps.get(event) ?? 0;
    if (now - prev < 180) return;
    this.lastEventTimestamps.set(event, now);

    await Promise.all([
      this.playSoundForEvent(event),
      this.playHapticForEvent(event),
    ]);
  }
}

export const feedbackService = new FeedbackService();
