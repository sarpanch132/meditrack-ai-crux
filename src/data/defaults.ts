import type { AppData, EmergencyProfile, Medicine, PatientProfile } from '../types'
import { uid } from '../utils/medicine'

export function makeDefaultProfile(): PatientProfile {
  return {
    id: uid('profile'),
    name: 'Self',
    relation: 'Self',
    age: '',
    gender: '',
    mainCondition: '',
    createdAt: new Date().toISOString(),
  }
}

export function makeEmergencyProfile(profileId: string): EmergencyProfile {
  return {
    profileId,
    bloodGroup: '',
    allergies: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    existingConditions: '',
    currentMedicines: '',
    primaryDoctorName: '',
    doctorPhone: '',
    importantNotes: '',
    lastUpdatedAt: new Date().toISOString(),
  }
}

export function makeBlankMedicine(profileId: string): Medicine {
  const today = new Date().toISOString().slice(0, 10)
  return {
    id: uid('medicine'),
    profileId,
    name: '',
    type: 'tablet',
    dosage: '',
    quantityPerDose: '1',
    times: ['09:00'],
    days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    startDate: today,
    endDate: '',
    foodTiming: 'after food',
    condition: '',
    notes: '',
    currentStock: 0,
    lowStockLimit: 5,
    expiryDate: today,
    batchNumber: '',
    doctorName: '',
    doctorPhone: '',
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

export function createDefaultData(): AppData {
  const profile = makeDefaultProfile()
  return {
    profiles: [profile],
    medicines: [],
    doseLogs: [],
    snoozedReminders: [],
    lifestyleReminders: [],
    lifestyleLogs: [],
    recoveryLogs: [],
    scanHistory: [],
    reportSummaries: [],
    medicineInteractionResults: [],
    emergencyProfiles: [makeEmergencyProfile(profile.id)],
    settings: {
      onboarded: false,
      selectedProfileId: profile.id,
      theme: 'dark',
      notificationPermission: 'not-asked',
      notificationPrompted: false,
      alarmSound: true,
      snoozeMinutes: 10,
    },
  }
}
