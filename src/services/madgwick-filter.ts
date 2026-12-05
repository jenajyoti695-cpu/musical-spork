import { SensorVector3 } from '@/types/crash';

/**
 * Sebastian Madgwick's IMU AHRS Orientation Filter (Quaternion-based)
 * Reference: S.O.H. Madgwick, "An efficient orientation filter for inertial and inertial/magnetic sensor arrays"
 *
 * Provides orientation quaternion estimation for 6-DOF IMU (Accelerometer + Gyroscope).
 * Features:
 * - Gradient descent optimization on gravity vector
 * - Zero gimbal lock
 * - High accuracy dynamic attitude tracking
 */
export class MadgwickAHRS {
  public beta: number; // Algorithm gain representing filter divergence rate
  public q0: number;   // Quaternion scalar
  public q1: number;   // Quaternion x
  public q2: number;   // Quaternion y
  public q3: number;   // Quaternion z
  public samplePeriod: number;

  constructor(sampleFreq = 50, beta = 0.1) {
    this.samplePeriod = 1.0 / sampleFreq;
    this.beta = beta;
    this.q0 = 1.0;
    this.q1 = 0.0;
    this.q2 = 0.0;
    this.q3 = 0.0;
  }

  /**
   * Updates quaternion state based on raw accelerometer (in g or m/s²) and gyroscope (in rad/s).
   */
  public updateIMU(
    gx: number,
    gy: number,
    gz: number,
    ax: number,
    ay: number,
    az: number,
    dt?: number
  ): void {
    const deltaT = dt && dt > 0.001 && dt < 0.2 ? dt : this.samplePeriod;

    let qDot1 = 0.5 * (-this.q1 * gx - this.q2 * gy - this.q3 * gz);
    let qDot2 = 0.5 * (this.q0 * gx + this.q2 * gz - this.q3 * gy);
    let qDot3 = 0.5 * (this.q0 * gy - this.q1 * gz + this.q3 * gx);
    let qDot4 = 0.5 * (this.q0 * gz + this.q1 * gy - this.q2 * gx);

    // Compute feedback only if accelerometer measurement is valid (not in freefall 0g)
    const aNorm = Math.sqrt(ax * ax + ay * ay + az * az);
    if (aNorm > 0.1) {
      // Normalise accelerometer measurement
      const recipNorm = 1.0 / aNorm;
      const _ax = ax * recipNorm;
      const _ay = ay * recipNorm;
      const _az = az * recipNorm;

      // Auxiliary variables to avoid repeated arithmetic
      const _2q0 = 2.0 * this.q0;
      const _2q1 = 2.0 * this.q1;
      const _2q2 = 2.0 * this.q2;
      const _2q3 = 2.0 * this.q3;
      const _4q0 = 4.0 * this.q0;
      const _4q1 = 4.0 * this.q1;
      const _4q2 = 4.0 * this.q2;
      const _8q1 = 8.0 * this.q1;
      const _8q2 = 8.0 * this.q2;
      const q0q0 = this.q0 * this.q0;
      const q1q1 = this.q1 * this.q1;
      const q2q2 = this.q2 * this.q2;
      const q3q3 = this.q3 * this.q3;

      // Gradient decent algorithm corrective step
      let s0 = _4q0 * q2q2 + _2q2 * _ax + _4q0 * q1q1 - _2q1 * _ay;
      let s1 = _4q1 * q3q3 - _2q3 * _ax + 4.0 * q0q0 * this.q1 - _2q0 * _ay - _4q1 + _8q1 * q1q1 + _8q1 * q2q2 + _4q1 * _az;
      let s2 = 4.0 * q0q0 * this.q2 + _2q0 * _ax + _4q2 * q3q3 - _2q3 * _ay - _4q2 + _8q2 * q1q1 + _8q2 * q2q2 + _4q2 * _az;
      let s3 = 4.0 * q1q1 * this.q3 - _2q1 * _ax + 4.0 * q2q2 * this.q3 - _2q2 * _ay;

      const sNorm = Math.sqrt(s0 * s0 + s1 * s1 + s2 * s2 + s3 * s3);
      if (sNorm > 0.0001) {
        const recipS = 1.0 / sNorm;
        s0 *= recipS;
        s1 *= recipS;
        s2 *= recipS;
        s3 *= recipS;

        // Apply feedback step
        qDot1 -= this.beta * s0;
        qDot2 -= this.beta * s1;
        qDot3 -= this.beta * s2;
        qDot4 -= this.beta * s3;
      }
    }

    // Integrate rate of change of quaternion to determine quaternion
    this.q0 += qDot1 * deltaT;
    this.q1 += qDot2 * deltaT;
    this.q2 += qDot3 * deltaT;
    this.q3 += qDot4 * deltaT;

    // Normalise quaternion
    const qNorm = Math.sqrt(this.q0 * this.q0 + this.q1 * this.q1 + this.q2 * this.q2 + this.q3 * this.q3);
    if (qNorm > 0.0001) {
      const recipQ = 1.0 / qNorm;
      this.q0 *= recipQ;
      this.q1 *= recipQ;
      this.q2 *= recipQ;
      this.q3 *= recipQ;
    }
  }

  /**
   * Converts internal quaternion representation to Euler Angles (in Degrees):
   * - Roll: [-180, 180] deg
   * - Pitch: [-90, 90] deg
   * - Yaw: [-180, 180] deg
   */
  public getEulerAngles(): { roll: number; pitch: number; yaw: number } {
    const q0 = this.q0;
    const q1 = this.q1;
    const q2 = this.q2;
    const q3 = this.q3;

    // Roll (x-axis rotation)
    const sinr_cosp = 2 * (q0 * q1 + q2 * q3);
    const cosr_cosp = 1 - 2 * (q1 * q1 + q2 * q2);
    const roll = Math.atan2(sinr_cosp, cosr_cosp) * (180 / Math.PI);

    // Pitch (y-axis rotation)
    const sinp = 2 * (q0 * q2 - q3 * q1);
    let pitch = 0;
    if (Math.abs(sinp) >= 1) {
      pitch = (Math.sign(sinp) * Math.PI) / 2 * (180 / Math.PI); // use 90 degrees if out of range
    } else {
      pitch = Math.asin(sinp) * (180 / Math.PI);
    }

    // Yaw (z-axis rotation)
    const siny_cosp = 2 * (q0 * q3 + q1 * q2);
    const cosy_cosp = 1 - 2 * (q2 * q2 + q3 * q3);
    const yaw = Math.atan2(siny_cosp, cosy_cosp) * (180 / Math.PI);

    return { roll, pitch, yaw };
  }

  public reset(): void {
    this.q0 = 1.0;
    this.q1 = 0.0;
    this.q2 = 0.0;
    this.q3 = 0.0;
  }
}
