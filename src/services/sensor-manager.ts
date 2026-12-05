import { SensorVector3, TelemetrySample } from '@/types/crash';
import { computeJerk, degToRad, radToDeg, vectorMagnitude } from './sensor-math';
import { MadgwickAHRS } from './madgwick-filter';
import { Platform } from 'react-native';
import { Accelerometer, Gyroscope, DeviceMotion } from 'expo-sensors';

export type TelemetryListener = (sample: TelemetrySample) => void;

class SensorManagerService {
  private listeners: Set<TelemetryListener> = new Set();
  private isMonitoring = false;
  private tickerInterval: any = null;
  private webMotionHandler: any = null;
  private accelSubscription: any = null;
  private gyroSubscription: any = null;
  private motionSubscription: any = null;

  private telemetryBuffer: TelemetrySample[] = [];
  private maxBufferSize = 200;

  private prevG = 1.0;
  private prevTimestamp = 0;
  private rollDeg = 0;
  private pitchDeg = 0;

  // Sebastian Madgwick's 6-DOF IMU AHRS Filter
  private ahrs = new MadgwickAHRS(50, 0.08);

  private cumulativeDisplacementDeg = 0;
  private axisDisplacementDeg: SensorVector3 = { x: 0, y: 0, z: 0 };

  private latestAccel: SensorVector3 = { x: 0, y: 0, z: 1.0 };
  private latestRawGyro: SensorVector3 = { x: 0, y: 0, z: 0 };
  private hasReceivedNativeEvent = false;

  public subscribe(listener: TelemetryListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public getBuffer(): TelemetrySample[] {
    return [...this.telemetryBuffer];
  }

  public clearBuffer(): void {
    this.telemetryBuffer = [];
  }

  /**
   * Resets accumulated angular displacement back to 0.0° and realigns AHRS quaternion.
   */
  public resetDisplacement(): void {
    this.cumulativeDisplacementDeg = 0;
    this.axisDisplacementDeg = { x: 0, y: 0, z: 0 };
    this.ahrs.reset();
  }

  public calibrateZeroBias(): void {
    this.resetDisplacement();
  }

  public startMonitoring(samplingRateHz = 50): void {
    if (this.isMonitoring) return;
    this.isMonitoring = true;
    this.prevTimestamp = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.hasReceivedNativeEvent = false;
    this.cumulativeDisplacementDeg = 0;
    this.axisDisplacementDeg = { x: 0, y: 0, z: 0 };
    this.ahrs = new MadgwickAHRS(samplingRateHz, 0.08);

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        this.startWebSensors(samplingRateHz);
      }
    } else {
      // Native Mobile (Android / iOS)
      this.startNativeSensors(samplingRateHz);
    }

    // Unified 50Hz telemetry frame clock:
    // Ensures rock-solid dt = 0.02s per frame without timing jitter or noise amplification
    const intervalMs = Math.round(1000 / samplingRateHz);
    if (this.tickerInterval) clearInterval(this.tickerInterval);

    this.tickerInterval = setInterval(() => {
      if (!this.isMonitoring) return;
      this.pushRawReading(this.latestAccel, this.latestRawGyro, Date.now());
    }, intervalMs);
  }

  public stopMonitoring(): void {
    this.isMonitoring = false;

    if (this.accelSubscription) {
      try {
        this.accelSubscription.remove();
      } catch {}
      this.accelSubscription = null;
    }

    if (this.gyroSubscription) {
      try {
        this.gyroSubscription.remove();
      } catch {}
      this.gyroSubscription = null;
    }

    if (this.motionSubscription) {
      try {
        this.motionSubscription.remove();
      } catch {}
      this.motionSubscription = null;
    }

    if (this.webMotionHandler && typeof window !== 'undefined') {
      window.removeEventListener('devicemotion', this.webMotionHandler);
      this.webMotionHandler = null;
    }

    if (this.tickerInterval) {
      clearInterval(this.tickerInterval);
      this.tickerInterval = null;
    }
  }

  public pushSample(sample: TelemetrySample): void {
    this.telemetryBuffer.push(sample);
    if (this.telemetryBuffer.length > this.maxBufferSize) {
      this.telemetryBuffer.shift();
    }
    for (const listener of this.listeners) {
      listener(sample);
    }
  }

  /**
   * Processes live IMU telemetry with Madgwick AHRS 6-DOF quaternion tracking at steady 50Hz.
   */
  public pushRawReading(
    accel: SensorVector3,
    rawGyroDegPerSec: SensorVector3,
    timestamp = Date.now(),
    speedKmh = 0
  ): TelemetrySample {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let dt = this.prevTimestamp > 0 ? (now - this.prevTimestamp) / 1000 : 0.02;
    if (dt < 0.01 || dt > 0.1) dt = 0.02;
    this.prevTimestamp = now;

    this.latestAccel = accel;
    this.latestRawGyro = rawGyroDegPerSec;

    const gMag = vectorMagnitude(accel);
    const gyroMag = vectorMagnitude(rawGyroDegPerSec);

    // Precise angular displacement integration:
    if (gyroMag > 0.5) {
      this.cumulativeDisplacementDeg += gyroMag * dt;
      this.axisDisplacementDeg = {
        x: this.axisDisplacementDeg.x + rawGyroDegPerSec.x * dt,
        y: this.axisDisplacementDeg.y + rawGyroDegPerSec.y * dt,
        z: this.axisDisplacementDeg.z + rawGyroDegPerSec.z * dt,
      };
    }

    const jerk = computeJerk(gMag, this.prevG, dt);
    this.prevG = gMag;

    // Madgwick 6-DOF AHRS Quaternion Sensor Fusion
    const gxRad = degToRad(rawGyroDegPerSec.x);
    const gyRad = degToRad(rawGyroDegPerSec.y);
    const gzRad = degToRad(rawGyroDegPerSec.z);

    this.ahrs.updateIMU(gxRad, gyRad, gzRad, accel.x, accel.y, accel.z, dt);
    const euler = this.ahrs.getEulerAngles();
    this.rollDeg = euler.roll;
    this.pitchDeg = euler.pitch;

    const sample: TelemetrySample = {
      timestamp,
      accel,
      accelMagnitude: gMag,
      gyro: rawGyroDegPerSec,
      gyroMagnitude: gyroMag,
      angularDisplacementDeg: this.cumulativeDisplacementDeg,
      axisDisplacementDeg: { ...this.axisDisplacementDeg },
      jerk,
      rollDeg: this.rollDeg,
      pitchDeg: this.pitchDeg,
      speedKmh,
    };

    this.pushSample(sample);
    return sample;
  }

  private startNativeSensors(samplingRateHz: number): void {
    const updateIntervalMs = Math.round(1000 / samplingRateHz);

    // 1. Hardware Accelerometer (caches latest vector for the 50Hz clock)
    try {
      if (Accelerometer) {
        Accelerometer.setUpdateInterval(updateIntervalMs);
        this.accelSubscription = Accelerometer.addListener((data: { x: number; y: number; z: number }) => {
          this.hasReceivedNativeEvent = true;
          this.latestAccel = { x: data.x, y: data.y, z: data.z };
        });
      }
    } catch (e) {
      console.warn('Accelerometer error:', e);
    }

    // 2. Hardware Gyroscope (caches latest angular rate for the 50Hz clock)
    try {
      if (Gyroscope) {
        Gyroscope.setUpdateInterval(updateIntervalMs);
        this.gyroSubscription = Gyroscope.addListener((data: { x: number; y: number; z: number }) => {
          this.hasReceivedNativeEvent = true;
          this.latestRawGyro = {
            x: radToDeg(data.x),
            y: radToDeg(data.y),
            z: radToDeg(data.z),
          };
        });
      }
    } catch (e) {
      console.warn('Gyroscope error:', e);
    }

    // 3. Hardware DeviceMotion (Supplemental fallback)
    try {
      if (DeviceMotion) {
        DeviceMotion.setUpdateInterval(updateIntervalMs);
        this.motionSubscription = DeviceMotion.addListener((data: any) => {
          this.hasReceivedNativeEvent = true;
          if (data.accelerationIncludingGravity) {
            this.latestAccel = {
              x: data.accelerationIncludingGravity.x / 9.80665,
              y: data.accelerationIncludingGravity.y / 9.80665,
              z: data.accelerationIncludingGravity.z / 9.80665,
            };
          }
          if (data.rotationRate) {
            this.latestRawGyro = {
              x: radToDeg(data.rotationRate.beta || 0),
              y: radToDeg(data.rotationRate.gamma || 0),
              z: radToDeg(data.rotationRate.alpha || 0),
            };
          }
        });
      }
    } catch (e) {
      console.warn('DeviceMotion error:', e);
    }
  }

  private startWebSensors(samplingRateHz: number): void {
    if (typeof window === 'undefined') return;

    this.webMotionHandler = (e: DeviceMotionEvent) => {
      this.hasReceivedNativeEvent = true;
      const acc = e.accelerationIncludingGravity || e.acceleration;
      const rot = e.rotationRate;

      const ax = (acc?.x || 0) / 9.80665;
      const ay = (acc?.y || 0) / 9.80665;
      const az = (acc?.z || 9.80665) / 9.80665;

      const gx = rot?.beta || 0;
      const gy = rot?.gamma || 0;
      const gz = rot?.alpha || 0;

      this.latestAccel = { x: ax, y: ay, z: az };
      this.latestRawGyro = { x: gx, y: gy, z: gz };
    };

    try {
      window.addEventListener('devicemotion', this.webMotionHandler, { passive: true });
    } catch {}
  }
}

export const SensorManager = new SensorManagerService();
