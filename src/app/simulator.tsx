import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  SIMULATION_SCENARIOS,
  SimulationScenarioId,
} from '@/services/crash-simulator';
import { CrashDetectionEngine } from '@/services/crash-detection-engine';
import { PROFILE_CONFIGS } from '@/constants/crash-profiles';
import { DetectionState, TelemetrySample } from '@/types/crash';
import { GForceMeter } from '@/components/g-force-meter';
import { GyroLeveler } from '@/components/gyro-leveler';
import { LiveTelemetryChart } from '@/components/live-telemetry-chart';
import { SosCountdownModal } from '@/components/sos-countdown-modal';

export default function SimulatorScreen() {
  const [selectedScenarioId, setSelectedScenarioId] = useState<SimulationScenarioId>(
    'head_on_collision'
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [simState, setSimState] = useState<DetectionState>('IDLE');
  const [verdictText, setVerdictText] = useState<string | null>(null);
  const [verdictStatus, setVerdictStatus] = useState<'SUCCESS' | 'WARNING' | 'REJECTED' | null>(null);

  // Live simulation telemetry state
  const [currentSample, setCurrentSample] = useState<TelemetrySample>({
    timestamp: 0,
    accel: { x: 0, y: 0, z: 1.0 },
    accelMagnitude: 1.0,
    gyro: { x: 0, y: 0, z: 0 },
    gyroMagnitude: 0,
    jerk: 0,
    rollDeg: 0,
    pitchDeg: 0,
  });
  const [peakG, setPeakG] = useState(1.0);
  const [peakGyro, setPeakGyro] = useState(0);
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetrySample[]>([]);
  const [secondsRemaining, setSecondsRemaining] = useState(20);
  const [activeCrashEvent, setActiveCrashEvent] = useState<any>(null);

  const engineRef = useRef<CrashDetectionEngine | null>(null);
  const playbackIntervalRef = useRef<any>(null);

  const selectedScenario =
    SIMULATION_SCENARIOS.find((s) => s.id === selectedScenarioId) || SIMULATION_SCENARIOS[0];

  const profileConfig = PROFILE_CONFIGS[selectedScenario.recommendedProfile];

  useEffect(() => {
    return () => {
      if (playbackIntervalRef.current) {
        clearInterval(playbackIntervalRef.current);
      }
      if (engineRef.current) {
        engineRef.current.stop();
      }
    };
  }, []);

  const handleRunSimulation = () => {
    if (playbackIntervalRef.current) {
      clearInterval(playbackIntervalRef.current);
    }
    if (engineRef.current) {
      engineRef.current.stop();
    }

    setIsPlaying(true);
    setProgressPct(0);
    setVerdictText(null);
    setVerdictStatus(null);
    setPeakG(1.0);
    setPeakGyro(0);
    setTelemetryHistory([]);
    setActiveCrashEvent(null);

    const samples = selectedScenario.generateSamples(50);
    const engine = new CrashDetectionEngine(
      selectedScenario.recommendedProfile,
      profileConfig
    );
    engineRef.current = engine;

    engine.setCallbacks({
      onStateChange: (state) => {
        setSimState(state);
      },
      onCountdownTick: (secs) => {
        setSecondsRemaining(secs);
      },
      onCountdownStarted: (event) => {
        setActiveCrashEvent(event);
      },
      onSosTriggered: (event) => {
        setActiveCrashEvent(event);
        setVerdictStatus('SUCCESS');
        setVerdictText(
          `✅ CRASH CONFIRMED: ${event.crashTypeLabel || 'Impact Shock'}\nPeak ${event.peakG.toFixed(1)}g force, ${event.peakGyroDegPerSec.toFixed(0)}°/s rotation (${Math.round(event.confidenceScore * 100)}% Confidence).`
        );
      },
      onFalseAlarmRejected: (reason) => {
        setVerdictStatus('REJECTED');
        setVerdictText(`🛡️ FALSE POSITIVE SUPPRESSED: ${reason}`);
      },
    });

    engine.startSimulation();

    let index = 0;
    const stepMs = 20; // 50Hz playback

    playbackIntervalRef.current = setInterval(() => {
      if (index >= samples.length) {
        clearInterval(playbackIntervalRef.current);
        playbackIntervalRef.current = null;
        setIsPlaying(false);
        setProgressPct(100);
        return;
      }

      const sample = samples[index];
      setCurrentSample(sample);
      setPeakG((prev) => Math.max(prev, sample.accelMagnitude));
      setPeakGyro((prev) => Math.max(prev, sample.gyroMagnitude));

      setTelemetryHistory((prev) => {
        const next = [...prev, sample];
        return next.length > 50 ? next.slice(-50) : next;
      });

      engine.processSample(sample);

      setProgressPct(Math.round(((index + 1) / samples.length) * 100));
      index++;
    }, stepMs);
  };

  const handleStopSimulation = () => {
    if (playbackIntervalRef.current) {
      clearInterval(playbackIntervalRef.current);
      playbackIntervalRef.current = null;
    }
    if (engineRef.current) {
      engineRef.current.cancelCountdown();
      engineRef.current.stop();
    }
    setIsPlaying(false);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text style={styles.headerIcon}>⚡</Text>
            <Text style={styles.title}>SIMULATION TEST BENCH</Text>
          </View>
          <Text style={styles.subtitle}>
            Test multi-stage kinematics algorithms against physical crash & false-positive waveforms.
          </Text>
        </View>

        {/* Selected Scenario & Playback Controls */}
        <View style={styles.playbackCard}>
          <View style={styles.selectedDetailHeader}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                <Text style={styles.currentScenarioTitle}>{selectedScenario.name}</Text>
              </View>
              <Text style={styles.currentScenarioSub}>
                Tuned Profile: {profileConfig.name.split('/')[0].trim()} • Target: {selectedScenario.expectedOutcome === 'TRIGGER_SOS' ? '🚨 Crash SOS' : '🛡️ Safe Filter'}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.playButton, isPlaying && styles.stopButton]}
              activeOpacity={0.85}
              onPress={isPlaying ? handleStopSimulation : handleRunSimulation}>
              <Text style={styles.playButtonText}>
                {isPlaying ? '⏹ STOP' : '▶ RUN WAVEFORM'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressContainer}>
            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, { width: `${progressPct}%` }]} />
            </View>
            <View style={styles.progressLabels}>
              <Text style={styles.progressText}>Playback: {progressPct}%</Text>
              <View style={styles.statePill}>
                <Text style={styles.stateTag}>STATE: {simState}</Text>
              </View>
            </View>
          </View>

          {/* Algorithmic Verdict Box */}
          {verdictText && (
            <View
              style={[
                styles.verdictBox,
                verdictStatus === 'SUCCESS' && styles.verdictSuccess,
                verdictStatus === 'REJECTED' && styles.verdictRejected,
              ]}>
              <Text style={styles.verdictContent}>{verdictText}</Text>
            </View>
          )}
        </View>

        {/* Scenario Selection Grid */}
        <View style={styles.scenariosContainer}>
          <Text style={styles.sectionHeader}>VERIFIED TEST SCENARIO LIBRARY</Text>
          <View style={styles.scenarioGrid}>
            {SIMULATION_SCENARIOS.map((sc) => {
              const isSelected = sc.id === selectedScenarioId;
              const isCrash = sc.category === 'CRASH';

              return (
                <TouchableOpacity
                  key={sc.id}
                  style={[
                    styles.scenarioCard,
                    isSelected && styles.scenarioCardSelected,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => {
                    handleStopSimulation();
                    setSelectedScenarioId(sc.id);
                  }}>
                  <View style={styles.scenarioHeader}>
                    <Text style={[styles.scenarioName, isSelected && { color: '#60a5fa' }]}>
                      {sc.name}
                    </Text>
                    <View
                      style={[
                        styles.catBadge,
                        { backgroundColor: isCrash ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.15)' },
                      ]}>
                      <Text
                        style={[
                          styles.catBadgeText,
                          { color: isCrash ? '#f87171' : '#34d399' },
                        ]}>
                        {isCrash ? 'CRASH TARGET' : 'FALSE ALARM'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.scenarioDesc} numberOfLines={2}>
                    {sc.description}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Real-Time Live Telemetry Gauges */}
        <View style={styles.gaugesContainer}>
          <GForceMeter
            currentG={currentSample.accelMagnitude}
            peakG={peakG}
            thresholdG={profileConfig.impactThresholdG}
            accel={currentSample.accel}
          />

          <GyroLeveler
            currentGyro={currentSample.gyroMagnitude}
            peakGyro={peakGyro}
            thresholdGyro={profileConfig.gyroThresholdDegPerSec}
            gyro={currentSample.gyro}
            rollDeg={currentSample.rollDeg}
            pitchDeg={currentSample.pitchDeg}
            angularDisplacementDeg={currentSample.angularDisplacementDeg}
            axisDisplacementDeg={currentSample.axisDisplacementDeg}
          />

          <LiveTelemetryChart
            samples={telemetryHistory}
            thresholdG={profileConfig.impactThresholdG}
          />
        </View>
      </ScrollView>

      {/* Emergency Countdown Modal */}
      <SosCountdownModal
        visible={simState === 'COUNTDOWN_ACTIVE' || simState === 'SOS_DISPATCHED'}
        state={simState}
        secondsRemaining={secondsRemaining}
        crashEvent={
          activeCrashEvent || {
            timestamp: Date.now(),
            profile: selectedScenario.recommendedProfile,
            crashType: selectedScenario.id === 'rollover_crash' ? 'ROLLOVER' : selectedScenario.id === 'side_impact_tbone' ? 'SIDE_IMPACT' : 'HEAD_ON',
            crashTypeLabel: selectedScenario.id === 'rollover_crash' ? 'Vehicle Rollover / Tumbling Crash' : selectedScenario.id === 'side_impact_tbone' ? 'Side Impact (T-Bone Collision)' : 'Severe Head-On Frontal Collision',
            peakG,
            peakGyroDegPerSec: peakGyro,
            peakJerk: 45,
            tiltAngleDeg: 65,
            confidenceScore: 0.94,
            reasons: ['Simulated structural impact', 'Rotational tumbling confirmed'],
            telemetryHistory,
          }
        }
        onCancel={() => {
          if (engineRef.current) {
            engineRef.current.cancelCountdown();
          }
        }}
        onInstantDispatch={() => {
          setSimState('SOS_DISPATCHED');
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
    gap: 16,
    maxWidth: 720,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    marginBottom: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIcon: {
    fontSize: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#f8fafc',
    letterSpacing: 0.8,
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
    lineHeight: 18,
    fontWeight: '500',
  },
  playbackCard: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1e293b',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 4,
    gap: 14,
  },
  selectedDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  currentScenarioTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#f8fafc',
  },
  currentScenarioSub: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
    fontWeight: '500',
  },
  playButton: {
    backgroundColor: '#10b981',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 3,
  },
  stopButton: {
    backgroundColor: '#ef4444',
    shadowColor: '#ef4444',
  },
  playButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  progressContainer: {
    gap: 6,
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: '#1e293b',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#38bdf8',
    borderRadius: 4,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressText: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '600',
  },
  statePill: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  stateTag: {
    fontSize: 9,
    fontWeight: '800',
    color: '#f8fafc',
  },
  verdictBox: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: '#1e293b',
    borderColor: '#334155',
  },
  verdictSuccess: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderColor: '#ef4444',
  },
  verdictRejected: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: '#10b981',
  },
  verdictContent: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
    color: '#f8fafc',
  },
  scenariosContainer: {
    gap: 10,
  },
  sectionHeader: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.6,
  },
  scenarioGrid: {
    gap: 10,
  },
  scenarioCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 2,
  },
  scenarioCardSelected: {
    borderColor: '#3b82f6',
    backgroundColor: 'rgba(37, 99, 235, 0.2)',
    borderWidth: 2,
  },
  scenarioHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  scenarioName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#f8fafc',
  },
  scenarioDesc: {
    fontSize: 11,
    color: '#94a3b8',
    lineHeight: 16,
    fontWeight: '500',
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  catBadgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  gaugesContainer: {
    gap: 16,
  },
});
