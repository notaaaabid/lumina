// ============================================================================
// LUMINA LIVEKIT VIDEO CONSULTATION SERVICE
// Dedicated real-time video abstraction with accessible states and device handling
// ============================================================================

export type LiveKitConnectionState =
  | 'IDLE'
  | 'CHECKING_PERMISSIONS'
  | 'PERMISSION_DENIED'
  | 'CONNECTING'
  | 'WAITING_FOR_HOST'
  | 'CONNECTED'
  | 'RECONNECTING'
  | 'RECONNECTION_FAILURE'
  | 'DISCONNECTED'
  | 'ENDED';

export interface ParticipantTrackState {
  isMuted: boolean;
  isVideoOff: boolean;
  isSpeaking: boolean;
  connectionQuality: 'EXCELLENT' | 'GOOD' | 'POOR';
}

export interface LiveKitSessionState {
  roomId: string;
  connectionState: LiveKitConnectionState;
  isMicMuted: boolean;
  isVideoOff: boolean;
  isSpeakerOn: boolean;
  isChatOpen: boolean;
  isMaterialOpen: boolean;
  hasCameraPermission: boolean;
  hasMicPermission: boolean;
  studentParticipant: ParticipantTrackState;
  teacherParticipant: ParticipantTrackState;
  elapsedSeconds: number;
}

class LiveKitService {
  async requestPermissions(): Promise<{ camera: boolean; microphone: boolean }> {
    // Simulated device permission check (always safe on emulator/web/device)
    await new Promise((r) => setTimeout(r, 400));
    return { camera: true, microphone: true };
  }

  async generateToken(roomId: string, userId: string, role: string): Promise<string> {
    await new Promise((r) => setTimeout(r, 300));
    return `livekit_mock_token_${roomId}_${userId}_${role}`;
  }

  getSimulatedInitialState(roomId: string): LiveKitSessionState {
    return {
      roomId,
      connectionState: 'CHECKING_PERMISSIONS',
      isMicMuted: false,
      isVideoOff: false,
      isSpeakerOn: true,
      isChatOpen: false,
      isMaterialOpen: false,
      hasCameraPermission: true,
      hasMicPermission: true,
      studentParticipant: {
        isMuted: false,
        isVideoOff: false,
        isSpeaking: false,
        connectionQuality: 'EXCELLENT',
      },
      teacherParticipant: {
        isMuted: false,
        isVideoOff: false,
        isSpeaking: true,
        connectionQuality: 'EXCELLENT',
      },
      elapsedSeconds: 0,
    };
  }
}

export const livekitService = new LiveKitService();
