import React from 'react';
import { View, StyleSheet, Text, Modal, TouchableOpacity, Linking } from 'react-native';
import { CrashEventData, DetectionState } from '@/types/crash';

interface SosCountdownModalProps {
  visible: boolean;
  state: DetectionState;
  secondsRemaining: number;
  crashEvent: CrashEventData | null;
  onCancel: () => void;
  onInstantDispatch: () => void;
}

export function SosCountdownModal({
  visible,
  state,
  secondsRemaining,
  crashEvent,
  onCancel,
  onInstantDispatch,
}: SosCountdownModalProps) {
  if (!visible) return null;

  const isDispatched = state === 'SOS_DISPATCHED';

  const handleEmergencyCall = () => {
    Linking.openURL('tel:112').catch(() => {});
  };

  const getCrashIcon = (type?: string) => {
    switch (type) {
      case 'ROLLOVER':
        return '🔄';
      case 'SIDE_IMPACT':
        return '⚡';
      case 'REAR_END':
        return '🚗';
      case 'FALL_IMPACT':
      case 'FALL_SLIDE':
        return '🏍️';
      case 'HEAD_ON':
      default:
        return '💥';
    }
  };

  const ml = crashEvent?.mlPrediction;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          {/* Header Emergency Beacon */}
          <View style={styles.beaconContainer}>
            <View style={[styles.beaconOuter, isDispatched && styles.beaconDispatched]}>
              <Text style={styles.beaconIcon}>{isDispatched ? '🚑' : '🚨'}</Text>
            </View>
          </View>

          <Text style={styles.title}>
            {isDispatched ? 'EMERGENCY SOS DISPATCHED!' : 'POTENTIAL CRASH DETECTED!'}
          </Text>

          <Text style={styles.subtitle}>
            {isDispatched
              ? 'GPS coordinates, live Google Maps link, and Medical ID profile have been broadcast to your emergency contacts.'
              : 'Severe kinematic deceleration and rotational tumbling registered. If you are safe, cancel immediately.'}
          </Text>

          {/* Classified Crash Type Banner */}
          {crashEvent?.crashTypeLabel && (
            <View style={styles.crashTypeBanner}>
              <Text style={styles.crashTypeIcon}>{getCrashIcon(crashEvent.crashType)}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.crashTypeHeading}>CLASSIFIED CRASH PATTERN</Text>
                <Text style={styles.crashTypeTitle}>{crashEvent.crashTypeLabel}</Text>
              </View>
            </View>
          )}

          {/* AI / ML Accident Confidence Badge */}
          {ml && (
            <View style={styles.mlBadgeCard}>
              <View style={styles.mlHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontSize: 13 }}>🤖</Text>
                  <Text style={styles.mlModelTitle}>
                    {ml.modelType === 'HYBRID_VERIFIED' ? 'CLOUD AI VERIFIED' : 'EDGE NEURAL CLASSIFIER'}
                  </Text>
                </View>
                <View style={[styles.severityPill, { backgroundColor: ml.severityTier === 'CRITICAL' ? 'rgba(239, 68, 68, 0.25)' : 'rgba(245, 158, 11, 0.25)' }]}>
                  <Text style={[styles.severityText, { color: ml.severityTier === 'CRITICAL' ? '#f87171' : '#fbbf24' }]}>
                    {ml.severityTier}
                  </Text>
                </View>
              </View>
              <Text style={styles.mlDiagnosticsText}>{ml.aiDiagnostics}</Text>
              {ml.recommendedResponse && (
                <Text style={styles.mlRecText}>🏥 {ml.recommendedResponse}</Text>
              )}
            </View>
          )}

          {/* Countdown Clock */}
          {!isDispatched && (
            <View style={styles.countdownBox}>
              <Text style={styles.countdownNumber}>{secondsRemaining}</Text>
              <Text style={styles.countdownUnit}>SECONDS UNTIL AUTOMATIC SOS DISPATCH</Text>
            </View>
          )}

          {/* Incident Telemetry Diagnostics Card */}
          {crashEvent && (
            <View style={styles.diagnosticsCard}>
              <Text style={styles.diagTitle}>INCIDENT TELEMETRY SNAPSHOT</Text>
              <View style={styles.diagRow}>
                <Text style={styles.diagLabel}>Peak Impact Force:</Text>
                <Text style={styles.diagValue}>{(crashEvent.peakG ?? 1.0).toFixed(1)}g</Text>
              </View>
              <View style={styles.diagRow}>
                <Text style={styles.diagLabel}>Peak Rotational Rate:</Text>
                <Text style={styles.diagValue}>{(crashEvent.peakGyroDegPerSec ?? 0).toFixed(0)}°/s</Text>
              </View>
              <View style={styles.diagRow}>
                <Text style={styles.diagLabel}>Sustained Tilt Delta:</Text>
                <Text style={styles.diagValue}>{(crashEvent.tiltAngleDeg ?? 0).toFixed(0)}°</Text>
              </View>
              <View style={styles.diagRow}>
                <Text style={styles.diagLabel}>ML Confidence Score:</Text>
                <Text style={[styles.diagValue, { color: '#ef4444' }]}>
                  {Math.round((crashEvent.confidenceScore ?? 1.0) * 100)}% Match
                </Text>
              </View>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            {!isDispatched ? (
              <>
                <TouchableOpacity
                  style={styles.cancelButton}
                  activeOpacity={0.85}
                  onPress={onCancel}>
                  <Text style={styles.cancelButtonText}>I AM SAFE (CANCEL ALARM)</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.dispatchNowButton}
                  activeOpacity={0.85}
                  onPress={onInstantDispatch}>
                  <Text style={styles.dispatchNowText}>🚨 DISPATCH SOS NOW</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <TouchableOpacity
                  style={styles.call112Button}
                  activeOpacity={0.85}
                  onPress={handleEmergencyCall}>
                  <Text style={styles.call112ButtonText}>📞 CALL EMERGENCY SERVICES (112)</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.dismissButton}
                  activeOpacity={0.85}
                  onPress={onCancel}>
                  <Text style={styles.dismissButtonText}>DISMISS ALERT</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 13, 22, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#0f172a',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 440,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ef4444',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
    gap: 12,
  },
  beaconContainer: {
    marginBottom: 4,
  },
  beaconOuter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ef4444',
  },
  beaconDispatched: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderColor: '#10b981',
  },
  beaconIcon: {
    fontSize: 32,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 16,
  },
  crashTypeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 12,
    width: '100%',
    gap: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  crashTypeIcon: {
    fontSize: 26,
  },
  crashTypeHeading: {
    fontSize: 9,
    fontWeight: '800',
    color: '#38bdf8',
    letterSpacing: 0.4,
  },
  crashTypeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#f8fafc',
    marginTop: 1,
  },
  mlBadgeCard: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 12,
    width: '100%',
    borderWidth: 1,
    borderColor: '#2563eb',
    gap: 6,
  },
  mlHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mlModelTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: '#60a5fa',
    letterSpacing: 0.5,
  },
  severityPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  severityText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  mlDiagnosticsText: {
    fontSize: 11,
    color: '#cbd5e1',
    lineHeight: 15,
    fontWeight: '500',
  },
  mlRecText: {
    fontSize: 10,
    color: '#38bdf8',
    fontWeight: '700',
    marginTop: 2,
  },
  countdownBox: {
    backgroundColor: '#dc2626',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
    width: '100%',
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  countdownNumber: {
    fontSize: 52,
    fontWeight: '900',
    color: '#ffffff',
    lineHeight: 56,
  },
  countdownUnit: {
    fontSize: 9,
    fontWeight: '800',
    color: '#fecaca',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  diagnosticsCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 12,
    width: '100%',
    gap: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  diagTitle: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  diagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  diagLabel: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  diagValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#f8fafc',
  },
  buttonContainer: {
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  cancelButton: {
    backgroundColor: '#10b981',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  cancelButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  dispatchNowButton: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#ef4444',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dispatchNowText: {
    color: '#f87171',
    fontSize: 12,
    fontWeight: '800',
  },
  call112Button: {
    backgroundColor: '#ef4444',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  call112ButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  dismissButton: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dismissButtonText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '800',
  },
});
