import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StorageService } from '@/services/storage-service';
import { EmergencyService } from '@/services/emergency-service';
import { EmergencyContact, MedicalProfile } from '@/types/crash';

export default function ContactsScreen() {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [medical, setMedical] = useState<MedicalProfile>({
    fullName: '',
    bloodGroup: '',
    allergies: '',
    medications: '',
    emergencyNotes: '',
    organDonor: false,
  });

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRel, setNewRel] = useState('');
  const [previewMsg, setPreviewMsg] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const [storedContacts, storedMedical, loc] = await Promise.all([
      StorageService.getEmergencyContacts(),
      StorageService.getMedicalProfile(),
      EmergencyService.getCurrentLocation(),
    ]);

    setContacts(storedContacts);
    setMedical(storedMedical);

    const sampleMsg = EmergencyService.formatEmergencyMessage(
      {
        timestamp: Date.now(),
        profile: 'car',
        peakG: 5.4,
        peakGyroDegPerSec: 360,
        peakJerk: 42,
        tiltAngleDeg: 45,
        confidenceScore: 0.95,
        reasons: ['Severe frontal structural deceleration', 'Post-impact immobility confirmed'],
        telemetryHistory: [],
      },
      storedMedical,
      loc
    );
    setPreviewMsg(sampleMsg);
  };

  const handleAddContact = async () => {
    if (!newName.trim() || !newPhone.trim()) {
      return;
    }

    const newContact: EmergencyContact = {
      id: `contact-${Date.now()}`,
      name: newName.trim(),
      phone: newPhone.trim(),
      relationship: newRel.trim() || 'Family / Emergency Contact',
      isPrimary: contacts.length === 0,
    };

    const updated = [...contacts, newContact];
    setContacts(updated);
    await StorageService.saveEmergencyContacts(updated);

    setNewName('');
    setNewPhone('');
    setNewRel('');
    setShowAddForm(false);
  };

  const handleDeleteContact = async (id: string) => {
    const updated = contacts.filter((c) => c.id !== id);
    setContacts(updated);
    await StorageService.saveEmergencyContacts(updated);
  };

  const handleSaveMedical = async () => {
    await StorageService.saveMedicalProfile(medical);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
    loadData();
  };

  const handleTestSiren = () => {
    EmergencyService.startEmergencySiren();
    setTimeout(() => {
      EmergencyService.stopEmergencySiren();
    }, 2000);
  };

  const hasContacts = contacts.length > 0;
  const hasMedical = Boolean(medical.fullName && medical.bloodGroup);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text style={styles.headerIcon}>👥</Text>
            <Text style={styles.title}>Emergency Contacts & Medical ID</Text>
          </View>
          <Text style={styles.subtitle}>
            When a crash happens, CrashGuard automatically messages your GPS link and medical info to these people.
          </Text>
        </View>

        {/* 3-Step Setup Progress Checklist */}
        <View style={styles.setupCard}>
          <Text style={styles.setupCardTitle}>📋 Safety Setup Checklist</Text>
          <View style={styles.checklist}>
            <View style={styles.checkItem}>
              <Text style={{ fontSize: 16 }}>{hasContacts ? '✅' : '⚪'}</Text>
              <Text style={[styles.checkText, hasContacts && styles.checkTextDone]}>
                Add at least 1 Emergency Contact ({contacts.length} added)
              </Text>
            </View>

            <View style={styles.checkItem}>
              <Text style={{ fontSize: 16 }}>{hasMedical ? '✅' : '⚪'}</Text>
              <Text style={[styles.checkText, hasMedical && styles.checkTextDone]}>
                Fill your Medical ID & Blood Group ({medical.bloodGroup || 'Not set'})
              </Text>
            </View>

            <View style={styles.checkItem}>
              <Text style={{ fontSize: 16 }}>🔊</Text>
              <TouchableOpacity onPress={handleTestSiren}>
                <Text style={styles.checkLink}>Test Emergency Siren Alarm (Tap to test)</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Emergency Contacts Section */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>In Case of Emergency (ICE) Contacts</Text>
              <Text style={styles.cardSubtitle}>Recipients of automatic SOS alerts</Text>
            </View>
            <TouchableOpacity
              style={styles.addSmallButton}
              activeOpacity={0.85}
              onPress={() => setShowAddForm(!showAddForm)}>
              <Text style={styles.addSmallButtonText}>{showAddForm ? '✕ Cancel' : '+ Add Contact'}</Text>
            </TouchableOpacity>
          </View>

          {/* Add Form */}
          {showAddForm && (
            <View style={styles.addForm}>
              <Text style={styles.formTitle}>Add New Family / Emergency Contact</Text>
              <TextInput
                style={styles.input}
                placeholder="Full Name (e.g. Alex Johnson)"
                placeholderTextColor="#64748b"
                value={newName}
                onChangeText={setNewName}
              />
              <TextInput
                style={styles.input}
                placeholder="Mobile Phone Number (e.g. +1 555-019-2834)"
                placeholderTextColor="#64748b"
                keyboardType="phone-pad"
                value={newPhone}
                onChangeText={setNewPhone}
              />
              <TextInput
                style={styles.input}
                placeholder="Relationship (e.g. Spouse / Parent / Friend)"
                placeholderTextColor="#64748b"
                value={newRel}
                onChangeText={setNewRel}
              />
              <TouchableOpacity style={styles.saveContactBtn} activeOpacity={0.85} onPress={handleAddContact}>
                <Text style={styles.saveContactBtnText}>Save Contact</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Contacts List */}
          <View style={styles.contactsList}>
            {contacts.length === 0 ? (
              <View style={styles.emptyNotice}>
                <Text style={{ fontSize: 24, marginBottom: 4 }}>👤</Text>
                <Text style={styles.emptyNoticeTitle}>No Emergency Contacts Added</Text>
                <Text style={styles.emptyNoticeSub}>Tap "+ Add Contact" above to add family or friends.</Text>
              </View>
            ) : (
              contacts.map((c) => (
                <View key={c.id} style={styles.contactItem}>
                  <View style={styles.contactIcon}>
                    <Text style={styles.contactIconText}>👤</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.contactName}>{c.name}</Text>
                      {c.isPrimary && (
                        <View style={styles.primaryBadge}>
                          <Text style={styles.primaryBadgeText}>PRIMARY</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.contactPhone}>{c.phone}</Text>
                    <Text style={styles.contactRel}>{c.relationship}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    activeOpacity={0.7}
                    onPress={() => handleDeleteContact(c.id)}>
                    <Text style={styles.deleteBtnText}>✕</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        </View>

        {/* Medical ID Section */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>Medical Profile & First Responder Info</Text>
              <Text style={styles.cardSubtitle}>Helps doctors and paramedics treat you faster</Text>
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>YOUR FULL NAME</Text>
            <TextInput
              style={styles.input}
              value={medical.fullName}
              onChangeText={(txt) => setMedical({ ...medical, fullName: txt })}
              placeholder="e.g. John Doe"
              placeholderTextColor="#64748b"
            />
          </View>

          <View style={styles.formRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>BLOOD GROUP</Text>
              <TextInput
                style={styles.input}
                value={medical.bloodGroup}
                onChangeText={(txt) => setMedical({ ...medical, bloodGroup: txt })}
                placeholder="e.g. O+, A+, B+, AB-"
                placeholderTextColor="#64748b"
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.label}>ORGAN DONOR</Text>
              <View style={styles.switchRow}>
                <Text style={styles.switchText}>{medical.organDonor ? 'YES' : 'NO'}</Text>
                <Switch
                  value={medical.organDonor}
                  onValueChange={(val) => setMedical({ ...medical, organDonor: val })}
                  trackColor={{ false: '#334155', true: '#10b981' }}
                />
              </View>
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>KNOWN ALLERGIES</Text>
            <TextInput
              style={styles.input}
              value={medical.allergies}
              onChangeText={(txt) => setMedical({ ...medical, allergies: txt })}
              placeholder="e.g. Penicillin, Peanuts, None"
              placeholderTextColor="#64748b"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>CURRENT MEDICATIONS</Text>
            <TextInput
              style={styles.input}
              value={medical.medications}
              onChangeText={(txt) => setMedical({ ...medical, medications: txt })}
              placeholder="e.g. Insulin, Inhaler, None"
              placeholderTextColor="#64748b"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>CRITICAL MEDICAL NOTES</Text>
            <TextInput
              style={[styles.input, { height: 60, textAlignVertical: 'top' }]}
              multiline
              value={medical.emergencyNotes}
              onChangeText={(txt) => setMedical({ ...medical, emergencyNotes: txt })}
              placeholder="e.g. Diabetic, Wear medical alert band"
              placeholderTextColor="#64748b"
            />
          </View>

          <TouchableOpacity style={styles.saveMedicalBtn} activeOpacity={0.85} onPress={handleSaveMedical}>
            <Text style={styles.saveMedicalBtnText}>
              {saveSuccess ? '✅ Saved Successfully!' : '💾 Save Medical Profile'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* SOS Message Preview Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>📱 What Your Family Receives</Text>
              <Text style={styles.cardSubtitle}>Live preview of the automatic emergency SOS text</Text>
            </View>
          </View>

          <View style={styles.previewBox}>
            <Text style={styles.previewText}>{previewMsg}</Text>
          </View>

          <TouchableOpacity style={styles.testSirenBtn} activeOpacity={0.85} onPress={handleTestSiren}>
            <Text style={styles.testSirenBtnText}>🔊 Test Emergency Alarm (2 Sec)</Text>
          </TouchableOpacity>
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
    gap: 14,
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
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
    lineHeight: 18,
    fontWeight: '500',
  },
  setupCard: {
    backgroundColor: '#0f172a',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e3a8a',
    gap: 10,
  },
  setupCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#60a5fa',
  },
  checklist: {
    gap: 8,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkText: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '600',
  },
  checkTextDone: {
    color: '#f8fafc',
    fontWeight: '700',
  },
  checkLink: {
    fontSize: 12,
    color: '#38bdf8',
    fontWeight: '800',
    textDecorationLine: 'underline',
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
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#f8fafc',
  },
  cardSubtitle: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
    fontWeight: '500',
  },
  addSmallButton: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addSmallButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  addForm: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  formTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#e2e8f0',
  },
  input: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#f8fafc',
  },
  saveContactBtn: {
    backgroundColor: '#10b981',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 2,
  },
  saveContactBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  contactsList: {
    gap: 10,
  },
  emptyNotice: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  emptyNoticeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#cbd5e1',
  },
  emptyNoticeSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    gap: 12,
  },
  contactIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contactIconText: {
    fontSize: 20,
  },
  contactName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#f8fafc',
  },
  primaryBadge: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  primaryBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#60a5fa',
  },
  contactPhone: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
    fontWeight: '600',
  },
  contactRel: {
    fontSize: 11,
    color: '#64748b',
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtnText: {
    fontSize: 14,
    color: '#94a3b8',
    fontWeight: '800',
  },
  formGroup: {
    gap: 5,
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
  },
  label: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.5,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
  },
  switchText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#f8fafc',
  },
  saveMedicalBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  saveMedicalBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  previewBox: {
    backgroundColor: '#090d16',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  previewText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 11,
    color: '#a7f3d0',
    lineHeight: 16,
  },
  testSirenBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#ef4444',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  testSirenBtnText: {
    color: '#f87171',
    fontSize: 13,
    fontWeight: '800',
  },
});
