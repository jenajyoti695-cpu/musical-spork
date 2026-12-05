import { TelemetrySample, VehicleProfile } from '@/types/crash';
import { computeEulerAngles, computeJerk, vectorMagnitude } from './sensor-math';

export type SimulationScenarioId =
  | 'head_on_collision'
  | 'rollover_crash'
  | 'side_impact_tbone'
  | 'motorcycle_slide'
  | 'phone_drop_false_alarm'
  | 'harsh_braking_false_alarm'
  | 'speed_bump_false_alarm'
  | 'jogging_false_alarm';

export interface SimulationScenario {
  id: SimulationScenarioId;
  name: string;
  category: 'CRASH' | 'FALSE_POSITIVE';
  description: string;
  expectedOutcome: 'TRIGGER_SOS' | 'REJECT_FALSE_ALARM';
  recommendedProfile: VehicleProfile;
  generateSamples: (samplingRateHz?: number) => TelemetrySample[];
}

export const SIMULATION_SCENARIOS: SimulationScenario[] = [
  {
    id: 'head_on_collision',
    name: '💥 Severe Head-On Collision',
    category: 'CRASH',
    description: 'High-speed frontal vehicle impact with extreme deceleration (6.4g peak), high jerk, yaw/pitch rotation, followed by vehicle halt and passenger immobility.',
    expectedOutcome: 'TRIGGER_SOS',
    recommendedProfile: 'car',
    generateSamples: (samplingRateHz = 50) => {
      const dt = 1 / samplingRateHz;
      const totalDurationSec = 6.0;
      const totalSteps = Math.floor(totalDurationSec * samplingRateHz);
      const samples: TelemetrySample[] = [];

      let roll = 0;
      let pitch = 0;
      let prevG = 1.0;
      const impactTimeSec = 2.0;

      for (let i = 0; i < totalSteps; i++) {
        const t = i * dt;
        let ax = 0.05 * Math.sin(t * 10);
        let ay = 0.08 * Math.cos(t * 12);
        let az = 0.98 + 0.05 * Math.sin(t * 8); // Normal gravity
        let gx = 1.5 * Math.sin(t * 4);
        let gy = 2.0 * Math.cos(t * 3);
        let gz = 1.0 * Math.sin(t * 5);
        let speed = 75; // km/h

        if (t >= impactTimeSec && t < impactTimeSec + 0.14) {
          // Impact impulse window (~140ms)
          const progress = (t - impactTimeSec) / 0.14;
          const impulseEnvelope = Math.sin(progress * Math.PI);

          ax = 1.8 * impulseEnvelope;
          ay = -5.9 * impulseEnvelope; // Severe frontal decel
          az = 2.4 * impulseEnvelope;

          gx = 180 * impulseEnvelope;
          gy = 340 * impulseEnvelope;
          gz = 290 * impulseEnvelope;
          speed = Math.max(0, 75 * (1 - progress));
        } else if (t >= impactTimeSec + 0.14) {
          // Post-impact stillness (vehicle halted, passenger incapacitated)
          ax = 0.02 * (Math.random() - 0.5);
          ay = 0.02 * (Math.random() - 0.5);
          az = 0.99 + 0.02 * (Math.random() - 0.5);
          gx = 0.2 * (Math.random() - 0.5);
          gy = 0.2 * (Math.random() - 0.5);
          gz = 0.2 * (Math.random() - 0.5);
          speed = 0;
        }

        const accel = { x: ax, y: ay, z: az };
        const gyro = { x: gx, y: gy, z: gz };
        const gMag = vectorMagnitude(accel);
        const gyroMag = vectorMagnitude(gyro);
        const jerk = computeJerk(gMag, prevG, dt);
        prevG = gMag;

        const angles = computeEulerAngles(accel, gyro, roll, pitch, dt);
        roll = angles.roll;
        pitch = angles.pitch;

        samples.push({
          timestamp: Math.round(t * 1000),
          accel,
          accelMagnitude: gMag,
          gyro,
          gyroMagnitude: gyroMag,
          jerk,
          rollDeg: roll,
          pitchDeg: pitch,
          speedKmh: speed,
        });
      }

      return samples;
    },
  },
  {
    id: 'rollover_crash',
    name: '🔄 Vehicle Rollover / T-Bone',
    category: 'CRASH',
    description: 'Lateral impact followed by severe vehicle rollover tumbling (>420°/s gyro rate) resting at a sustained 90° inverted tilt angle.',
    expectedOutcome: 'TRIGGER_SOS',
    recommendedProfile: 'car',
    generateSamples: (samplingRateHz = 50) => {
      const dt = 1 / samplingRateHz;
      const totalDurationSec = 6.0;
      const totalSteps = Math.floor(totalDurationSec * samplingRateHz);
      const samples: TelemetrySample[] = [];

      let roll = 0;
      let pitch = 0;
      let prevG = 1.0;
      const impactTimeSec = 2.0;

      for (let i = 0; i < totalSteps; i++) {
        const t = i * dt;
        let ax = 0.05 * Math.sin(t * 6);
        let ay = 0.05 * Math.cos(t * 6);
        let az = 1.0;
        let gx = 0;
        let gy = 0;
        let gz = 0;
        let speed = 60;

        if (t >= impactTimeSec && t < impactTimeSec + 0.35) {
          // Dynamic rollover phase (350ms)
          const progress = (t - impactTimeSec) / 0.35;
          ax = 4.8 * Math.sin(progress * Math.PI);
          ay = 2.2 * Math.sin(progress * Math.PI);
          az = 2.9 * Math.cos(progress * Math.PI * 2);

          gx = 460 * Math.sin(progress * Math.PI);
          gy = 210 * Math.sin(progress * Math.PI);
          gz = 380 * Math.sin(progress * Math.PI);
          speed = Math.max(0, 60 * (1 - progress));
        } else if (t >= impactTimeSec + 0.35) {
          // Car rested on its side: gravity now acts along X or Y axis!
          ax = 0.96; // resting sideways
          ay = 0.05;
          az = 0.15;
          gx = 0.1;
          gy = 0.1;
          gz = 0.1;
          speed = 0;
        }

        const accel = { x: ax, y: ay, z: az };
        const gyro = { x: gx, y: gy, z: gz };
        const gMag = vectorMagnitude(accel);
        const gyroMag = vectorMagnitude(gyro);
        const jerk = computeJerk(gMag, prevG, dt);
        prevG = gMag;

        const angles = computeEulerAngles(accel, gyro, roll, pitch, dt);
        roll = angles.roll;
        pitch = angles.pitch;

        samples.push({
          timestamp: Math.round(t * 1000),
          accel,
          accelMagnitude: gMag,
          gyro,
          gyroMagnitude: gyroMag,
          jerk,
          rollDeg: roll,
          pitchDeg: pitch,
          speedKmh: speed,
        });
      }

      return samples;
    },
  },
  {
    id: 'side_impact_tbone',
    name: '⚡ Side Impact (T-Bone Collision)',
    category: 'CRASH',
    description: 'Violent lateral broadside collision featuring extreme lateral X-axis force (5.2g peak), high yaw rotation (310°/s), and immediate cessation of movement.',
    expectedOutcome: 'TRIGGER_SOS',
    recommendedProfile: 'car',
    generateSamples: (samplingRateHz = 50) => {
      const dt = 1 / samplingRateHz;
      const totalDurationSec = 6.0;
      const totalSteps = Math.floor(totalDurationSec * samplingRateHz);
      const samples: TelemetrySample[] = [];

      let roll = 0;
      let pitch = 0;
      let prevG = 1.0;
      const impactTimeSec = 2.0;

      for (let i = 0; i < totalSteps; i++) {
        const t = i * dt;
        let ax = 0.05 * Math.sin(t * 8);
        let ay = 0.05 * Math.cos(t * 8);
        let az = 1.0;
        let gx = 0;
        let gy = 0;
        let gz = 0;
        let speed = 55;

        if (t >= impactTimeSec && t < impactTimeSec + 0.16) {
          // Broadside impact window (160ms)
          const progress = (t - impactTimeSec) / 0.16;
          const impulseEnvelope = Math.sin(progress * Math.PI);

          ax = 5.2 * impulseEnvelope; // High lateral X force
          ay = -1.2 * impulseEnvelope;
          az = 2.1 * impulseEnvelope;

          gx = 140 * impulseEnvelope;
          gy = 310 * impulseEnvelope;
          gz = 280 * impulseEnvelope;
          speed = Math.max(0, 55 * (1 - progress));
        } else if (t >= impactTimeSec + 0.16) {
          // Post-impact stillness
          ax = 0.02 * (Math.random() - 0.5);
          ay = 0.02 * (Math.random() - 0.5);
          az = 0.99 + 0.02 * (Math.random() - 0.5);
          gx = 0.1 * (Math.random() - 0.5);
          gy = 0.1 * (Math.random() - 0.5);
          gz = 0.1 * (Math.random() - 0.5);
          speed = 0;
        }

        const accel = { x: ax, y: ay, z: az };
        const gyro = { x: gx, y: gy, z: gz };
        const gMag = vectorMagnitude(accel);
        const gyroMag = vectorMagnitude(gyro);
        const jerk = computeJerk(gMag, prevG, dt);
        prevG = gMag;

        const angles = computeEulerAngles(accel, gyro, roll, pitch, dt);
        roll = angles.roll;
        pitch = angles.pitch;

        samples.push({
          timestamp: Math.round(t * 1000),
          accel,
          accelMagnitude: gMag,
          gyro,
          gyroMagnitude: gyroMag,
          jerk,
          rollDeg: roll,
          pitchDeg: pitch,
          speedKmh: speed,
        });
      }

      return samples;
    },
  },
  {
    id: 'motorcycle_slide',
    name: '🏍️ Motorcycle Lowside & Slide',
    category: 'CRASH',
    description: 'Two-wheeler loses traction, tilts rapidly >75°, experiences 3.6g ground impact, and decelerates with complete stillness.',
    expectedOutcome: 'TRIGGER_SOS',
    recommendedProfile: 'motorcycle',
    generateSamples: (samplingRateHz = 50) => {
      const dt = 1 / samplingRateHz;
      const totalDurationSec = 6.0;
      const totalSteps = Math.floor(totalDurationSec * samplingRateHz);
      const samples: TelemetrySample[] = [];

      let roll = 0;
      let pitch = 0;
      let prevG = 1.0;
      const impactTimeSec = 1.8;

      for (let i = 0; i < totalSteps; i++) {
        const t = i * dt;
        let ax = 0.1 * Math.sin(t * 8);
        let ay = 0.1 * Math.cos(t * 8);
        let az = 1.0;
        let gx = 3 * Math.sin(t * 5);
        let gy = 2 * Math.cos(t * 4);
        let gz = 1 * Math.sin(t * 3);
        let speed = 50;

        if (t >= impactTimeSec && t < impactTimeSec + 0.25) {
          const progress = (t - impactTimeSec) / 0.25;
          ax = 3.6 * Math.sin(progress * Math.PI);
          ay = -1.9 * Math.sin(progress * Math.PI);
          az = 2.1 * Math.sin(progress * Math.PI);

          gx = 320 * Math.sin(progress * Math.PI);
          gy = 180 * Math.sin(progress * Math.PI);
          gz = 150 * Math.sin(progress * Math.PI);
          speed = Math.max(0, 50 * (1 - progress));
        } else if (t >= impactTimeSec + 0.25) {
          // Motorcycle fallen on side
          ax = 0.88;
          ay = 0.1;
          az = 0.35;
          gx = 0.05;
          gy = 0.05;
          gz = 0.05;
          speed = 0;
        }

        const accel = { x: ax, y: ay, z: az };
        const gyro = { x: gx, y: gy, z: gz };
        const gMag = vectorMagnitude(accel);
        const gyroMag = vectorMagnitude(gyro);
        const jerk = computeJerk(gMag, prevG, dt);
        prevG = gMag;

        const angles = computeEulerAngles(accel, gyro, roll, pitch, dt);
        roll = angles.roll;
        pitch = angles.pitch;

        samples.push({
          timestamp: Math.round(t * 1000),
          accel,
          accelMagnitude: gMag,
          gyro,
          gyroMagnitude: gyroMag,
          jerk,
          rollDeg: roll,
          pitchDeg: pitch,
          speedKmh: speed,
        });
      }

      return samples;
    },
  },
  {
    id: 'phone_drop_false_alarm',
    name: '📱 Phone Drop on Floor (False Alarm)',
    category: 'FALSE_POSITIVE',
    description: 'Phone slips from hand to floor: exhibits massive 7.2g spike for only 15ms, followed by immediate bounce and continued human pickup movement.',
    expectedOutcome: 'REJECT_FALSE_ALARM',
    recommendedProfile: 'car',
    generateSamples: (samplingRateHz = 50) => {
      const dt = 1 / samplingRateHz;
      const totalDurationSec = 6.0;
      const totalSteps = Math.floor(totalDurationSec * samplingRateHz);
      const samples: TelemetrySample[] = [];

      let roll = 0;
      let pitch = 0;
      let prevG = 1.0;
      const dropTimeSec = 2.0;

      for (let i = 0; i < totalSteps; i++) {
        const t = i * dt;
        let ax = 0.05;
        let ay = 0.05;
        let az = 1.0;
        let gx = 0;
        let gy = 0;
        let gz = 0;

        if (t >= dropTimeSec - 0.2 && t < dropTimeSec) {
          // Free-fall dip (< 0.3g)
          ax = 0.1;
          ay = 0.1;
          az = 0.2;
          gx = 60;
          gy = 40;
          gz = 50;
        } else if (t >= dropTimeSec && t < dropTimeSec + 0.02) {
          // Ultra-short impact impulse (~15ms)
          ax = 4.2;
          ay = 3.1;
          az = 6.8; // High spike > 7g!
          gx = 320;
          gy = 280;
          gz = 190;
        } else if (t >= dropTimeSec + 0.02 && t < dropTimeSec + 0.5) {
          // Bounce and rest
          ax = 0.1;
          ay = 0.1;
          az = 1.0;
          gx = 5;
          gy = 5;
          gz = 5;
        } else if (t >= dropTimeSec + 0.5) {
          // User immediately picks phone back up (continuous high variance movement!)
          ax = 0.4 * Math.sin(t * 7);
          ay = 0.5 * Math.cos(t * 6);
          az = 1.0 + 0.4 * Math.sin(t * 8);
          gx = 45 * Math.sin(t * 4);
          gy = 35 * Math.cos(t * 5);
          gz = 25 * Math.sin(t * 3);
        }

        const accel = { x: ax, y: ay, z: az };
        const gyro = { x: gx, y: gy, z: gz };
        const gMag = vectorMagnitude(accel);
        const gyroMag = vectorMagnitude(gyro);
        const jerk = computeJerk(gMag, prevG, dt);
        prevG = gMag;

        const angles = computeEulerAngles(accel, gyro, roll, pitch, dt);
        roll = angles.roll;
        pitch = angles.pitch;

        samples.push({
          timestamp: Math.round(t * 1000),
          accel,
          accelMagnitude: gMag,
          gyro,
          gyroMagnitude: gyroMag,
          jerk,
          rollDeg: roll,
          pitchDeg: pitch,
        });
      }

      return samples;
    },
  },
  {
    id: 'harsh_braking_false_alarm',
    name: '🛑 Harsh Emergency Braking (False Alarm)',
    category: 'FALSE_POSITIVE',
    description: 'Driver slams on brakes at 90 km/h: moderate linear deceleration (1.4g), low jerk, zero angular rotation (<15°/s), no structural collision.',
    expectedOutcome: 'REJECT_FALSE_ALARM',
    recommendedProfile: 'car',
    generateSamples: (samplingRateHz = 50) => {
      const dt = 1 / samplingRateHz;
      const totalDurationSec = 6.0;
      const totalSteps = Math.floor(totalDurationSec * samplingRateHz);
      const samples: TelemetrySample[] = [];

      let roll = 0;
      let pitch = 0;
      let prevG = 1.0;
      const brakeStartSec = 1.5;

      for (let i = 0; i < totalSteps; i++) {
        const t = i * dt;
        let ax = 0.02 * Math.sin(t * 5);
        let ay = 0.05;
        let az = 1.0;
        let gx = 0.5 * Math.sin(t * 2);
        let gy = 0.8 * Math.cos(t * 2);
        let gz = 0.3 * Math.sin(t * 2);
        let speed = 90;

        if (t >= brakeStartSec && t < brakeStartSec + 1.8) {
          // Linear braking deceleration over 1.8s
          const progress = (t - brakeStartSec) / 1.8;
          ay = -1.35 * (1 - Math.pow(progress - 0.5, 2)); // 1.35g linear decel
          az = 1.05; // slight forward nosedive
          gx = 1.5;
          gy = 8.0; // slight nosedive tilt
          gz = 1.0;
          speed = Math.max(0, 90 * (1 - progress));
        } else if (t >= brakeStartSec + 1.8) {
          // Stopped at traffic light
          ay = 0;
          az = 1.0;
          speed = 0;
        }

        const accel = { x: ax, y: ay, z: az };
        const gyro = { x: gx, y: gy, z: gz };
        const gMag = vectorMagnitude(accel);
        const gyroMag = vectorMagnitude(gyro);
        const jerk = computeJerk(gMag, prevG, dt);
        prevG = gMag;

        const angles = computeEulerAngles(accel, gyro, roll, pitch, dt);
        roll = angles.roll;
        pitch = angles.pitch;

        samples.push({
          timestamp: Math.round(t * 1000),
          accel,
          accelMagnitude: gMag,
          gyro,
          gyroMagnitude: gyroMag,
          jerk,
          rollDeg: roll,
          pitchDeg: pitch,
          speedKmh: speed,
        });
      }

      return samples;
    },
  },
  {
    id: 'speed_bump_false_alarm',
    name: '🕳️ Speed Bump / Pothole (False Alarm)',
    category: 'FALSE_POSITIVE',
    description: 'Vehicle drives over a road speed bump: isolated vertical Z-axis spike (2.3g), zero planar deceleration shock, continuous forward motion.',
    expectedOutcome: 'REJECT_FALSE_ALARM',
    recommendedProfile: 'car',
    generateSamples: (samplingRateHz = 50) => {
      const dt = 1 / samplingRateHz;
      const totalDurationSec = 5.0;
      const totalSteps = Math.floor(totalDurationSec * samplingRateHz);
      const samples: TelemetrySample[] = [];

      let roll = 0;
      let pitch = 0;
      let prevG = 1.0;
      const bumpTimeSec = 1.8;

      for (let i = 0; i < totalSteps; i++) {
        const t = i * dt;
        let ax = 0.05 * Math.sin(t * 10);
        let ay = 0.05 * Math.cos(t * 10);
        let az = 1.0;
        let gx = 2 * Math.sin(t * 3);
        let gy = 2 * Math.cos(t * 3);
        let gz = 1 * Math.sin(t * 3);
        let speed = 40;

        if (t >= bumpTimeSec && t < bumpTimeSec + 0.08) {
          // Vertical shock only (80ms)
          const progress = (t - bumpTimeSec) / 0.08;
          az = 1.0 + 2.1 * Math.sin(progress * Math.PI); // 2.3g vertical
          ay = 0.2; // minimal decel
          gx = 15 * Math.sin(progress * Math.PI);
          gy = 20 * Math.sin(progress * Math.PI);
        }

        const accel = { x: ax, y: ay, z: az };
        const gyro = { x: gx, y: gy, z: gz };
        const gMag = vectorMagnitude(accel);
        const gyroMag = vectorMagnitude(gyro);
        const jerk = computeJerk(gMag, prevG, dt);
        prevG = gMag;

        const angles = computeEulerAngles(accel, gyro, roll, pitch, dt);
        roll = angles.roll;
        pitch = angles.pitch;

        samples.push({
          timestamp: Math.round(t * 1000),
          accel,
          accelMagnitude: gMag,
          gyro,
          gyroMagnitude: gyroMag,
          jerk,
          rollDeg: roll,
          pitchDeg: pitch,
          speedKmh: speed,
        });
      }

      return samples;
    },
  },
  {
    id: 'jogging_false_alarm',
    name: '🏃 Running / Jogging (False Alarm)',
    category: 'FALSE_POSITIVE',
    description: 'Human running gait: continuous periodic 1.8g sinusoidal peaks at 2.4Hz cadence with rhythmic swinging.',
    expectedOutcome: 'REJECT_FALSE_ALARM',
    recommendedProfile: 'pedestrian',
    generateSamples: (samplingRateHz = 50) => {
      const dt = 1 / samplingRateHz;
      const totalDurationSec = 5.0;
      const totalSteps = Math.floor(totalDurationSec * samplingRateHz);
      const samples: TelemetrySample[] = [];

      let roll = 0;
      let pitch = 0;
      let prevG = 1.0;

      for (let i = 0; i < totalSteps; i++) {
        const t = i * dt;
        const cadence = 2.4; // 2.4 Hz step cadence
        const ax = 0.4 * Math.sin(2 * Math.PI * cadence * t);
        const ay = 0.3 * Math.cos(2 * Math.PI * cadence * t);
        const az = 1.0 + 0.8 * Math.abs(Math.sin(2 * Math.PI * cadence * t)); // ~1.8g step impact
        const gx = 45 * Math.sin(2 * Math.PI * cadence * t);
        const gy = 30 * Math.cos(2 * Math.PI * cadence * t);
        const gz = 20 * Math.sin(2 * Math.PI * cadence * t);

        const accel = { x: ax, y: ay, z: az };
        const gyro = { x: gx, y: gy, z: gz };
        const gMag = vectorMagnitude(accel);
        const gyroMag = vectorMagnitude(gyro);
        const jerk = computeJerk(gMag, prevG, dt);
        prevG = gMag;

        const angles = computeEulerAngles(accel, gyro, roll, pitch, dt);
        roll = angles.roll;
        pitch = angles.pitch;

        samples.push({
          timestamp: Math.round(t * 1000),
          accel,
          accelMagnitude: gMag,
          gyro,
          gyroMagnitude: gyroMag,
          jerk,
          rollDeg: roll,
          pitchDeg: pitch,
          speedKmh: 10,
        });
      }

      return samples;
    },
  },
];
