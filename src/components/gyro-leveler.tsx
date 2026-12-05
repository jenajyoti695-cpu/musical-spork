import { SensorManager } from '@/services/sensor-manager';
import { SensorVector3 } from '@/types/crash';
import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface GyroLevelerProps {
  currentGyro?: number;
  peakGyro?: number;
  thresholdGyro?: number;
  gyro?: SensorVector3;
  rollDeg?: number;
  pitchDeg?: number;
  angularDisplacementDeg?: number;
  axisDisplacementDeg?: SensorVector3;
}

export function GyroLeveler({
  currentGyro = 0,
  peakGyro = 0,
  thresholdGyro = 300,
  gyro = { x: 0, y: 0, z: 0 },
  rollDeg = 0,
  pitchDeg = 0,
  angularDisplacementDeg = 0,
  axisDisplacementDeg = { x: 0, y: 0, z: 0 },
}: GyroLevelerProps) {
  const [calibratedNotice, setCalibratedNotice] = useState(false);
  
  const isSpinning = currentGyro >= thresholdGyro;
  const isWarning = currentGyro >= thresholdGyro * 0.65;
  const isMoving = currentGyro >= 0.5; // Lowered to show raw sensitivity

  // Fallbacks for raw sensor data
  const gx = gyro?.x ?? 0;
  const gy = gyro?.y ?? 0;
  const gz = gyro?.z ?? 0;
  const dx = axisDisplacementDeg?.x ?? 0;
  const dy = axisDisplacementDeg?.y ?? 0;
  const dz = axisDisplacementDeg?.z ?? 0;
  const rawRoll = rollDeg ?? 0;
  const rawPitch = pitchDeg ?? 0;
  const rawDisp = angularDisplacementDeg ?? 0;

  const badgeBg = isSpinning
    ? 'rgba(239, 68, 68, 0.2)'
    : isWarning
    ? 'rgba(245, 158, 11, 0.2)'
    : isMoving
    ? 'rgba(56, 189, 248, 0.15)'
    : 'rgba(16, 185, 129, 0.15)';

  const badgeText = isSpinning
    ? '#f87171'
    : isWarning
    ? '#fbbf24'
    : isMoving
    ? '#38bdf8'
    : '#34d399';

  const statusLabel = isSpinning
    ? 'TUMBLING / ROLLOVER'
    : isWarning
    ? 'RAPID YAW / TURN'
    : isMoving
    ? 'ACTIVE ROTATION'
    : 'STATIONARY';

  const maxGyroScale = Math.max(500, thresholdGyro * 1.3);
  const fillPct = Math.min(100, Math.max(0, (currentGyro / maxGyroScale) * 100));

  const totalRevolutions = (rawDisp / 360).toFixed(2);

  const handleZeroCalibrate = () => {
    SensorManager.calibrateZeroBias();
    setCalibratedNotice(true);
    setTimeout(() => setCalibratedNotice(false), 3000);
  };

  const handleResetDisplacement = () => {
    SensorManager.resetDisplacement();
  };

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleGroup}>
          <View style={styles.iconPill}>
            <Text style={{ fontSize: 13 }}>{isSpinning ? '🔄' : '🧭'}</Text>
          </View>
          <View>
            <Text style={styles.title}>RAW GYRO KINEMATICS</Text>
            <Text style={styles.subtitle}>Direct Sensor Data & Displacement</Text>
          </View>
        </View>

        <View style={[styles.badge, { backgroundColor: badgeBg }]}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: isSpinning ? '#ef4444' : isWarning ? '#f59e0b' : isMoving ? '#38bdf8' : '#10b981' },
            ]}
          />
          <Text style={[styles.badgeText, { color: badgeText }]}>{statusLabel}</Text>
        </View>
      </View>

      {/* Main Dual Display: Angular Speed & Cumulative Displacement */}
      <View style={styles.dualGaugeRow}>
        <View style={styles.gaugeColumn}>
          <Text style={styles.columnLabel}>RAW ANGULAR SPEED (ω)</Text>
          <View style={styles.mainDisplay}>
            <Text style={[styles.mainValue, { color: isSpinning ? '#ef4444' : '#f8fafc' }]}>
              {currentGyro.toFixed(2)}
            </Text>
            <Text style={styles.unitText}>°/s</Text>
          </View>
          <Text style={styles.subStatText}>
            Peak: <Text style={{ color: '#f8fafc', fontWeight: '800' }}>{peakGyro.toFixed(2)}°/s</Text>
          </Text>
        </View>

        <View style={styles.gaugeColumn}>
          <Text style={styles.columnLabel}>RAW DISPLACEMENT (Δθ)</Text>
          <View style={styles.mainDisplay}>
            <Text style={[styles.mainValue, { color: '#38bdf8' }]}>
              {rawDisp.toFixed(2)}
            </Text>
            <Text style={styles.unitText}>°</Text>
          </View>
          <Text style={styles.subStatText}>
            Revolutions: <Text style={{ color: '#38bdf8', fontWeight: '800' }}>{totalRevolutions} rev</Text>
          </Text>
        </View>
      </View>

      {/* Dynamic Angular Speed Progress Bar */}
      <View style={styles.meterContainer}>
        <View style={styles.meterTrack}>
          <View
            style={[
              styles.meterFill,
              {
                width: `${fillPct}%`,
                backgroundColor: isSpinning ? '#ef4444' : isWarning ? '#f59e0b' : '#38bdf8',
              },
            ]}
          />
          <View
            style={[
              styles.thresholdMarker,
              { left: `${(thresholdGyro / maxGyroScale) * 100}%` },
            ]}>
            <View style={styles.thresholdFlag}>
              <Text style={styles.thresholdFlagText}>{thresholdGyro.toFixed(0)}°/s</Text>
            </View>
          </View>
        </View>
        <View style={styles.meterLabels}>
          <Text style={styles.scaleText}>0°/s</Text>
          <Text style={styles.scaleText}>Trigger: {thresholdGyro.toFixed(0)}°/s</Text>
          <Text style={styles.scaleText}>{maxGyroScale.toFixed(0)}°/s</Text>
        </View>
      </View>

      {/* Euler Horizon Tilt Cards */}
      <View style={styles.attitudeGrid}>
        <View style={[styles.attitudeCard, Math.abs(rawRoll) > 45 && styles.attitudeDanger]}>
          <View style={styles.attitudeHeader}>
            <Text style={styles.attitudeTag}>ROLL (BANKING)</Text>
            <Text style={[styles.tiltBadge, { color: Math.abs(rawRoll) > 45 ? '#ef4444' : '#38bdf8' }]}>
              {Math.abs(rawRoll) > 45 ? '⚠️ INVERTED' : 'NORMAL'}
            </Text>
          </View>
          <Text style={[styles.attitudeAngle, { color: Math.abs(rawRoll) > 45 ? '#ef4444' : '#f8fafc' }]}>
            {rawRoll >= 0 ? `+${rawRoll.toFixed(2)}°` : `${rawRoll.toFixed(2)}°`}
          </Text>
        </View>

        <View style={[styles.attitudeCard, Math.abs(rawPitch) > 45 && styles.attitudeDanger]}>
          <View style={styles.attitudeHeader}>
            <Text style={styles.attitudeTag}>PITCH (TILT)</Text>
            <Text style={[styles.tiltBadge, { color: Math.abs(rawPitch) > 45 ? '#ef4444' : '#38bdf8' }]}>
              {Math.abs(rawPitch) > 45 ? '⚠️ STEEP' : 'LEVEL'}
            </Text>
          </View>
          <Text style={[styles.attitudeAngle, { color: Math.abs(rawPitch) > 45 ? '#ef4444' : '#f8fafc' }]}>
            {rawPitch >= 0 ? `+${rawPitch.toFixed(2)}°` : `${rawPitch.toFixed(2)}°`}
          </Text>
        </View>
      </View>

      {/* 3-Axis Velocity & Net Displacement Breakdown */}
      <View style={styles.axisGrid}>
        <View style={styles.axisCard}>
          <Text style={styles.axisTag}>X (PITCH)</Text>
          <Text style={styles.axisVal}>{gx.toFixed(2)}°/s</Text>
          <Text style={styles.axisDispVal}>Δ {dx.toFixed(1)}°</Text>
        </View>
        <View style={styles.axisCard}>
          <Text style={styles.axisTag}>Y (ROLL)</Text>
          <Text style={styles.axisVal}>{gy.toFixed(2)}°/s</Text>
          <Text style={styles.axisDispVal}>Δ {dy.toFixed(1)}°</Text>
        </View>
        <View style={styles.axisCard}>
          <Text style={styles.axisTag}>Z (YAW)</Text>
          <Text style={styles.axisVal}>{gz.toFixed(2)}°/s</Text>
          <Text style={styles.axisDispVal}>Δ {dz.toFixed(1)}°</Text>
        </View>
      </View>

      {/* FIXED: Added Calibration Button alongside Reset Button */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.resetBtn]}
          activeOpacity={0.8}
          onPress={handleResetDisplacement}>
          <Text style={styles.resetBtnText}>🔄 Reset Displacement</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, styles.calibrateBtn]}
          activeOpacity={0.8}
          onPress={handleZeroCalibrate}>
          <Text style={styles.calibrateBtnText}>
            {calibratedNotice ? '✅ Sensor Zeroed' : '⚖️ Calibrate Zero'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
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
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconPill: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  title: {
    fontSize: 12,
    fontWeight: '800',
    color: '#cbd5e1',
    letterSpacing: 0.6,
  },
  subtitle: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  dualGaugeRow: {
    flexDirection: 'row',
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    justifyContent: 'space-between',
  },
  gaugeColumn: {
    flex: 1,
  },
  columnLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  mainDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  mainValue: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  unitText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#64748b',
  },
  subStatText: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '600',
    marginTop: 2,
  },
  meterContainer: {},
  meterTrack: {
    height: 10,
    backgroundColor: '#1e293b',
    borderRadius: 6,
    overflow: 'visible',
    position: 'relative',
  },
  meterFill: {
    height: '100%',
    borderRadius: 6,
  },
  thresholdMarker: {
    position: 'absolute',
    top: -4,
    bottom: -4,
    width: 3,
    backgroundColor: '#ef4444',
    borderRadius: 2,
    zIndex: 5,
  },
  thresholdFlag: {
    position: 'absolute',
    top: -16,
    left: -16,
    backgroundColor: '#ef4444',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  thresholdFlagText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#ffffff',
  },
  meterLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  scaleText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748b',
  },
  attitudeGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  attitudeCard: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 14,
    padding: 12,
  },
  attitudeDanger: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: '#ef4444',
  },
  attitudeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  attitudeTag: {
    fontSize: 9,
    fontWeight: '800',
    color: '#38bdf8',
    letterSpacing: 0.4,
  },
  tiltBadge: {
    fontSize: 8,
    fontWeight: '800',
  },
  attitudeAngle: {
    fontSize: 20,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  axisGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  axisCard: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    padding: 8,
    alignItems: 'center',
  },
  axisTag: {
    fontSize: 8,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.2,
  },
  axisVal: {
    fontSize: 13,
    fontWeight: '900',
    color: '#f8fafc',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  axisDispVal: {
    fontSize: 9,
    fontWeight: '700',
    color: '#38bdf8',
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  resetBtn: {
    backgroundColor: '#111827',
    borderColor: '#334155',
  },
  resetBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94a3b8',
  },
  calibrateBtn: {
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderColor: '#38bdf8',
  },
  calibrateBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#38bdf8',
  },
});