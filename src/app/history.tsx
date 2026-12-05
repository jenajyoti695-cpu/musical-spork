import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StorageService } from '@/services/storage-service';
import { IncidentRecord } from '@/types/crash';
import { LiveTelemetryChart } from '@/components/live-telemetry-chart';
import { PROFILE_CONFIGS } from '@/constants/crash-profiles';

export default function HistoryScreen() {
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [selectedIncident, setSelectedIncident] = useState<IncidentRecord | null>(null);

  useEffect(() => {
    loadIncidents();
  }, []);

  const loadIncidents = async () => {
    const list = await StorageService.getIncidentHistory();
    setIncidents(list);
  };

  const handleClear = async () => {
    await StorageService.clearIncidentHistory();
    setIncidents([]);
    setSelectedIncident(null);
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
        return '🏃';
      case 'HEAD_ON':
      default:
        return '💥';
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.titleRow}>
              <Text style={styles.headerIcon}>📂</Text>
              <Text style={styles.title}>INCIDENT BLACKBOX</Text>
            </View>
            <Text style={styles.subtitle}>
              Forensic records capturing 50Hz sensor kinematics and classified crash patterns during collision triggers.
            </Text>
          </View>

          {incidents.length > 0 && (
            <TouchableOpacity style={styles.clearBtn} activeOpacity={0.8} onPress={handleClear}>
              <Text style={styles.clearBtnText}>Clear Logs</Text>
            </TouchableOpacity>
          )}
        </View>

        {incidents.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Text style={styles.emptyIcon}>🛡️</Text>
            </View>
            <Text style={styles.emptyTitle}>No Collision Records Yet</Text>
            <Text style={styles.emptyDesc}>
              No accident triggers or emergency dispatches have been registered. You can run and record real-time tests on the Simulator bench.
            </Text>
          </View>
        ) : (
          <View style={styles.incidentsList}>
            {incidents.map((item) => {
              const isSelected = selectedIncident?.id === item.id;
              const dateStr = new Date(item.timestamp).toLocaleString();
              const isSent = item.status === 'SOS_SENT';
              const cfg = PROFILE_CONFIGS[item.profile] || PROFILE_CONFIGS.car;

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.incidentCard, isSelected && styles.incidentCardSelected]}
                  activeOpacity={0.85}
                  onPress={() => setSelectedIncident(isSelected ? null : item)}>
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.incidentDate}>{dateStr}</Text>
                      <Text style={styles.incidentProfile}>
                        Vehicle Profile: {cfg.name.split('/')[0].trim()}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: isSent ? 'rgba(239, 68, 68, 0.2)' : 'rgba(100, 116, 139, 0.15)' },
                      ]}>
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: isSent ? '#f87171' : '#94a3b8' },
                        ]}>
                        {isSent ? '🚨 SOS DISPATCHED' : 'CANCELLED'}
                      </Text>
                    </View>
                  </View>

                  {/* Crash Type Classification Banner */}
                  {item.crashTypeLabel && (
                    <View style={styles.crashTypeBanner}>
                      <Text style={styles.crashTypeIcon}>{getCrashIcon(item.crashType)}</Text>
                      <Text style={styles.crashTypeBannerText}>{item.crashTypeLabel}</Text>
                    </View>
                  )}

                  {/* Metrics Row */}
                  <View style={styles.metricsRow}>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>PEAK G-FORCE</Text>
                      <Text style={styles.metricValue}>{item.peakG.toFixed(1)}g</Text>
                    </View>

                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>PEAK ROTATION</Text>
                      <Text style={styles.metricValue}>
                        {item.peakGyroDegPerSec.toFixed(0)}°/s
                      </Text>
                    </View>

                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>CONFIDENCE</Text>
                      <Text style={[styles.metricValue, { color: '#ef4444' }]}>
                        {Math.round((item.confidenceScore || 0.9) * 100)}%
                      </Text>
                    </View>
                  </View>

                  {item.mlPrediction && (
                    <View style={styles.mlHistoryBadge}>
                      <Text style={styles.mlHistoryTitle}>
                        🤖 {item.mlPrediction.modelType === 'HYBRID_VERIFIED' ? 'CLOUD AI VERIFIED' : 'EDGE NEURAL CLASSIFIER'} • {item.mlPrediction.severityTier} SEVERITY
                      </Text>
                      <Text style={styles.mlHistoryDesc}>{item.mlPrediction.aiDiagnostics}</Text>
                    </View>
                  )}

                  {item.latitude && item.longitude && (
                    <TouchableOpacity
                      style={styles.mapLink}
                      activeOpacity={0.8}
                      onPress={() =>
                        Linking.openURL(
                          `https://maps.google.com/?q=${item.latitude},${item.longitude}`
                        )
                      }>
                      <Text style={styles.mapLinkText}>
                        📍 Incident Location: {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)} ↗
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* Expanded Telemetry Replay Chart */}
                  {isSelected && item.telemetryHistory && item.telemetryHistory.length > 0 && (
                    <View style={styles.chartWrapper}>
                      <LiveTelemetryChart
                        samples={item.telemetryHistory}
                        thresholdG={cfg.impactThresholdG}
                      />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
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
  clearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  clearBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#f87171',
  },
  emptyCard: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 36,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e293b',
    marginTop: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 3,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#10b981',
  },
  emptyIcon: {
    fontSize: 32,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#f8fafc',
  },
  emptyDesc: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    maxWidth: 320,
  },
  incidentsList: {
    gap: 12,
  },
  incidentCard: {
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
  incidentCardSelected: {
    borderColor: '#38bdf8',
    borderWidth: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  incidentDate: {
    fontSize: 14,
    fontWeight: '800',
    color: '#f8fafc',
  },
  incidentProfile: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
    fontWeight: '500',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  crashTypeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#ef4444',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 8,
  },
  crashTypeIcon: {
    fontSize: 14,
  },
  crashTypeBannerText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#fca5a5',
  },
  metricsRow: {
    flexDirection: 'row',
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 12,
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  metricBox: {
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.3,
  },
  metricValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#f8fafc',
    marginTop: 2,
  },
  mapLink: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    padding: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0284c7',
  },
  mapLinkText: {
    fontSize: 11,
    color: '#38bdf8',
    fontWeight: '700',
  },
  chartWrapper: {
    marginTop: 6,
  },
  mlHistoryBadge: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#2563eb',
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  mlHistoryTitle: {
    fontSize: 9,
    fontWeight: '900',
    color: '#60a5fa',
    letterSpacing: 0.4,
  },
  mlHistoryDesc: {
    fontSize: 11,
    color: '#cbd5e1',
    lineHeight: 15,
  },
});
