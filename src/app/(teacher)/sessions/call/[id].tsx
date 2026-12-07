import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadows, Spacing } from '../../../../constants/theme';
import { ConfirmationModal } from '../../../../components/common/ConfirmationModal';
import { PrimaryButton } from '../../../../components/common/PrimaryButton';
import { SecondaryButton } from '../../../../components/common/SecondaryButton';
import { useToast } from '../../../../context/ToastContext';
import { livekitService } from '../../../../services/video/livekitService';

export default function TeacherLiveKitCallScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [connectionState, setConnectionState] = useState<
    'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'RECONNECTION_FAILURE' | 'PERMISSION_DENIED'
  >('CONNECTING');

  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [isMaterialShared, setIsMaterialShared] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [callDuration, setCallDuration] = useState(0);

  const { showSuccess, showInfo, showError } = useToast();

  useEffect(() => {
    // Check permissions
    livekitService.requestPermissions().then((perms) => {
      if (!perms.camera || !perms.microphone) {
        setConnectionState('PERMISSION_DENIED');
        return;
      }

      const timer = setTimeout(() => {
        setConnectionState('CONNECTED');
        showSuccess('Connected with Alex! 🟢', 'Session started in sensory-safe HD audio.');
      }, 1200);

      return () => clearTimeout(timer);
    });

    const durationTimer = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(durationTimer);
  }, []);

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins < 10 ? '0' : ''}${mins}:${remainder < 10 ? '0' : ''}${remainder}`;
  };

  const handleEndCall = () => {
    setShowEndModal(false);
    showSuccess('Consultation ended', 'Now write post-session feedback for Alex.');
    router.replace('/(teacher)/feedback/create');
  };

  const handleRetryConnection = () => {
    setConnectionState('RECONNECTING');
    setTimeout(() => {
      setConnectionState('CONNECTED');
      showSuccess('Reconnected to session room!');
    }, 1200);
  };

  // --------------------------------------------------------------------------
  // PERMISSION DENIED
  // --------------------------------------------------------------------------
  if (connectionState === 'PERMISSION_DENIED') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorScreenWrap}>
          <View style={styles.errorIconCircle}>
            <Ionicons name="videocam-off" size={48} color={Colors.red} />
          </View>
          <Text style={styles.errorTitle}>Permissions Required</Text>
          <Text style={styles.errorDesc}>
            Camera and microphone access are required to host live consultations.
          </Text>
          <PrimaryButton
            title="GRANT ACCESS & RETRY"
            onPress={() => {
              setConnectionState('CONNECTING');
              setTimeout(() => setConnectionState('CONNECTED'), 1000);
            }}
            size="large"
            style={{ width: '100%', maxWidth: 320, marginTop: 24 }}
          />
          <SecondaryButton
            title="Return to Sessions"
            onPress={() => router.replace('/(teacher)/sessions')}
            size="large"
            style={{ width: '100%', maxWidth: 320, marginTop: 10 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  // --------------------------------------------------------------------------
  // RECONNECTION FAILURE
  // --------------------------------------------------------------------------
  if (connectionState === 'RECONNECTION_FAILURE') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorScreenWrap}>
          <View style={[styles.errorIconCircle, { backgroundColor: '#FFF2F2' }]}>
            <Ionicons name="cloud-offline" size={48} color={Colors.red} />
          </View>
          <Text style={styles.errorTitle}>Connection Interrupted</Text>
          <Text style={styles.errorDesc}>
            We couldn't connect to the session. Check your connection and try again.
          </Text>
          <PrimaryButton
            title="RETRY CONNECTION"
            onPress={handleRetryConnection}
            size="large"
            style={{ width: '100%', maxWidth: 320, marginTop: 24 }}
          />
          <SecondaryButton
            title="Return to Dashboard"
            onPress={() => router.replace('/(teacher)/dashboard')}
            size="large"
            style={{ width: '100%', maxWidth: 320, marginTop: 10 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Header */}
      <View style={styles.topBar}>
        <View style={styles.studentInfo}>
          <Text style={styles.studentEmoji}>🌱</Text>
          <View style={{ marginLeft: 8 }}>
            <Text style={styles.studentName}>Alex Rivera (Student)</Text>
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.dot,
                  connectionState === 'CONNECTED'
                    ? { backgroundColor: Colors.primary }
                    : { backgroundColor: Colors.yellowDark },
                ]}
              />
              <Text style={styles.callTimer}>
                {connectionState === 'CONNECTED' ? formatTimer(callDuration) : 'Connecting...'} • LiveKit HD
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => setShowEndModal(true)}
          style={styles.closeHeaderBtn}
          accessibilityLabel="End session"
        >
          <Ionicons name="close" size={24} color="#FFFFFF" />
        </Pressable>
      </View>

      {connectionState === 'RECONNECTING' && (
        <View style={styles.reconnectingBanner}>
          <Ionicons name="sync" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
          <Text style={styles.reconnectingText}>Reconnecting student session...</Text>
        </View>
      )}

      {/* Main Video View Area */}
      <View style={styles.videoArea}>
        {/* Remote Student Video Feed */}
        <View style={styles.remoteVideoBox}>
          <View style={styles.feedCenter}>
            <Text style={styles.placeholderEmoji}>🌱</Text>
            <Text style={styles.feedNameTag}>Alex Rivera</Text>
            <View style={styles.studentFocusTag}>
              <Ionicons name="sparkles" size={14} color={Colors.primary} />
              <Text style={styles.studentFocusText}>Practicing Visual Math</Text>
            </View>
          </View>

          {/* Shared Teaching Material Banner */}
          {isMaterialShared ? (
            <View style={styles.sharedMaterialOverlay}>
              <Ionicons name="shapes" size={24} color={Colors.blue} />
              <View style={{ marginLeft: 10 }}>
                <Text style={styles.sharedTitle}>Sharing: Visual Addition 5s Blocks</Text>
                <Text style={styles.sharedSub}>Student is interacting with block controls</Text>
              </View>
            </View>
          ) : null}

          {/* Teacher Self Inset */}
          <View style={styles.localVideoInset}>
            {!isVideoOff ? (
              <View style={styles.selfFeed}>
                <Text style={{ fontSize: 32 }}>👩‍🏫</Text>
                <Text style={styles.selfLabel}>You</Text>
              </View>
            ) : (
              <View style={styles.camOffBox}>
                <Ionicons name="videocam-off" size={18} color="#FFFFFF" />
                <Text style={styles.camOffText}>Camera Off</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Controls Bar */}
      <View style={styles.controlBar}>
        <Pressable
          onPress={() => setIsMuted(!isMuted)}
          style={[styles.controlBtn, isMuted && styles.controlBtnMuted]}
          accessibilityLabel="Toggle microphone"
        >
          <Ionicons name={isMuted ? 'mic-off' : 'mic'} size={24} color={isMuted ? '#FFFFFF' : '#111111'} />
          <Text style={[styles.controlLabel, isMuted && { color: '#FFFFFF' }]}>
            {isMuted ? 'Unmute' : 'Mute'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setIsVideoOff(!isVideoOff)}
          style={[styles.controlBtn, isVideoOff && styles.controlBtnMuted]}
          accessibilityLabel="Toggle camera"
        >
          <Ionicons name={isVideoOff ? 'videocam-off' : 'videocam'} size={24} color={isVideoOff ? '#FFFFFF' : '#111111'} />
          <Text style={[styles.controlLabel, isVideoOff && { color: '#FFFFFF' }]}>
            {isVideoOff ? 'Start Video' : 'Stop Video'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setIsSpeakerOn(!isSpeakerOn)}
          style={[styles.controlBtn, !isSpeakerOn && styles.controlBtnMuted]}
          accessibilityLabel="Toggle speaker"
        >
          <Ionicons name={isSpeakerOn ? 'volume-high' : 'volume-mute'} size={24} color={!isSpeakerOn ? '#FFFFFF' : '#111111'} />
          <Text style={[styles.controlLabel, !isSpeakerOn && { color: '#FFFFFF' }]}>
            {isSpeakerOn ? 'Speaker' : 'Muted'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setIsMaterialShared(!isMaterialShared);
            showInfo(isMaterialShared ? 'Stopped sharing material' : 'Shared visual blocks on student screen 🎨');
          }}
          style={[styles.controlBtn, isMaterialShared && styles.controlBtnActive]}
          accessibilityLabel="Share sensory learning material"
        >
          <Ionicons name="shapes" size={24} color="#111111" />
          <Text style={styles.controlLabel}>
            {isMaterialShared ? 'Sharing' : 'Share Blocks'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setShowEndModal(true)}
          style={styles.endCallBtn}
          accessibilityLabel="Finish consultation"
        >
          <Ionicons name="call" size={26} color="#FFFFFF" style={{ transform: [{ rotate: '135deg' }] }} />
          <Text style={styles.endCallLabel}>End Call</Text>
        </Pressable>
      </View>

      {/* Confirmation Modal */}
      <ConfirmationModal
        visible={showEndModal}
        title="Finish consultation?"
        message="Ending this call will prompt you to submit post-session feedback for the student."
        confirmLabel="Finish Session"
        cancelLabel="Continue Call"
        confirmVariant="red"
        icon="call-outline"
        iconColor={Colors.red}
        onConfirm={handleEndCall}
        onCancel={() => setShowEndModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1E1E24',
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  studentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  studentEmoji: {
    fontSize: 28,
  },
  studentName: {
    ...Typography.subtitle,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
    marginRight: 6,
  },
  callTimer: {
    ...Typography.caption,
    color: '#CCCCCC',
  },
  closeHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reconnectingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.orange,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  reconnectingText: {
    ...Typography.caption,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  videoArea: {
    flex: 1,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  remoteVideoBox: {
    width: '100%',
    height: '92%',
    backgroundColor: '#2B2C34',
    borderRadius: Radius.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  feedCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderEmoji: {
    fontSize: 80,
    marginBottom: 8,
  },
  feedNameTag: {
    ...Typography.subtitle,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  studentFocusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    marginTop: 8,
  },
  studentFocusText: {
    ...Typography.small,
    color: '#FFFFFF',
    marginLeft: 6,
  },
  sharedMaterialOverlay: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: Radius.lg,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    ...Shadows.medium,
  },
  sharedTitle: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  sharedSub: {
    ...Typography.small,
    color: Colors.textSecondary,
    fontSize: 10,
  },
  localVideoInset: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    width: 100,
    height: 140,
    backgroundColor: '#3F404D',
    borderRadius: Radius.lg,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#555666',
  },
  selfFeed: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selfLabel: {
    ...Typography.small,
    color: '#FFFFFF',
    marginTop: 4,
  },
  camOffBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E1E24',
  },
  camOffText: {
    ...Typography.small,
    color: '#AAAAAA',
    fontSize: 10,
    marginTop: 4,
  },
  controlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 18,
    paddingHorizontal: 8,
    backgroundColor: '#2B2C34',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
  },
  controlBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 58,
    height: 58,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
  },
  controlBtnMuted: {
    backgroundColor: '#4A4B56',
  },
  controlBtnActive: {
    backgroundColor: Colors.tealLight,
    borderWidth: 2,
    borderColor: Colors.teal,
  },
  controlLabel: {
    ...Typography.small,
    color: Colors.textPrimary,
    fontSize: 9,
    marginTop: 2,
    fontWeight: '700',
  },
  endCallBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 58,
    height: 58,
    borderRadius: Radius.full,
    backgroundColor: Colors.red,
  },
  endCallLabel: {
    ...Typography.small,
    color: '#FFFFFF',
    fontSize: 9,
    marginTop: 2,
    fontWeight: '800',
  },
  errorScreenWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorIconCircle: {
    width: 90,
    height: 90,
    borderRadius: Radius.full,
    backgroundColor: '#FEECEC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  errorTitle: {
    ...Typography.heading,
    color: '#FFFFFF',
    marginBottom: 10,
    textAlign: 'center',
  },
  errorDesc: {
    ...Typography.body,
    color: '#CCCCCC',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
});
