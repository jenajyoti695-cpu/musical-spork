import { EmergencyContact, IncidentRecord, MedicalProfile, ProfileConfig, VehicleProfile } from '@/types/crash';
import { PROFILE_CONFIGS } from '@/constants/crash-profiles';
import { Platform } from 'react-native';

const STORAGE_KEYS = {
  ACTIVE_PROFILE: 'crashguard_active_profile',
  CUSTOM_CONFIG: 'crashguard_custom_config',
  EMERGENCY_CONTACTS: 'crashguard_emergency_contacts',
  MEDICAL_PROFILE: 'crashguard_medical_profile',
  INCIDENT_HISTORY: 'crashguard_incident_history',
  COUNTDOWN_DURATION: 'crashguard_countdown_duration',
};

// High-speed memory cache (always synchronized)
const memoryCache: Record<string, string> = {};

async function getItem(key: string): Promise<string | null> {
  // 1. Web LocalStorage
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {}
  }

  // 2. Memory cache (for native and fallback)
  return memoryCache[key] ?? null;
}

async function setItem(key: string, value: string): Promise<void> {
  memoryCache[key] = value;

  // 1. Web LocalStorage
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch {}
  }
}

export const StorageService = {
  async getActiveProfile(): Promise<VehicleProfile> {
    const raw = await getItem(STORAGE_KEYS.ACTIVE_PROFILE);
    if (raw && ['car', 'motorcycle', 'bicycle', 'pedestrian', 'custom'].includes(raw)) {
      return raw as VehicleProfile;
    }
    return 'car';
  },

  async setActiveProfile(profile: VehicleProfile): Promise<void> {
    await setItem(STORAGE_KEYS.ACTIVE_PROFILE, profile);
  },

  async getProfileConfig(profile: VehicleProfile): Promise<ProfileConfig> {
    if (profile === 'custom') {
      const raw = await getItem(STORAGE_KEYS.CUSTOM_CONFIG);
      if (raw) {
        try {
          return { ...PROFILE_CONFIGS.custom, ...JSON.parse(raw) };
        } catch {}
      }
    }
    return PROFILE_CONFIGS[profile] ?? PROFILE_CONFIGS.car;
  },

  async saveCustomConfig(config: ProfileConfig): Promise<void> {
    await setItem(STORAGE_KEYS.CUSTOM_CONFIG, JSON.stringify(config));
  },

  async getEmergencyContacts(): Promise<EmergencyContact[]> {
    const raw = await getItem(STORAGE_KEYS.EMERGENCY_CONTACTS);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {}
    }
    // Default ICE contacts
    return [
      {
        id: 'ice-1',
        name: 'Alex Johnson (ICE)',
        phone: '+1 555-019-2834',
        relationship: 'Spouse / Family',
        isPrimary: true,
      },
    ];
  },

  async saveEmergencyContacts(contacts: EmergencyContact[]): Promise<void> {
    await setItem(STORAGE_KEYS.EMERGENCY_CONTACTS, JSON.stringify(contacts));
  },

  async getMedicalProfile(): Promise<MedicalProfile> {
    const raw = await getItem(STORAGE_KEYS.MEDICAL_PROFILE);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {}
    }
    return {
      fullName: 'John Doe',
      bloodGroup: 'O+ Positive',
      allergies: 'Penicillin, Peanuts',
      medications: 'Asthma Inhaler (PRN)',
      emergencyNotes: 'Diabetic Type II, Wear medical alert band',
      organDonor: true,
    };
  },

  async saveMedicalProfile(profile: MedicalProfile): Promise<void> {
    await setItem(STORAGE_KEYS.MEDICAL_PROFILE, JSON.stringify(profile));
  },

  async getIncidentHistory(): Promise<IncidentRecord[]> {
    const raw = await getItem(STORAGE_KEYS.INCIDENT_HISTORY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {}
    }
    return [];
  },

  async addIncident(record: IncidentRecord): Promise<void> {
    const list = await this.getIncidentHistory();
    list.unshift(record);
    const trimmed = list.slice(0, 50);
    await setItem(STORAGE_KEYS.INCIDENT_HISTORY, JSON.stringify(trimmed));
  },

  async clearIncidentHistory(): Promise<void> {
    await setItem(STORAGE_KEYS.INCIDENT_HISTORY, JSON.stringify([]));
  },
};
