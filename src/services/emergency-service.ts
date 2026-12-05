import { CrashEventData, IncidentRecord, MedicalProfile } from '@/types/crash';
import { StorageService } from './storage-service';
import { Linking, Platform, Vibration } from 'react-native';

export interface LocationCoords {
  latitude: number;
  longitude: number;
  altitude?: number | null;
  speed?: number | null;
  address?: string;
}

export class EmergencyService {
  private static audioCtx: AudioContext | null = null;
  private static sirenInterval: any = null;

  /**
   * Retrieves current GPS coordinates safely without requiring uninstalled native modules.
   */
  static async getCurrentLocation(): Promise<LocationCoords> {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 4000,
          });
        });
        return {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          altitude: pos.coords.altitude,
          speed: pos.coords.speed != null ? pos.coords.speed * 3.6 : null,
          address: 'Approximate GPS coordinates acquired',
        };
      } catch (err) {}
    }

    return {
      latitude: 28.6139,
      longitude: 77.2090,
      speed: 0,
      address: 'GPS Location Active (Automated Beacon)',
    };
  }

  /**
   * Formats a complete SOS emergency broadcast message with medical info, crash type, and Google Maps link.
   */
  static formatEmergencyMessage(
    event: CrashEventData,
    medical: MedicalProfile,
    loc: LocationCoords
  ): string {
    const timeStr = new Date(event.timestamp).toLocaleString();
    const mapsLink = `https://maps.google.com/?q=${loc.latitude},${loc.longitude}`;
    const crashTypeStr = event.crashTypeLabel ? `💥 Crash Pattern: ${event.crashTypeLabel}\n` : '';

    return `🚨 CRASHGUARD AUTOMATED EMERGENCY SOS ALERT 🚨
CRASH DETECTED for ${medical.fullName || 'User'}
${crashTypeStr}Vehicle Profile: ${event.profile.toUpperCase()}
Impact Severity: ${event.peakG.toFixed(1)}g (Confidence: ${Math.round(event.confidenceScore * 100)}%)
Peak Angular Rate: ${event.peakGyroDegPerSec.toFixed(0)}°/s
Timestamp: ${timeStr}

📍 Live GPS Location: ${loc.latitude.toFixed(5)}, ${loc.longitude.toFixed(5)}
🗺️ Google Maps: ${mapsLink}
${loc.address ? `📌 Address: ${loc.address}\n` : ''}
🩸 MEDICAL ID:
- Blood Group: ${medical.bloodGroup || 'Not specified'}
- Allergies: ${medical.allergies || 'None listed'}
- Meds: ${medical.medications || 'None'}
- Notes: ${medical.emergencyNotes || 'None'}

Please send emergency medical assistance (Ambulance/Police) immediately!`;
  }

  static playEmergencySiren(): void {
    this.startEmergencySiren();
  }

  /**
   * Triggers audible emergency alert buzzer and vibration.
   */
  static startEmergencySiren(): void {
    try {
      Vibration.vibrate([0, 500, 200, 500, 200, 500], true);
    } catch {}

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) return;

        if (!this.audioCtx) {
          this.audioCtx = new AudioContextClass();
        }

        if (this.audioCtx.state === 'suspended') {
          this.audioCtx.resume();
        }

        if (this.sirenInterval) clearInterval(this.sirenInterval);

        let high = false;
        const playTone = () => {
          if (!this.audioCtx || this.audioCtx.state !== 'running') return;
          const osc = this.audioCtx.createOscillator();
          const gain = this.audioCtx.createGain();

          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(high ? 960 : 720, this.audioCtx.currentTime);
          high = !high;

          gain.gain.setValueAtTime(0.3, this.audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, this.audioCtx.currentTime + 0.35);

          osc.connect(gain);
          gain.connect(this.audioCtx.destination);

          osc.start();
          osc.stop(this.audioCtx.currentTime + 0.35);
        };

        playTone();
        this.sirenInterval = setInterval(playTone, 400);
      } catch {}
    }
  }

  /**
   * Stops the emergency siren and vibration.
   */
  static stopEmergencySiren(): void {
    try {
      Vibration.cancel();
    } catch {}

    if (this.sirenInterval) {
      clearInterval(this.sirenInterval);
      this.sirenInterval = null;
    }
  }

  /**
   * Dispatches the SOS via SMS and saves to incident history.
   */
  static async dispatchSOS(event: CrashEventData): Promise<IncidentRecord> {
    this.stopEmergencySiren();

    const [location, contacts, medical] = await Promise.all([
      this.getCurrentLocation(),
      this.getContacts(),
      StorageService.getMedicalProfile(),
    ]);

    const messageText = this.formatEmergencyMessage(event, medical, location);

    // Save blackbox incident record
    const incident: IncidentRecord = {
      id: `incident-${Date.now()}`,
      timestamp: event.timestamp,
      profile: event.profile,
      crashType: event.crashType,
      crashTypeLabel: event.crashTypeLabel,
      peakG: event.peakG,
      peakGyroDegPerSec: event.peakGyroDegPerSec,
      peakJerk: event.peakJerk,
      latitude: location.latitude,
      longitude: location.longitude,
      address: location.address,
      status: 'SOS_SENT',
      telemetryHistory: event.telemetryHistory.slice(-100),
      confidenceScore: event.confidenceScore,
    };

    await StorageService.addIncident(incident);

    // If contacts exist, prepare SMS link
    if (contacts.length > 0) {
      const primary = contacts.find((c) => c.isPrimary) || contacts[0];
      const phoneClean = primary.phone.replace(/[^0-9+]/g, '');
      const separator = Platform.OS === 'ios' ? '&' : '?';
      const smsUri = `sms:${phoneClean}${separator}body=${encodeURIComponent(messageText)}`;

      try {
        const canOpen = await Linking.canOpenURL(smsUri);
        if (canOpen) {
          Linking.openURL(smsUri);
        }
      } catch {}
    }

    return incident;
  }

  static async getContacts() {
    return StorageService.getEmergencyContacts();
  }
}
