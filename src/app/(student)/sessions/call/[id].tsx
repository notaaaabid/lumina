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
import { useAccessibility } from '../../../../context/AccessibilityContext';
import { useToast } from '../../../../context/ToastContext';
import {
  livekitService,
  LiveKitSessionState,
} from '../../../../services/video/livekitService';

export default function LiveKitVideoCallScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const roomId = id || 'room_alpha_01';

  const [callState, setCallState] = useState<LiveKitSessionState>(
    livekitService.getSimulatedInitialState(roomId)
  );
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [callDuration, setCallDuration] = useState(0);

  const { settings } = useAccessibility();
  const { showSuccess, showInfo, showError } = useToast();

  useEffect(() => {
    // Request device permissions
    livekitService.requestPermissions().then((perms) => {
      if (!perms.camera || !perms.microphone) {
        setCallState((prev) => ({ ...prev, connectionState: 'PERMISSION_DENIED' }));
        return;
      }

      setCallState((prev) => ({ ...prev, connectionState: 'CONNECTING' }));

      const timer = setTimeout(() => {
        setCallState((prev) => ({ ...prev, connectionState: 'CONNECTED' }));
        showSuccess('Connected to Teacher Sarah! 👩‍🏫', 'Take a deep breath and start when ready.');
      }, 1500);

      return () => clearTimeout(timer);
    });

    const interval = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins < 10 ? '0' : ''}${mins}:${remainder < 10 ? '0' : ''}${remainder}`;
  };

  const toggleMic = () => {
    setCallState((prev) => ({ ...prev, isMicMuted: !prev.isMicMuted }));
  };

  const toggleVideo = () => {
    setCallState((prev) => ({ ...prev, isVideoOff: !prev.isVideoOff }));
  };

  const toggleSpeaker = () => {
    setCallState((prev) => ({ ...prev, isSpeakerOn: !prev.isSpeakerOn }));
  };

  const toggleChat = () => {
    setCallState((prev) => ({ ...prev, isChatOpen: !prev.isChatOpen }));
  };

  const handleRetryConnection = () => {
    setCallState((prev) => ({ ...prev, connectionState: 'RECONNECTING' }));
    setTimeout(() => {
      setCallState((prev) => ({ ...prev, connectionState: 'CONNECTED' }));
      showSuccess('Reconnected! 🟢', 'You are back in the consultation room.');
    }, 1200);
  };

  const handleEndCallConfirm = () => {
    setShowLeaveModal(false);
    showInfo('Consultation ended', 'Your session summary will be ready shortly.');
    router.replace('/(student)/teachers');
  };

  // --------------------------------------------------------------------------
  // PERMISSION DENIED STATE
  // --------------------------------------------------------------------------
  if (callState.connectionState === 'PERMISSION_DENIED') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorScreenWrap}>
          <View style={styles.errorIconCircle}>
            <Ionicons name="videocam-off" size={48} color={Colors.red} />
          </View>
          <Text style={styles.errorTitle}>Permissions Required</Text>
          <Text style={styles.errorDesc}>
            Camera and microphone access are required to join video consultations with your teacher.
          </Text>
          <PrimaryButton
            title="GRANT PERMISSIONS & RETRY"
            onPress={() => {
              setCallState((prev) => ({ ...prev, connectionState: 'CONNECTING' }));
              setTimeout(() => {
                setCallState((prev) => ({ ...prev, connectionState: 'CONNECTED' }));
                showSuccess('Connected!', 'Microphone and camera ready.');
              }, 1000);
            }}
            size="large"
            style={{ width: '100%', maxWidth: 320, marginTop: 24 }}
          />
          <SecondaryButton
            title="Return to Teachers"
            onPress={() => router.replace('/(student)/teachers')}
            size="large"
            style={{ width: '100%', maxWidth: 320, marginTop: 10 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  // --------------------------------------------------------------------------
  // RECONNECTION FAILURE STATE
  // --------------------------------------------------------------------------
  if (callState.connectionState === 'RECONNECTION_FAILURE') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorScreenWrap}>
          <View style={[styles.errorIconCircle, { backgroundColor: '#FFF2F2' }]}>
            <Ionicons name="cloud-offline" size={48} color={Colors.red} />
          </View>
          <Text style={styles.errorTitle}>Connection Interrupted</Text>
          <Text style={styles.errorDesc}>
            We couldn't connect to the session. Check your connection and try again. Your session progress is saved.
          </Text>
          <PrimaryButton
            title="RECONNECT TO SESSION"
            onPress={handleRetryConnection}
            size="large"
            style={{ width: '100%', maxWidth: 320, marginTop: 24 }}
          />
          <PrimaryButton
            title="Leave Session"
            onPress={() => router.replace('/(student)/teachers')}
            variant="red"
            size="large"
            style={{ width: '100%', maxWidth: 320, marginTop: 10, backgroundColor: '#DC2626', borderColor: '#B91C1C' }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Header Bar */}
      <View style={styles.topBar}>
        <View style={styles.teacherInfo}>
          <Text style={styles.teacherEmoji}>👩‍🏫</Text>
          <View style={{ marginLeft: 8 }}>
            <Text style={styles.teacherName}>Sarah Jenkins, M.Ed.</Text>
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.dot,
                  callState.connectionState === 'CONNECTED'
                    ? { backgroundColor: Colors.primary }
                    : { backgroundColor: Colors.yellowDark },
                ]}
              />
              <Text style={styles.callTimer}>
                {callState.connectionState === 'CONNECTED'
                  ? formatTimer(callDuration)
                  : callState.connectionState === 'RECONNECTING'
                  ? 'Reconnecting...'
                  : 'Connecting...'}
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => setShowLeaveModal(true)}
          style={styles.leaveHeaderBtn}
          accessibilityLabel="Leave video call"
        >
          <Ionicons name="close" size={24} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Reconnecting Alert Banner */}
      {callState.connectionState === 'RECONNECTING' && (
        <View style={styles.reconnectingBanner}>
          <Ionicons name="sync" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
          <Text style={styles.reconnectingText}>
            Reconnecting to consultation... Please hold on.
          </Text>
        </View>
      )}

      {/* Main Video View Area */}
      <View style={styles.videoArea}>
        {/* Remote Teacher Video Box */}
        <View style={styles.remoteVideoBox}>
          <View style={styles.teacherVideoFeed}>
            <Text style={styles.videoPlaceholderEmoji}>👩‍🏫</Text>
            <Text style={styles.videoNameTag}>Sarah Jenkins (Teacher)</Text>

            {/* Teaching Visual Material Inset */}
            {callState.isMaterialOpen ? (
              <View style={styles.materialInset}>
                <Ionicons name="shapes" size={20} color={Colors.blue} />
                <Text style={styles.materialInsetText}>Shared Visual Blocks</Text>
              </View>
            ) : null}

            {/* Speaking indicator */}
            <View style={styles.speakingBadge}>
              <Ionicons name="volume-high" size={14} color={Colors.primary} />
              <Text style={styles.speakingText}>Speaking gently</Text>
            </View>
          </View>

          {/* Local Student Video Inset */}
          <View style={styles.localVideoInset}>
            {!callState.isVideoOff ? (
              <View style={styles.studentFeed}>
                <Text style={styles.studentEmoji}>🌱</Text>
                <Text style={styles.studentLabel}>You</Text>
              </View>
            ) : (
              <View style={styles.cameraOffFeed}>
                <Ionicons name="videocam-off" size={18} color="#FFFFFF" />
                <Text style={styles.cameraOffText}>Camera Off</Text>
              </View>
            )}
          </View>
        </View>

        {/* Live In-call Text Chat Overlay (for Sensory-Safe Communication) */}
        {callState.isChatOpen && (
          <View style={styles.chatDrawer}>
            <View style={styles.chatHeader}>
              <Text style={styles.chatTitle}>Quiet In-Call Chat 💬</Text>
              <Pressable onPress={toggleChat}>
                <Ionicons name="close" size={18} color={Colors.textPrimary} />
              </Pressable>
            </View>
            <Text style={styles.chatTeacherMsg}>
              Teacher Sarah: "You can type here anytime if speaking feels loud today."
            </Text>
          </View>
        )}
      </View>

      {/* Sensory & LiveKit Large Control Bar */}
      <View style={styles.controlBar}>
        {/* Mic Button */}
        <Pressable
          onPress={toggleMic}
          style={[styles.controlBtn, callState.isMicMuted && styles.controlBtnMuted]}
          accessibilityLabel={callState.isMicMuted ? 'Unmute microphone' : 'Mute microphone'}
        >
          <Ionicons
            name={callState.isMicMuted ? 'mic-off' : 'mic'}
            size={24}
            color={callState.isMicMuted ? '#FFFFFF' : '#111111'}
          />
          <Text style={[styles.controlLabel, callState.isMicMuted && { color: '#FFFFFF' }]}>
            {callState.isMicMuted ? 'Unmute' : 'Mute'}
          </Text>
        </Pressable>

        {/* Camera Toggle Button */}
        <Pressable
          onPress={toggleVideo}
          style={[styles.controlBtn, callState.isVideoOff && styles.controlBtnMuted]}
          accessibilityLabel={callState.isVideoOff ? 'Turn on video' : 'Turn off video'}
        >
          <Ionicons
            name={callState.isVideoOff ? 'videocam-off' : 'videocam'}
            size={24}
            color={callState.isVideoOff ? '#FFFFFF' : '#111111'}
          />
          <Text style={[styles.controlLabel, callState.isVideoOff && { color: '#FFFFFF' }]}>
            {callState.isVideoOff ? 'Start Video' : 'Stop Video'}
          </Text>
        </Pressable>

        {/* Speaker Toggle Button */}
        <Pressable
          onPress={toggleSpeaker}
          style={[styles.controlBtn, !callState.isSpeakerOn && styles.controlBtnMuted]}
          accessibilityLabel={callState.isSpeakerOn ? 'Switch to earpiece' : 'Turn on speaker'}
        >
          <Ionicons
            name={callState.isSpeakerOn ? 'volume-high' : 'volume-mute'}
            size={24}
            color={!callState.isSpeakerOn ? '#FFFFFF' : '#111111'}
          />
          <Text style={[styles.controlLabel, !callState.isSpeakerOn && { color: '#FFFFFF' }]}>
            {callState.isSpeakerOn ? 'Speaker' : 'Muted'}
          </Text>
        </Pressable>

        {/* Quiet Chat Button */}
        <Pressable
          onPress={toggleChat}
          style={[styles.controlBtn, callState.isChatOpen && styles.controlBtnActive]}
          accessibilityLabel="Open in-call quiet chat"
        >
          <Ionicons name="chatbubble-ellipses" size={24} color="#111111" />
          <Text style={styles.controlLabel}>Quiet Chat</Text>
        </Pressable>

        {/* End Call Button */}
        <Pressable
          onPress={() => setShowLeaveModal(true)}
          style={styles.endCallBtn}
          accessibilityLabel="End consultation call"
        >
          <Ionicons name="call" size={26} color="#FFFFFF" style={{ transform: [{ rotate: '135deg' }] }} />
          <Text style={styles.endCallLabel}>End Call</Text>
        </Pressable>
      </View>

      {/* Leave Call Confirmation Modal */}
      <ConfirmationModal
        visible={showLeaveModal}
        title="Leave video consultation?"
        message="Are you sure you want to end this 1-on-1 call with Sarah?"
        confirmLabel="Leave Call"
        cancelLabel="Stay in Call"
        confirmVariant="red"
        confirmStyle={{ backgroundColor: '#DC2626', borderColor: '#B91C1C' }}
        icon="call-outline"
        iconColor={Colors.red}
        onConfirm={handleEndCallConfirm}
        onCancel={() => setShowLeaveModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.ink,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  teacherInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  teacherEmoji: {
    fontSize: 28,
  },
  teacherName: {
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
  leaveHeaderBtn: {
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
    position: 'relative',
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
  teacherVideoFeed: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoPlaceholderEmoji: {
    fontSize: 80,
    marginBottom: 10,
  },
  videoNameTag: {
    ...Typography.subtitle,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  materialInset: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    marginTop: 14,
  },
  materialInsetText: {
    ...Typography.small,
    color: Colors.textPrimary,
    fontWeight: '700',
    marginLeft: 6,
  },
  speakingBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  speakingText: {
    ...Typography.small,
    color: '#FFFFFF',
    marginLeft: 4,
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
  studentFeed: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentEmoji: {
    fontSize: 34,
  },
  studentLabel: {
    ...Typography.small,
    color: '#FFFFFF',
    marginTop: 4,
  },
  cameraOffFeed: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E1E24',
  },
  cameraOffText: {
    ...Typography.small,
    color: '#AAAAAA',
    fontSize: 10,
    marginTop: 4,
  },
  chatDrawer: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 14,
    ...Shadows.medium,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  chatTitle: {
    ...Typography.caption,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  chatTeacherMsg: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontStyle: 'italic',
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
    backgroundColor: Colors.lavender,
    borderWidth: 2,
    borderColor: '#FFFFFF',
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
