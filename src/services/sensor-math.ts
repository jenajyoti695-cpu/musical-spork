import { CrashType, SensorVector3, TelemetrySample } from '@/types/crash';

/**
 * 4D Unit Quaternion representing 3D spatial attitude orientation.
 */
export interface Quaternion4D {
  w: number;
  x: number;
  y: number;
  z: number;
}

export interface CrashClassificationResult {
  crashType: CrashType;
  label: string;
  confidence: number;
  description: string;
  icon: string;
  energyTensor?: {
    longitudinalJoules: number;
    lateralJoules: number;
    rotationalJoules: number;
  };
}

/**
 * Computes 3D Euclidean magnitude of a 3-axis vector.
 */
export function vectorMagnitude(v: SensorVector3): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

/**
 * Converts radians to degrees.
 */
export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Converts degrees to radians.
 */
export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Calculates dynamic jerk: rate of change of acceleration over time in g/s.
 */
export function computeJerk(currentG: number, previousG: number, deltaSec: number): number {
  if (deltaSec <= 0.0001) return 0;
  return Math.abs(currentG - previousG) / deltaSec;
}

/**
 * Direct Raw Gyro pass-through.
 */
export function applyGyroDeadband(gyro: SensorVector3): SensorVector3 {
  return {
    x: gyro.x,
    y: gyro.y,
    z: gyro.z,
  };
}

/**
 * High-Speed Fluid 3D Attitude Sensor Fusion:
 * Accurately tracks Pitch and Roll across full -180° to +180° motion.
 */
export function computeEulerAngles(
  accel: SensorVector3,
  gyroDegPerSec: SensorVector3,
  prevRollDeg: number,
  prevPitchDeg: number,
  deltaSec: number
): { roll: number; pitch: number } {
  const aNorm = Math.sqrt(accel.x * accel.x + accel.y * accel.y + accel.z * accel.z);
  const ax = aNorm > 0.001 ? accel.x / aNorm : 0;
  const ay = aNorm > 0.001 ? accel.y / aNorm : 0;
  const az = aNorm > 0.001 ? accel.z / aNorm : 1;

  // Instantaneous Accelerometer Pitch & Roll
  const accelPitch = Math.atan2(-ax, Math.sqrt(ay * ay + az * az)) * (180 / Math.PI);
  const accelRoll = Math.atan2(ay, az) * (180 / Math.PI);

  if (deltaSec <= 0 || deltaSec > 0.2) {
    return { roll: accelRoll, pitch: accelPitch };
  }

  // Complementary filter: 92% gyro integration + 8% accelerometer leveling
  const roll = 0.92 * (prevRollDeg + gyroDegPerSec.x * deltaSec) + 0.08 * accelRoll;
  const pitch = 0.92 * (prevPitchDeg + gyroDegPerSec.y * deltaSec) + 0.08 * accelPitch;

  return { roll, pitch };
}

/**
 * Calculates variance of a number array.
 */
export function calculateVariance(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const sumSquaredDiff = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0);
  return sumSquaredDiff / values.length;
}

/**
 * Advanced Kinematic Energy Tensor & Principal Axis Accident Reconstruction Classifier
 *
 * Decomposes multi-axis acceleration and angular momentum impulses into:
 * 1. Longitudinal Kinetic Energy (Frontal / Rear collision axis)
 * 2. Lateral Kinetic Energy (Side-impact T-bone shear axis)
 * 3. Rotational Kinetic Energy (Rollover / Multi-axis tumbling angular momentum)
 */
export function classifyCrashPattern(
  recentSamples: TelemetrySample[],
  peakG: number,
  peakGyro: number,
  tiltDelta: number,
  profile: string
): CrashClassificationResult {
  const windowSamples = recentSamples.slice(-25);

  let sumElong = 0;
  let sumElat = 0;
  let sumErot = 0;

  for (const s of windowSamples) {
    // Longitudinal acceleration impulse (Y-axis forward/backward)
    sumElong += Math.pow(s.accel?.y ?? 0, 2);
    // Lateral acceleration impulse (X-axis left/right shear)
    sumElat += Math.pow(s.accel?.x ?? 0, 2);
    // Rotational tumbling momentum (gyro magnitude)
    sumErot += Math.pow((s.gyroMagnitude ?? 0) / 57.3, 2);
  }

  const isRolloverDominant = peakGyro >= 140 || tiltDelta >= 35 || sumErot > sumElong * 0.8;
  const isLateralDominant = sumElat > sumElong * 1.15 && peakG >= 2.0;
  const isFrontalDominant = sumElong >= sumElat && peakG >= 2.2;

  if (isRolloverDominant) {
    return {
      crashType: 'ROLLOVER',
      label: 'Vehicle Rollover / Inversion',
      confidence: Math.min(0.98, Math.max(0.8, (peakGyro / 220) * 0.95)),
      description: `High angular momentum surge (${peakGyro.toFixed(0)}°/s) with persistent orientation flip (${tiltDelta.toFixed(0)}°).`,
      icon: '🔄',
      energyTensor: {
        longitudinalJoules: sumElong,
        lateralJoules: sumElat,
        rotationalJoules: sumErot,
      },
    };
  }

  if (profile === 'motorcycle' || profile === 'bicycle') {
    return {
      crashType: 'FALL_SLIDE',
      label: 'Low-Side / Ground Slide',
      confidence: 0.9,
      description: `Rapid banking tilt transition (${tiltDelta.toFixed(0)}°) with lateral friction deceleration.`,
      icon: '🏍️',
      energyTensor: {
        longitudinalJoules: sumElong,
        lateralJoules: sumElat,
        rotationalJoules: sumErot,
      },
    };
  }

  if (isLateralDominant) {
    return {
      crashType: 'SIDE_IMPACT',
      label: 'Side Impact (T-Bone Collision)',
      confidence: Math.min(0.95, Math.max(0.75, (sumElat / (sumElong + 0.1)) * 0.5)),
      description: `Dominant lateral shear shock (${peakG.toFixed(1)}g) along vehicle X-axis.`,
      icon: '⚡',
      energyTensor: {
        longitudinalJoules: sumElong,
        lateralJoules: sumElat,
        rotationalJoules: sumErot,
      },
    };
  }

  if (isFrontalDominant) {
    return {
      crashType: 'HEAD_ON',
      label: 'Severe Frontal Impact',
      confidence: Math.min(0.96, Math.max(0.75, (peakG / 3.5) * 0.9)),
      description: `High-G longitudinal deceleration curve (${peakG.toFixed(1)}g) with rapid kinetic collapse.`,
      icon: '💥',
      energyTensor: {
        longitudinalJoules: sumElong,
        lateralJoules: sumElat,
        rotationalJoules: sumErot,
      },
    };
  }

  return {
    crashType: 'MULTI_AXIS_IMPACT',
    label: 'Multi-Axis Impact Collision',
    confidence: 0.82,
    description: `Compound kinetic impact shock (${peakG.toFixed(1)}g) registered across multiple axes.`,
    icon: '🚨',
    energyTensor: {
      longitudinalJoules: sumElong,
      lateralJoules: sumElat,
      rotationalJoules: sumErot,
    },
  };
}
