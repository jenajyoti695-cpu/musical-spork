import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { TelemetrySample } from '@/types/crash';

interface LiveTelemetryChartProps {
  samples: TelemetrySample[];
  thresholdG: number;
}

export function LiveTelemetryChart({ samples, thresholdG }: LiveTelemetryChartProps) {
  const displaySamples = samples.slice(-45);
  const maxG = Math.max(5.5, thresholdG * 1.25);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleGroup}>
          <View style={styles.iconPill}>
            <Text style={{ fontSize: 12 }}>📈</Text>
          </View>
          <View>
            <Text style={styles.title}>LIVE ACCELERATION WAVEFORM</Text>
            <Text style={styles.subtitle}>50Hz Real-Time Anomaly Stream</Text>
          </View>
        </View>

        <View style={styles.legendPill}>
          <View style={styles.legendDot} />
          <Text style={styles.legendText}>Threshold: {thresholdG.toFixed(1)}g</Text>
        </View>
      </View>

      <View style={styles.chartCanvas}>
        {/* Grid Background Lines */}
        <View style={[styles.gridLine, { bottom: '25%' }]} />
        <View style={[styles.gridLine, { bottom: '50%' }]} />
        <View style={[styles.gridLine, { bottom: '75%' }]} />

        {/* Impact threshold line */}
        <View
          style={[
            styles.thresholdLine,
            { bottom: `${(thresholdG / maxG) * 100}%` },
          ]}>
          <View style={styles.thresholdTag}>
            <Text style={styles.thresholdTagText}>IMPACT {thresholdG.toFixed(1)}g</Text>
          </View>
        </View>

        {/* Dynamic bar series */}
        <View style={styles.barsRow}>
          {displaySamples.map((sample, idx) => {
            const heightPct = Math.min(100, Math.max(6, (sample.accelMagnitude / maxG) * 100));
            const isSpike = sample.accelMagnitude >= thresholdG;
            const isWarning = sample.accelMagnitude >= thresholdG * 0.7;
            const barColor = isSpike ? '#ef4444' : isWarning ? '#f59e0b' : '#38bdf8';

            return (
              <View key={idx} style={styles.barColumn}>
                <View
                  style={[
                    styles.barFill,
                    {
                      height: `${heightPct}%`,
                      backgroundColor: barColor,
                      shadowColor: isSpike ? '#ef4444' : '#38bdf8',
                      shadowOpacity: isSpike ? 0.8 : 0.2,
                      shadowRadius: isSpike ? 6 : 2,
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>← Past (2.5s History)</Text>
        <View style={styles.livePulseGroup}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>STREAMING</Text>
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
    marginBottom: 12,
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
    color: '#f8fafc',
    letterSpacing: 0.6,
  },
  subtitle: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
    marginTop: 1,
  },
  legendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ef4444',
    gap: 4,
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#ef4444',
  },
  legendText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#f87171',
  },
  chartCanvas: {
    height: 115,
    backgroundColor: '#090d16',
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'flex-end',
    paddingHorizontal: 8,
    paddingBottom: 4,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  thresholdLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: '#ef4444',
    zIndex: 5,
  },
  thresholdTag: {
    position: 'absolute',
    right: 6,
    top: -9,
    backgroundColor: '#ef4444',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  thresholdTagText: {
    fontSize: 7,
    fontWeight: '900',
    color: '#ffffff',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: '100%',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  barColumn: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 1,
  },
  barFill: {
    width: '100%',
    borderRadius: 2,
    minHeight: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  footerText: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '600',
  },
  livePulseGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  liveText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#10b981',
    letterSpacing: 0.5,
  },
});
