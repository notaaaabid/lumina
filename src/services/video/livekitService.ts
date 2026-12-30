// ============================================================================
// LUMINA LIVEKIT VIDEO CONSULTATION SERVICE
// Video consultations are disabled until a backend room token endpoint exists.
// ============================================================================

export type LiveKitConnectionState = 'IDLE' | 'UNAVAILABLE' | 'ENDED';

class LiveKitService {
  isEnabled(): boolean {
    return false;
  }
}

export const livekitService = new LiveKitService();
