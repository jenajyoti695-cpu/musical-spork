import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CrashDetectionEngine } from '@/services/crash-detection-engine';
import { StorageService } from '@/services/storage-service';
import {
  CrashEventData,
  DetectionState,
  SensorVector3,
  TelemetrySample,
  VehicleProfile,
} from '@/types/crash';
import { PROFILE_CONFIGS } from '@/constants/crash-profiles';
import { GForceMeter } from '@/components/g-force-meter';
import { GyroLeveler } from '@/components/gyro-leveler';
import { LiveTelemetryChart } from '@/components/live-telemetry-chart';
import { SosCountdownModal } from '@/components/sos-countdown-modal';
import { useRouter } from 'expo-router';

interface TelemetryState {
  currentG: number;
  peakG: number;
  accel: SensorVector3;
  currentGyro: number;
  peakGyro: number;
  gyro: SensorVector3;
  rollDeg: number;
  pitchDeg: number;
  angularDisplacementDeg: number;
  axisDisplacementDeg: SensorVector3;
  history: TelemetrySample[];
  frameCount: number;
}

export default function HomeScreen() {
  const router = useRouter();

  // Primary state
  const [isProtectionActive, setIsProtectionActive] = useState(true);
  const [profile, setProfile] = useState<VehicleProfile>('car');
  const [state, setState] = useState<DetectionState>('IDLE');
  const [secondsRemaining, setSecondsRemaining] = useState(20);
  const [latestCrashEvent, setLatestCrashEvent] = useState<CrashEventData | null>(null);
  const [falseAlarmReason, setFalseAlarmReason] = useState<string | null>(null);
  const [showAdvancedTelemetry, setShowAdvancedTelemetry] = useState(true);

  // Consolidated high-performance telemetry state
  const [telemetry, setTelemetry] = useState<TelemetryState>({
    currentG: 1.0,
    peakG: 1.0,
    accel: { x: 0, y: 0, z: 1.0 },
    currentGyro: 0,
    peakGyro: 0,
    gyro: { x: 0, y: 0, z: 0 },
    rollDeg: 0,
    pitchDeg: 0,
    angularDisplacementDeg: 0,
    axisDisplacementDeg: { x: 0, y: 0, z: 0 },
    history: [],
    frameCount: 0,
  });

  const engineRef = useRef<CrashDetectionEngine | null>(null);

  useEffect(() => {
    let isMounted = true;

    const initEngine = async () => {
      const savedProfile = await StorageService.getActiveProfile();
      const savedConfig = await StorageService.getProfileConfig(savedProfile);
      
      if (!isMounted) return;
      setProfile(savedProfile);

      const engine = new CrashDetectionEngine(savedProfile, savedConfig);
      engineRef.current = engine;

      engine.setCallbacks({
        onStateChange: (newState) => {
          if (isMounted) setState(newState);
        },
        onTelemetry: (sample) => {
          if (!isMounted) return;

          setTelemetry((prev) => {
            const nextHistory = [...prev.history, sample];
            return {
              currentG: sample.accelMagnitude,
              peakG: Math.max(prev.peakG, sample.accelMagnitude),
              accel: sample.accel,
              currentGyro: sample.gyroMagnitude,
              peakGyro: Math.max(prev.peakGyro, sample.gyroMagnitude),
              gyro: sample.gyro,
              rollDeg: sample.rollDeg,
              pitchDeg: sample.pitchDeg,
              angularDisplacementDeg: sample.angularDisplacementDeg ?? prev.angularDisplacementDeg,
              axisDisplacementDeg: sample.axisDisplacementDeg ?? prev.axisDisplacementDeg,
              history: nextHistory.length > 50 ? nextHistory.slice(-50) : nextHistory,
              frameCount: prev.frameCount + 1,
            };
          });
        },
        onCountdownTick: (secs) => {
          if (isMounted) setSecondsRemaining(secs);
        },
        onImpactDetected: () => {
          if (isMounted) setFalseAlarmReason(null);
        },
        onCountdownStarted: (event) => {
          if (isMounted) setLatestCrashEvent(event);
        },
        onSosTriggered: (event) => {
          if (isMounted) setLatestCrashEvent(event);
        },
        onAlertCancelled: () => {
          if (isMounted) setLatestCrashEvent(null);
        },
        onFalseAlarmRejected: (reason) => {
          if (!isMounted) return;
          setFalseAlarmReason(reason);
          setTimeout(() => {
            if (isMounted) setFalseAlarmReason(null);
          }, 6000);
        },
      });

      engine.start();
    };

    initEngine();

    return () => {
      isMounted = false;
      if (engineRef.current) {
        engineRef.current.stop();
        engineRef.current = null;
      }
    };
  }, []);

  const handleToggleProtection = (value: boolean) => {
    setIsProtectionActive(value);
    if (!engineRef.current) return;

    if (value) {
      engineRef.current.start();
    } else {
      engineRef.current.stop();
    }
  };

  const handleSelectProfile = async (newProfile: VehicleProfile) => {
    setProfile(newProfile);
    await StorageService.setActiveProfile(newProfile);
    const config = await StorageService.getProfileConfig(newProfile);
    if (engineRef.current) {
      engineRef.current.setProfile(newProfile, config);
    }
  };

  const handleManualPanicSOS = () => {
    if (engineRef.current) {
      const manualEvent: CrashEventData = {
        timestamp: Date.now(),
        profile,
        peakG: telemetry.currentG,
        peakGyroDegPerSec: telemetry.currentGyro,
        peakJerk: 0,
        tiltAngleDeg: 0,
        confidenceScore: 1.0,
        reasons: ['User manually triggered Emergency Panic SOS button'],
        telemetryHistory: telemetry.history,
      };
      setLatestCrashEvent(manualEvent);
      engineRef.current.triggerCountdown(manualEvent);
    }
  };

  const currentConfig = PROFILE_CONFIGS[profile] || PROFILE_CONFIGS.car;
  const isModalVisible = state === 'COUNTDOWN_ACTIVE' || state === 'SOS_DISPATCHED';

  const profileOptions = [
    { id: 'car' as VehicleProfile, title: 'Car / Auto', icon: '🚗', desc: 'Highway & City' },
    { id: 'motorcycle' as VehicleProfile, title: 'Motorcycle', icon: '🏍️', desc: 'Slide & Lean' },
    { id: 'bicycle' as VehicleProfile, title: 'Bicycle', icon: '🚲', desc: 'Commute & Trails' },
    { id: 'pedestrian' as VehicleProfile, title: 'Walking / Run', icon: '🏃', desc: 'Fall & Drop' },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Friendly Top Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.brandBadge}>
              <Text style={{ fontSize: 20 }}>🛡️</Text>
            </View>
            <View>
              <Text style={styles.appName}>CrashGuard</Text>
              <Text style={styles.appTagline}>Automatic Crash & Accident Protection</Text>
            </View>
          </View>

          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: isProtectionActive ? 'rgba(16, 185, 129, 0.15)' : 'rgba(100, 116, 139, 0.15)',
                borderColor: isProtectionActive ? '#059669' : '#334155',
              },
            ]}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: isProtectionActive ? '#10b981' : '#64748b' },
              ]}
            />
            <Text
              style={[
                styles.statusText,
                { color: isProtectionActive ? '#34d399' : '#94a3b8' },
              ]}>
              {isProtectionActive ? 'PROTECTED' : 'PAUSED'}
            </Text>
          </View>
        </View>

        {/* Live Hardware Telemetry & Joint AI Kinematics Banner */}
        <View style={styles.streamStatusCard}>
          <View style={styles.streamHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={styles.livePulseDot} />
              <Text style={styles.streamTitle}>50Hz JOINT 6-DOF HARDWARE + AI ML STREAMING</Text>
            </View>
            <Text style={styles.frameCounterText}>{telemetry.frameCount} frames</Text>
          </View>
          <View style={styles.streamMetricsRow}>
            <Text style={styles.streamMetric}>Accel: <Text style={{ color: '#38bdf8', fontWeight: '800' }}>{telemetry.currentG.toFixed(2)}g</Text></Text>
            <Text style={styles.streamMetric}>Gyro: <Text style={{ color: '#38bdf8', fontWeight: '800' }}>{telemetry.currentGyro.toFixed(1)}°/s</Text></Text>
            <Text style={styles.streamMetric}>Joint Power: <Text style={{ color: '#34d399', fontWeight: '800' }}>{(telemetry.currentG * (telemetry.currentGyro / 100.0)).toFixed(2)}</Text></Text>
            <Text style={styles.streamMetric}>Tilt: <Text style={{ color: '#a78bfa', fontWeight: '800' }}>{telemetry.angularDisplacementDeg.toFixed(1)}°</Text></Text>
          </View>
        </View>

        {/* Expo Dev Menu Shake Tip */}
        <View style={styles.expoTipCard}>
          <Text style={{ fontSize: 13 }}>💡</Text>
          <Text style={styles.expoTipText}>
            <Text style={{ fontWeight: '800', color: '#f8fafc' }}>Expo Dev Menu Tip: </Text>
            If shaking opens Expo's dev menu, tap <Text style={{ color: '#38bdf8', fontWeight: '700' }}>"Disable Shake Gesture"</Text> in that menu so physical shake tests pass directly to CrashGuard!
          </Text>
        </View>

        {/* False Alarm Reassurance Banner */}
        {falseAlarmReason && (
          <View style={styles.falseAlarmBanner}>
            <Text style={styles.falseAlarmIcon}>🛡️</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.falseAlarmTitle}>Safe Stop / False Alarm Filtered</Text>
              <Text style={styles.falseAlarmDesc}>{falseAlarmReason}</Text>
            </View>
          </View>
        )}

        {/* Big Friendly Hero Protection Card */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: isProtectionActive ? '#0f172a' : '#111827',
              borderColor: isProtectionActive ? '#2563eb' : '#1e293b',
            },
          ]}>
          <View style={styles.heroRow}>
            <View style={styles.heroIconBox}>
              <Text style={{ fontSize: 26 }}>{isProtectionActive ? '✅' : '⏸️'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>
                {isProtectionActive ? 'Accident Protection is Active' : 'Protection is Paused'}
              </Text>
              <Text style={styles.heroSub}>
                {isProtectionActive
                  ? 'Your phone is actively monitoring for collisions, rollovers, and severe impacts.'
                  : 'Tap the switch to resume automatic emergency detection.'}
              </Text>
            </View>
            <Switch
              value={isProtectionActive}
              onValueChange={handleToggleProtection}
              trackColor={{ false: '#334155', true: '#10b981' }}
              thumbColor="#ffffff"
            />
          </View>

          {/* Quick Safety Summary Pills */}
          <View style={styles.safetyBadgesRow}>
            <View style={styles.safetyBadgeItem}>
              <Text style={styles.safetyBadgeIcon}>⏱️</Text>
              <Text style={styles.safetyBadgeText}>20s Safety Cancel</Text>
            </View>
            <View style={styles.safetyBadgeItem}>
              <Text style={styles.safetyBadgeIcon}>📍</Text>
              <Text style={styles.safetyBadgeText}>GPS Location Sharing</Text>
            </View>
            <View style={styles.safetyBadgeItem}>
              <Text style={styles.safetyBadgeIcon}>🩸</Text>
              <Text style={styles.safetyBadgeText}>Medical ID Included</Text>
            </View>
          </View>
        </View>

        {/* Friendly 1-Tap Travel Mode Selector */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>SELECT YOUR ACTIVITY / VEHICLE</Text>
            <Text style={styles.sectionHelp}>Optimizes sensitivity</Text>
          </View>

          <View style={styles.modeGrid}>
            {profileOptions.map((opt) => {
              const isSelected = profile === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.modeCard, isSelected && styles.modeCardSelected]}
                  activeOpacity={0.8}
                  onPress={() => handleSelectProfile(opt.id)}>
                  <View style={[styles.modeIconBox, isSelected && styles.modeIconBoxSelected]}>
                    <Text style={{ fontSize: 24 }}>{opt.icon}</Text>
                  </View>
                  <Text style={[styles.modeTitle, isSelected && styles.modeTitleSelected]}>
                    {opt.title}
                  </Text>
                  <Text style={[styles.modeDesc, isSelected && styles.modeDescSelected]}>
                    {opt.desc}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Quick Manual Emergency SOS Button */}
        <TouchableOpacity
          style={styles.manualSosCard}
          activeOpacity={0.85}
          onPress={handleManualPanicSOS}>
          <View style={styles.manualSosIconBox}>
            <Text style={{ fontSize: 28 }}>🚨</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.manualSosTitle}>MANUAL EMERGENCY SOS</Text>
            <Text style={styles.manualSosSub}>
              Tap to instantly sound emergency siren and start 20s family dispatch
            </Text>
          </View>
          <Text style={styles.manualSosArrow}>→</Text>
        </TouchableOpacity>

        {/* Advanced Sensor Telemetry (Expanded by default) */}
        <View style={styles.advancedSection}>
          <TouchableOpacity
            style={styles.advancedToggle}
            activeOpacity={0.8}
            onPress={() => setShowAdvancedTelemetry(!showAdvancedTelemetry)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 16 }}>📊</Text>
              <Text style={styles.advancedToggleText}>
                {showAdvancedTelemetry ? 'Hide Real-Time Technical Sensors' : 'Show Real-Time Technical Sensors (Gauges & Chart)'}
              </Text>
            </View>
            <Text style={styles.advancedToggleArrow}>{showAdvancedTelemetry ? '▲' : '▼'}</Text>
          </TouchableOpacity>

          {showAdvancedTelemetry && (
            <View style={styles.gaugesContainer}>
              <GForceMeter
                currentG={telemetry.currentG}
                peakG={telemetry.peakG}
                thresholdG={currentConfig.impactThresholdG}
                accel={telemetry.accel}
              />

              <GyroLeveler
                currentGyro={telemetry.currentGyro}
                peakGyro={telemetry.peakGyro}
                thresholdGyro={currentConfig.gyroThresholdDegPerSec}
                gyro={telemetry.gyro}
                rollDeg={telemetry.rollDeg}
                pitchDeg={telemetry.pitchDeg}
                angularDisplacementDeg={telemetry.angularDisplacementDeg}
                axisDisplacementDeg={telemetry.axisDisplacementDeg}
              />

              <LiveTelemetryChart
                samples={telemetry.history}
                thresholdG={currentConfig.impactThresholdG}
              />
            </View>
          )}
        </View>

        {/* How It Works Explainer Card */}
        <View style={styles.explainerCard}>
          <Text style={styles.explainerTitle}>🛡️ How CrashGuard Protects You</Text>
          <View style={styles.stepsRow}>
            <View style={styles.stepItem}>
              <View style={styles.stepCircle}>
                <Text style={styles.stepNumber}>1</Text>
              </View>
              <Text style={styles.stepHeading}>Kinematic Impact</Text>
              <Text style={styles.stepBody}>Multi-axis IMU detects severe collision shock</Text>
            </View>

            <View style={styles.stepArrow}>
              <Text style={{ color: '#475569', fontSize: 16 }}>→</Text>
            </View>

            <View style={styles.stepItem}>
              <View style={styles.stepCircle}>
                <Text style={styles.stepNumber}>2</Text>
              </View>
              <Text style={styles.stepHeading}>20s Countdown</Text>
              <Text style={styles.stepBody}>Loud siren sounds to cancel if safe</Text>
            </View>

            <View style={styles.stepArrow}>
              <Text style={{ color: '#475569', fontSize: 16 }}>→</Text>
            </View>

            <View style={styles.stepItem}>
              <View style={styles.stepCircle}>
                <Text style={styles.stepNumber}>3</Text>
              </View>
              <Text style={styles.stepHeading}>Automatic SOS</Text>
              <Text style={styles.stepBody}>GPS & Medical ID sent to family</Text>
            </View>
          </View>
        </View>

        {/* Quick Action Navigation */}
        <View style={styles.quickNavRow}>
          <TouchableOpacity
            style={styles.quickNavCard}
            activeOpacity={0.85}
            onPress={() => router.push('/simulator' as any)}>
            <Text style={{ fontSize: 24 }}>⚡</Text>
            <View>
              <Text style={styles.quickNavTitle}>Simulator Bench</Text>
              <Text style={styles.quickNavSub}>Test physical crash waveforms</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickNavCard}
            activeOpacity={0.85}
            onPress={() => router.push('/contacts' as any)}>
            <Text style={{ fontSize: 24 }}>👥</Text>
            <View>
              <Text style={styles.quickNavTitle}>Emergency Contacts</Text>
              <Text style={styles.quickNavSub}>Set ICE & Medical Info</Text>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Emergency Countdown / Dispatched Modal */}
      <SosCountdownModal
        visible={isModalVisible}
        state={state}
        secondsRemaining={secondsRemaining}
        crashEvent={latestCrashEvent}
        onCancel={() => {
          if (engineRef.current) {
            engineRef.current.cancelCountdown();
          }
        }}
        onInstantDispatch={() => {
          if (engineRef.current) {
            engineRef.current.dispatchNow();
          }
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
    maxWidth: 720,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(37, 99, 235, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2563eb',
  },
  appName: {
    fontSize: 20,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  appTagline: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 1,
    fontWeight: '500',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  streamStatusCard: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    gap: 6,
  },
  streamHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  livePulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
  },
  streamTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10b981',
    letterSpacing: 0.5,
  },
  frameCounterText: {
    fontSize: 10,
    color: '#94a3b8',
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
  streamMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  streamMetric: {
    fontSize: 11,
    color: '#cbd5e1',
    fontWeight: '600',
  },
  expoTipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  expoTipText: {
    fontSize: 10,
    color: '#94a3b8',
    flex: 1,
    lineHeight: 14,
  },
  falseAlarmBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: '#10b981',
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  falseAlarmIcon: {
    fontSize: 20,
  },
  falseAlarmTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#34d399',
  },
  falseAlarmDesc: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 1,
  },
  heroCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.5,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 4,
    gap: 14,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
  heroSub: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
    lineHeight: 16,
  },
  safetyBadgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    paddingTop: 10,
  },
  safetyBadgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  safetyBadgeIcon: {
    fontSize: 12,
  },
  safetyBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
  },
  sectionContainer: {
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  sectionHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.5,
  },
  sectionHelp: {
    fontSize: 10,
    color: '#60a5fa',
    fontWeight: '600',
  },
  modeGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  modeCard: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  modeCardSelected: {
    borderColor: '#2563eb',
    backgroundColor: 'rgba(37, 99, 235, 0.2)',
    borderWidth: 2,
  },
  modeIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  modeIconBoxSelected: {
    backgroundColor: '#2563eb',
  },
  modeTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#f8fafc',
    textAlign: 'center',
  },
  modeTitleSelected: {
    color: '#60a5fa',
  },
  modeDesc: {
    fontSize: 9,
    color: '#94a3b8',
    marginTop: 2,
    textAlign: 'center',
  },
  modeDescSelected: {
    color: '#93c5fd',
  },
  manualSosCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dc2626',
    borderRadius: 18,
    padding: 16,
    gap: 12,
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 5,
  },
  manualSosIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  manualSosTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  manualSosSub: {
    fontSize: 11,
    color: '#fecaca',
    marginTop: 2,
    lineHeight: 15,
  },
  manualSosArrow: {
    fontSize: 22,
    fontWeight: '900',
    color: '#ffffff',
  },
  advancedSection: {
    gap: 12,
  },
  advancedToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  advancedToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
  },
  advancedToggleArrow: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '800',
  },
  gaugesContainer: {
    gap: 14,
  },
  explainerCard: {
    backgroundColor: '#0f172a',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    gap: 12,
  },
  explainerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#f8fafc',
  },
  stepsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
  },
  stepCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#334155',
  },
  stepNumber: {
    fontSize: 11,
    fontWeight: '800',
    color: '#38bdf8',
  },
  stepHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: '#f8fafc',
    textAlign: 'center',
  },
  stepBody: {
    fontSize: 8,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 2,
    lineHeight: 11,
  },
  stepArrow: {
    paddingHorizontal: 2,
  },
  quickNavRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  quickNavCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    gap: 10,
  },
  quickNavTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#f8fafc',
  },
  quickNavSub: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
});