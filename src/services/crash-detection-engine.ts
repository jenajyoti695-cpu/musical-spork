import { PROFILE_CONFIGS } from '@/constants/crash-profiles';
import {
  CrashEventData,
  DetectionState,
  ProfileConfig,
  TelemetrySample,
  VehicleProfile,
} from '@/types/crash';
import { EmergencyService } from './emergency-service';
import { MLAccidentClassifier } from './ml-accident-classifier';
import { SensorManager } from './sensor-manager';
import { classifyCrashPattern } from './sensor-math';

export interface CrashEngineCallbacks {
  onStateChange?: (state: DetectionState) => void;
  onTelemetry?: (sample: TelemetrySample) => void;
  onImpactDetected?: (sample: TelemetrySample) => void;
  onCountdownTick?: (secondsRemaining: number) => void;
  onCountdownStarted?: (event: CrashEventData) => void;
  onSosTriggered?: (event: CrashEventData) => void;
  onAlertCancelled?: () => void;
  onFalseAlarmRejected?: (reason: string) => void;
}

export class CrashDetectionEngine {
  private state: DetectionState = 'IDLE';
  private profile: VehicleProfile = 'car';
  private config: ProfileConfig = PROFILE_CONFIGS.car;
  private callbacks: CrashEngineCallbacks = {};

  private unsubscribeSensor: (() => void) | null = null;
  private countdownTimer: any = null;
  private secondsRemaining = 0;
  private pendingCrashEvent: CrashEventData | null = null;
  private recentSamples: TelemetrySample[] = [];

  // Replaces the old discrete frame counter with a physics-based continuous energy accumulator
  private kineticEnergyAccumulator = 0.0;

  constructor(profile: VehicleProfile = 'car', config?: ProfileConfig) {
    this.profile = profile;
    this.config = config || PROFILE_CONFIGS[profile] || PROFILE_CONFIGS.car;
  }

  public setCallbacks(callbacks: CrashEngineCallbacks): void {
    this.callbacks = callbacks;
  }

  public setProfile(profile: VehicleProfile, customConfig?: ProfileConfig): void {
    this.profile = profile;
    this.config = customConfig || PROFILE_CONFIGS[profile] || PROFILE_CONFIGS.car;
    this.kineticEnergyAccumulator = 0.0;
  }

  public getState(): DetectionState {
    return this.state;
  }

  public getProfile(): VehicleProfile {
    return this.profile;
  }

  public getConfig(): ProfileConfig {
    return this.config;
  }

  public getSecondsRemaining(): number {
    return this.secondsRemaining;
  }

  public start(): void {
    if (this.state !== 'IDLE' && this.state !== 'CANCELLED') return;

    this.kineticEnergyAccumulator = 0.0;
    this.setState('MONITORING');
    SensorManager.startMonitoring(50);

    if (this.unsubscribeSensor) this.unsubscribeSensor();
    this.unsubscribeSensor = SensorManager.subscribe((sample) => {
      this.processSample(sample);
    });
  }

  public startSimulation(): void {
    if (this.state !== 'IDLE' && this.state !== 'CANCELLED') return;
    this.kineticEnergyAccumulator = 0.0;
    this.setState('MONITORING');
  }

  public stop(): void {
    this.cleanupTimers();
    if (this.unsubscribeSensor) {
      this.unsubscribeSensor();
      this.unsubscribeSensor = null;
    }
    SensorManager.stopMonitoring();
    EmergencyService.stopEmergencySiren();
    this.pendingCrashEvent = null;
    this.kineticEnergyAccumulator = 0.0;
    this.setState('IDLE');
  }

  public cancelCountdown(): void {
    this.cleanupTimers();
    EmergencyService.stopEmergencySiren();
    this.pendingCrashEvent = null;
    this.kineticEnergyAccumulator = 0.0;
    this.setState('CANCELLED');
    
    if (this.callbacks.onAlertCancelled) {
      this.callbacks.onAlertCancelled();
    }
    
    setTimeout(() => {
      if (this.state === 'CANCELLED') {
        this.setState('MONITORING');
      }
    }, 2000);
  }

  public async dispatchNow(): Promise<void> {
    if (!this.pendingCrashEvent) return;
    this.cleanupTimers();
    await this.dispatchEmergencySOS(this.pendingCrashEvent);
  }

  /**
   * Main real-time algorithmic sensor processing loop.
   * Uses a Kinematic Severity Index (Sum of Squares) and a Leaky Integrator.
   */
  public processSample(sample: TelemetrySample): void {
    if (this.callbacks.onTelemetry) {
      this.callbacks.onTelemetry(sample);
    }

    this.recentSamples.push(sample);
    if (this.recentSamples.length > 50) {
      this.recentSamples.shift();
    }

    if (this.state === 'MONITORING') {
      const cfg = this.config;

      // 1. Normalize sensor readings against profile thresholds (Creates a ratio where 1.0 = Threshold)
      const normG = sample.accelMagnitude / cfg.impactThresholdG;
      const normGyro = sample.gyroMagnitude / cfg.gyroThresholdDegPerSec;
      
      // Calculate a baseline jerk threshold dynamically based on impact threshold (assuming 50Hz sample rate)
      const jerkThreshold = cfg.impactThresholdG * 12.5; 
      const normJerk = (sample.jerk || 0) / jerkThreshold;

      // 2. Calculate Instantaneous Kinematic Severity Index (KSI)
      // Squaring the values acts as a mathematical high-pass filter. 
      // A 0.5 ratio becomes 0.25 (ignored). A 2.0 ratio becomes 4.0 (amplified).
      const instantaneousEnergy = (normG ** 2) + (normGyro ** 2) + (normJerk ** 2);

      // 3. Leaky Integrator (Accumulates energy over time, bleeds off by 20% every frame)
      // This perfectly models the physics of a sustained crash structure crumpling.
      this.kineticEnergyAccumulator = (this.kineticEnergyAccumulator * 0.80) + instantaneousEnergy;

      // 4. Trigger Conditions
      // Condition A: Catastrophic instantaneous impact (e.g. hitting a concrete wall - massive spike in one frame)
      const isCatastrophicSpike = instantaneousEnergy >= 4.5; 
      
      // Condition B: Sustained violent energy (e.g. rollover or multi-car pileup - moderate energy over many frames)
      const isSustainedCrash = this.kineticEnergyAccumulator >= 8.0;

      if (isCatastrophicSpike || isSustainedCrash) {
        // Reset accumulator to prevent multi-triggering
        this.kineticEnergyAccumulator = 0.0;
        this.triggerImmediateCrash(sample, instantaneousEnergy, isCatastrophicSpike ? "Instantaneous Shock" : "Sustained Tumble");
      }
    }
  }

  private triggerImmediateCrash(sample: TelemetrySample, energyScore: number, triggerType: string): void {
    const pattern = classifyCrashPattern(
      this.recentSamples,
      sample.accelMagnitude,
      sample.gyroMagnitude,
      Math.abs(sample.rollDeg) + Math.abs(sample.pitchDeg),
      this.profile
    );

    const mlPrediction = MLAccidentClassifier.classifyEdge(this.recentSamples);

    const eventData: CrashEventData = {
      timestamp: sample.timestamp || Date.now(),
      profile: this.profile,
      crashType: pattern.crashType,
      crashTypeLabel: pattern.label,
      peakG: Math.max(sample.accelMagnitude, this.config.impactThresholdG),
      peakGyroDegPerSec: Math.max(sample.gyroMagnitude, this.config.gyroThresholdDegPerSec),
      peakJerk: sample.jerk,
      tiltAngleDeg: Math.abs(sample.rollDeg) + Math.abs(sample.pitchDeg),
      confidenceScore: mlPrediction.accidentProbability,
      reasons: [
        `Trigger: ${triggerType} (Energy Index: ${energyScore.toFixed(2)})`,
        `Kinematic Classifier: ${pattern.label}`,
        `Violent Shock Peak: ${sample.accelMagnitude.toFixed(2)}g`,
        `Violent Angular Rate: ${sample.gyroMagnitude.toFixed(1)}°/s`,
        `ML Confidence: ${Math.round(mlPrediction.accidentProbability * 100)}% (${mlPrediction.severityTier})`,
      ],
      telemetryHistory: [...this.recentSamples],
      mlPrediction,
    };

    if (this.callbacks.onImpactDetected) {
      this.callbacks.onImpactDetected(sample);
    }

    this.startCountdown(eventData);

    MLAccidentClassifier.classifyOnlineAsync(eventData).then((onlinePred) => {
      if (this.pendingCrashEvent && onlinePred.modelType === 'HYBRID_VERIFIED') {
        this.pendingCrashEvent.mlPrediction = onlinePred;
        this.pendingCrashEvent.confidenceScore = onlinePred.accidentProbability;
      }
    }).catch(() => {});
  }

  public startCountdown(event: CrashEventData): void {
    this.pendingCrashEvent = event;
    this.secondsRemaining = this.config.countdownDurationSec;
    this.setState('COUNTDOWN_ACTIVE');

    if (this.callbacks.onCountdownStarted) {
      this.callbacks.onCountdownStarted(event);
    }
    if (this.callbacks.onCountdownTick) {
      this.callbacks.onCountdownTick(this.secondsRemaining);
    }

    EmergencyService.playEmergencySiren();

    this.cleanupTimers();
    this.countdownTimer = setInterval(() => {
      this.secondsRemaining -= 1;

      if (this.callbacks.onCountdownTick) {
        this.callbacks.onCountdownTick(this.secondsRemaining);
      }

      if (this.secondsRemaining <= 0) {
        this.cleanupTimers();
        this.dispatchEmergencySOS(event);
      }
    }, 1000);
  }

  private async dispatchEmergencySOS(event: CrashEventData): Promise<void> {
    this.cleanupTimers();
    this.setState('SOS_DISPATCHED');

    if (this.callbacks.onSosTriggered) {
      this.callbacks.onSosTriggered(event);
    }

    await EmergencyService.dispatchSOS(event);
  }

  private setState(newState: DetectionState): void {
    this.state = newState;
    if (this.callbacks.onStateChange) {
      this.callbacks.onStateChange(newState);
    }
  }

  private cleanupTimers(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  public triggerCountdown(event: CrashEventData): void {
    this.startCountdown(event);
  }
}