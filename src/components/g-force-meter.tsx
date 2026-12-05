import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { SensorVector3 } from '@/types/crash';

interface GForceMeterProps {
  currentG: number;
  peakG: number;
  thresholdG: number;
  accel: SensorVector3;
}

export function GForceMeter({
  currentG = 1.0,
  peakG = 1.0,
  thresholdG = 4.0,
  accel = { x: 0, y: 0, z: 1.0 },
}: GForceMeterProps) {
  const ax = accel?.x ?? 0;
  const ay = accel?.y ?? 0;
  const az = accel?.z ?? 1.0;
  const maxScale = Math.max(6.0, thresholdG * 1.3);
  const fillPct = Math.min(100, Math.max(0, (currentG / maxScale) * 100));
  const isDanger = currentG >= thresholdG;
  const isWarning = currentG >= thresholdG * 0.7;

  const barColor = isDanger ? '#ef4444' : isWarning ? '#f59e0b' : '#10b981';
  const badgeBg = isDanger ? 'rgba(239, 68, 68, 0.2)' : isWarning ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.15)';
  const badgeText = isDanger ? '#f87171' : isWarning ? '#fbbf24' : '#34d399';

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleGroup}>
          <View style={styles.iconPill}>
            <Text style={{ fontSize: 13 }}>{isDanger ? '💥' : '⚡'}</Text>
          </View>
          <View>
            <Text style={styles.title}>ACCELEROMETER G-FORCE</Text>
            <Text style={styles.subtitle}>Trigger Limit: {thresholdG.toFixed(1)}g</Text>
          </View>
        </View>
        <View style={[styles.badge, { backgroundColor: badgeBg }]}>
          <View style={[styles.statusDot, { backgroundColor: barColor }]} />
          <Text style={[styles.badgeText, { color: badgeText }]}>
            {isDanger ? 'IMPACT DETECTED' : isWarning ? 'ELEVATED' : 'NORMAL (1.0G)'}
          </Text>
        </View>
      </View>

      {/* Main Digital Readout */}
      <View style={styles.gaugeRow}>
        <View style={styles.mainDisplay}>
          <Text style={[styles.mainValue, { color: isDanger ? '#ef4444' : '#f8fafc' }]}>
            {currentG.toFixed(2)}
          </Text>
          <Text style={styles.unitText}>g</Text>
        </View>

        <View style={styles.statPill}>
          <Text style={styles.statLabel}>PEAK RECORDED</Text>
          <Text style={[styles.statValue, { color: peakG >= thresholdG ? '#ef4444' : '#e2e8f0' }]}>
            {peakG.toFixed(2)} <Text style={{ fontSize: 11, fontWeight: '600', color: '#94a3b8' }}>g</Text>
          </Text>
        </View>
      </View>

      {/* Dynamic Gauge Meter */}
      <View style={styles.meterContainer}>
        <View style={styles.meterTrack}>
          <View style={[styles.meterFill, { width: `${fillPct}%`, backgroundColor: barColor }]} />
          <View
            style={[
              styles.thresholdMarker,
              { left: `${(thresholdG / maxScale) * 100}%` },
            ]}>
            <View style={styles.thresholdFlag}>
              <Text style={styles.thresholdFlagText}>{thresholdG.toFixed(1)}g</Text>
            </View>
          </View>
        </View>
        <View style={styles.meterLabels}>
          <Text style={styles.scaleText}>0g (Freefall)</Text>
          <Text style={styles.scaleText}>1.0g (Rest)</Text>
          <Text style={styles.scaleText}>{maxScale.toFixed(0)}g (Severe)</Text>
        </View>
      </View>

      {/* 3-Axis Kinematic Vector Grid */}
      <View style={styles.axisGrid}>
        <View style={styles.axisCard}>
          <Text style={styles.axisTag}>X • LATERAL</Text>
          <Text style={styles.axisVal}>{ax >= 0 ? `+${ax.toFixed(2)}` : ax.toFixed(2)}g</Text>
          <View style={styles.axisMiniBarTrack}>
            <View
              style={[
                styles.axisMiniBar,
                {
                  width: `${Math.min(100, Math.abs(ax) * 35)}%`,
                  backgroundColor: Math.abs(ax) > 2 ? '#ef4444' : '#38bdf8',
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.axisCard}>
          <Text style={styles.axisTag}>Y • LONGITUDINAL</Text>
          <Text style={styles.axisVal}>{ay >= 0 ? `+${ay.toFixed(2)}` : ay.toFixed(2)}g</Text>
          <View style={styles.axisMiniBarTrack}>
            <View
              style={[
                styles.axisMiniBar,
                {
                  width: `${Math.min(100, Math.abs(ay) * 35)}%`,
                  backgroundColor: Math.abs(ay) > 2 ? '#ef4444' : '#38bdf8',
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.axisCard}>
          <Text style={styles.axisTag}>Z • VERTICAL</Text>
          <Text style={styles.axisVal}>{az >= 0 ? `+${az.toFixed(2)}` : az.toFixed(2)}g</Text>
          <View style={styles.axisMiniBarTrack}>
            <View
              style={[
                styles.axisMiniBar,
                {
                  width: `${Math.min(100, Math.abs(az - 1.0) * 35)}%`,
                  backgroundColor: Math.abs(az - 1.0) > 2 ? '#ef4444' : '#38bdf8',
                },
              ]}
            />
          </View>
        </View>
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
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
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
  gaugeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 14,
  },
  mainDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  mainValue: {
    fontSize: 42,
    fontWeight: '900',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  unitText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#64748b',
  },
  statPill: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'flex-end',
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  meterContainer: {
    marginBottom: 16,
  },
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
    left: -12,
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
    padding: 10,
    alignItems: 'center',
  },
  axisTag: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94a3b8',
    letterSpacing: 0.3,
  },
  axisVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#f8fafc',
    marginTop: 3,
    marginBottom: 6,
    fontVariant: ['tabular-nums'],
  },
  axisMiniBarTrack: {
    width: '100%',
    height: 3,
    backgroundColor: '#334155',
    borderRadius: 2,
    overflow: 'hidden',
  },
  axisMiniBar: {
    height: '100%',
    borderRadius: 2,
  },
});
