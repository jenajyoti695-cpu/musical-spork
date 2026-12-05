import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ExploreScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text style={styles.headerIcon}>📚</Text>
            <Text style={styles.title}>SYSTEM & KINEMATICS GUIDE</Text>
          </View>
          <Text style={styles.subtitle}>
            Principles of mobile accident detection, multi-axis IMU sensor fusion, and false-positive suppression gates.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconCircle, { backgroundColor: 'rgba(59, 130, 246, 0.2)' }]}>
              <Text style={{ fontSize: 18 }}>🔬</Text>
            </View>
            <Text style={styles.cardTitle}>Kinematic Crash Physics</Text>
          </View>
          <Text style={styles.cardBody}>
            Vehicular collisions exhibit distinct physical signatures characterized by extreme deceleration impulses (3.5g – 8g), rapid angular velocity surges in roll and pitch (>320°/s), and immediate post-impact cessation of kinetic movement.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconCircle, { backgroundColor: 'rgba(16, 185, 129, 0.2)' }]}>
              <Text style={{ fontSize: 18 }}>🛡️</Text>
            </View>
            <Text style={styles.cardTitle}>False-Positive Elimination Gates</Text>
          </View>
          <Text style={styles.cardBody}>
            CrashGuard uses a 4-tier algorithmic gate to differentiate real collisions from common daily shocks:
          </Text>
          <View style={styles.bulletList}>
            <View style={styles.bulletItem}>
              <Text style={styles.bulletIcon}>📱</Text>
              <Text style={styles.bulletText}>
                <Text style={styles.bold}>Phone Drop Gate:</Text> Instantaneous micro-shock spikes ({'<'}20ms) followed by continuous user pickup movement are filtered out.
              </Text>
            </View>
            <View style={styles.bulletItem}>
              <Text style={styles.bulletIcon}>🛑</Text>
              <Text style={styles.bulletText}>
                <Text style={styles.bold}>Braking Gate:</Text> Controlled single-axis deceleration without rotational anomaly (gyro {'<'} 40°/s) is recognized as safe braking.
              </Text>
            </View>
            <View style={styles.bulletItem}>
              <Text style={styles.bulletIcon}>🕳️</Text>
              <Text style={styles.bulletText}>
                <Text style={styles.bold}>Pothole Gate:</Text> Isolated vertical Z-axis bumps without planar deceleration are ignored.
              </Text>
            </View>
            <View style={styles.bulletItem}>
              <Text style={styles.bulletIcon}>🏃</Text>
              <Text style={styles.bulletText}>
                <Text style={styles.bold}>Gait Cadence Gate:</Text> Periodic sinusoidal walking or running oscillations (~2.4Hz) are suppressed.
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconCircle, { backgroundColor: 'rgba(239, 68, 68, 0.2)' }]}>
              <Text style={{ fontSize: 18 }}>🚨</Text>
            </View>
            <Text style={styles.cardTitle}>Automated Emergency SOS Pipeline</Text>
          </View>
          <Text style={styles.cardBody}>
            When an impact is confirmed, an audible alarm and a high-contrast 20-second countdown are activated. If not cancelled by the user, the app automatically dispatches high-accuracy GPS coordinates, a Google Maps link, and the user's Medical ID profile to designated ICE contacts.
          </Text>
        </View>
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
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#f8fafc',
  },
  cardBody: {
    fontSize: 13,
    color: '#94a3b8',
    lineHeight: 20,
  },
  bulletList: {
    marginTop: 4,
    gap: 10,
  },
  bulletItem: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  bulletIcon: {
    fontSize: 16,
    marginTop: 1,
  },
  bulletText: {
    flex: 1,
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 18,
  },
  bold: {
    fontWeight: '800',
    color: '#f8fafc',
  },
});
