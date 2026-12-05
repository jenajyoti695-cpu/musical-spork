export type VehicleProfile = 'car' | 'motorcycle' | 'bicycle' | 'pedestrian' | 'custom';

export type CrashType =
  | 'HEAD_ON'
  | 'REAR_END'
  | 'SIDE_IMPACT'
  | 'ROLLOVER'
  | 'FALL_IMPACT'
  | 'FALL_SLIDE'
  | 'MULTI_AXIS_IMPACT';

export interface SensorVector3 {
  x: number;
  y: number;
  z: number;
}

export interface TelemetrySample {
  timestamp: number;
  accel: SensorVector3;
  accelMagnitude: number;
  gyro: SensorVector3;
  gyroMagnitude: number;
  angularDisplacementDeg?: number;
  axisDisplacementDeg?: SensorVector3;
  jerk: number;
  rollDeg: number;
  pitchDeg: number;
  speedKmh?: number;
}

export interface ProfileConfig {
  name: string;
  description: string;
  icon: string;
  /** Minimum peak G-force magnitude required to trigger impact (in g) */
  impactThresholdG: number;
  /** Minimum Jerk (rate of change of G-force) in g/s */
  jerkThresholdGPerSec: number;
  /** Minimum angular velocity magnitude in deg/s */
  gyroThresholdDegPerSec: number;
  /** Minimum sustained tilt angle change in degrees */
  tiltThresholdDeg: number;
  /** Minimum duration (ms) the shock impulse must last to rule out instant micro-drops */
  minImpulseDurationMs: number;
  /** Maximum duration (ms) for an impact impulse */
  maxImpulseDurationMs: number;
  /** Window (ms) after impact to monitor immobility */
  stillnessWindowMs: number;
  /** Maximum acceleration variance threshold to consider device still/motionless */
  stillnessVarianceThreshold: number;
  /** Duration of the SOS countdown timer in seconds */
  countdownDurationSec: number;
}

export type DetectionState =
  | 'IDLE'
  | 'MONITORING'
  | 'IMPACT_DETECTED'
  | 'ANALYZING_POST_IMPACT'
  | 'COUNTDOWN_ACTIVE'
  | 'SOS_DISPATCHED'
  | 'CANCELLED';

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
  isPrimary?: boolean;
}

export interface MedicalProfile {
  fullName: string;
  bloodGroup: string;
  allergies: string;
  medications: string;
  emergencyNotes: string;
  organDonor: boolean;
}

export interface MLAccidentPrediction {
  isAccident: boolean;
  accidentProbability: number; // 0.00 to 1.00
  severityTier: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW' | 'FALSE_POSITIVE';
  modelType: 'EDGE_NEURAL_ENSEMBLE' | 'CLOUD_AI_ONLINE' | 'HYBRID_VERIFIED';
  aiDiagnostics: string;
  recommendedResponse: string;
  featureScores: {
    gForceImpactScore: number;
    kineticEnergyScore: number;
    rotationalInstabilityScore: number;
    immobilityScore: number;
  };
}

export interface IncidentRecord {
  id: string;
  timestamp: number;
  profile: VehicleProfile;
  crashType?: CrashType;
  crashTypeLabel?: string;
  peakG: number;
  peakGyroDegPerSec: number;
  peakJerk: number;
  latitude?: number;
  longitude?: number;
  address?: string;
  status: 'SOS_SENT' | 'CANCELLED_BY_USER' | 'SIMULATED_TEST';
  telemetryHistory: TelemetrySample[];
  confidenceScore: number;
  mlPrediction?: MLAccidentPrediction;
}

export interface CrashEventData {
  timestamp: number;
  profile: VehicleProfile;
  crashType?: CrashType;
  crashTypeLabel?: string;
  peakG: number;
  peakGyroDegPerSec: number;
  peakJerk: number;
  tiltAngleDeg: number;
  confidenceScore: number;
  reasons: string[];
  telemetryHistory: TelemetrySample[];
  mlPrediction?: MLAccidentPrediction;
}
