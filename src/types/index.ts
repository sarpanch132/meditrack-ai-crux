export type Relation = 'Self' | 'Father' | 'Mother' | 'Grandparent' | 'Child' | 'Spouse' | 'Other'
export type Gender = 'Male' | 'Female' | 'Other' | ''
export type MedicineType = 'tablet' | 'capsule' | 'syrup' | 'injection' | 'drops' | 'cream' | 'other'
export type FoodTiming = 'before food' | 'after food' | 'with food' | 'not specified'
export type DoseStatus = 'taken' | 'skipped' | 'missed' | 'snoozed'
export type ExpiryStatus = 'safe' | 'expiring_30_days' | 'expiring_7_days' | 'expired' | 'unknown'
export type NotificationPermissionStatus = 'granted' | 'denied' | 'not-asked' | 'unsupported'
export type LifestyleCategory = 'water' | 'walk' | 'meal' | 'sleep' | 'bp_check' | 'sugar_check' | 'thyroid' | 'custom'
export type LifestyleLogStatus = 'done' | 'skipped' | 'snoozed' | 'missed'
export type RecoveryMood = 'very_bad' | 'bad' | 'okay' | 'good' | 'great'
export type RecoveryAppetite = 'low' | 'normal' | 'high'
export type HealthTipCategory = 'diet' | 'exercise' | 'sleep' | 'hydration' | 'medicine' | 'checkup' | 'general'
export type ScanType = 'medicine_strip' | 'medicine_box' | 'bill' | 'prescription' | 'other'
export type ReportRiskLevel = 'normal' | 'needs_attention' | 'urgent'
export type InteractionRiskLevel = 'none_known' | 'low' | 'medium' | 'high' | 'unknown'
export type DoctorSpecialty =
  | 'general_physician'
  | 'gynecologist'
  | 'dermatologist'
  | 'cardiologist'
  | 'pediatrician'
  | 'dentist'
  | 'orthopedic'
  | 'ent'
  | 'neurologist'
  | 'hospital_clinic'

export type PlaceResult = {
  id: string
  name: string
  rating?: number
  userRatingCount?: number
  address?: string
  distanceMeters?: number
  openNow?: boolean
  phone?: string
  googleMapsUri?: string
  latitude?: number
  longitude?: number
  placeType: 'doctor' | 'pharmacy' | 'hospital' | 'clinic'
}

export type ReportSummary = {
  id: string
  profileId: string
  fileName?: string
  reportType?: string
  extractedText?: string
  simpleSummary: string
  importantFindings: string[]
  abnormalValues: {
    name: string
    value: string
    status: 'low' | 'normal' | 'high' | 'unknown'
    explanation: string
  }[]
  riskLevel: ReportRiskLevel
  lifestyleTips: string[]
  questionsForDoctor: string[]
  suggestedSpecialist?: string
  disclaimer: string
  createdAt: string
}

export type MedicineInteractionResult = {
  id: string
  profileId: string
  medicineId?: string
  riskLevel: InteractionRiskLevel
  summary: string
  possibleConcerns: string[]
  duplicateWarnings: string[]
  foodAlcoholCautions: string[]
  allergyCautions: string[]
  doctorQuestions: string[]
  disclaimer: string
  createdAt: string
}

export type PatientProfile = {
  id: string
  name: string
  relation: Relation
  age?: string
  gender?: Gender
  mainCondition?: string
  createdAt: string
}

export type Medicine = {
  id: string
  profileId: string
  name: string
  type: MedicineType
  dosage: string
  quantityPerDose: string
  times: string[]
  days: string[]
  startDate: string
  endDate?: string
  foodTiming: FoodTiming
  condition?: string
  notes?: string
  currentStock: number
  lowStockLimit: number
  expiryDate: string
  batchNumber?: string
  doctorName?: string
  doctorPhone?: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export type EmergencyProfile = {
  profileId: string
  bloodGroup?: string
  allergies?: string
  emergencyContactName?: string
  emergencyContactPhone?: string
  existingConditions?: string
  currentMedicines?: string
  primaryDoctorName?: string
  doctorPhone?: string
  importantNotes?: string
  lastUpdatedAt?: string
}

export type DoseLog = {
  id: string
  profileId: string
  medicineId: string
  medicineName: string
  scheduledDate: string
  scheduledTime: string
  actualTime?: string
  status: DoseStatus
  notes?: string
  stockDelta?: number
  createdAt: string
}

export type SnoozedReminder = {
  id: string
  profileId: string
  medicineId?: string
  lifestyleReminderId?: string
  scheduledDate: string
  originalScheduledTime: string
  snoozeUntil: string
  createdAt: string
}

export type LifestyleReminder = {
  id: string
  profileId: string
  title: string
  disease: string
  category: LifestyleCategory
  time: string
  days: string[]
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export type LifestyleLog = {
  id: string
  profileId: string
  reminderId: string
  date: string
  scheduledTime: string
  status: LifestyleLogStatus
  actualTime?: string
  createdAt: string
}

export type RecoveryLog = {
  id: string
  profileId: string
  date: string
  symptoms: string
  painLevel: number
  mood: RecoveryMood
  sleepQuality: number
  energyLevel: number
  appetite: RecoveryAppetite
  notes?: string
  recoveryScore: number
  createdAt: string
  updatedAt: string
}

export type HealthTip = {
  id: string
  condition: string
  title: string
  body: string
  category: HealthTipCategory
}

export type ScannedMedicineCandidate = {
  id: string
  name: string
  type?: MedicineType
  dosage?: string
  quantity?: number
  expiryDate?: string
  batchNumber?: string
  confidence?: number
  sourceLine?: string
}

export type OCRResult = {
  rawText: string
  confidence?: number
  detectedMedicines: ScannedMedicineCandidate[]
  createdAt: string
}

export type ScanHistory = {
  id: string
  profileId: string
  imageName?: string
  scanType: ScanType
  rawText: string
  detectedCount: number
  savedMedicineIds: string[]
  createdAt: string
}

export type AlarmTarget =
  | {
      kind: 'medicine'
      id: string
      profileId: string
      profileName: string
      medicineId: string
      medicineName: string
      medicineType: MedicineType
      dosage: string
      quantityPerDose: string
      foodTiming: FoodTiming
      scheduledDate: string
      scheduledTime: string
      snoozed?: boolean
    }
  | {
      kind: 'lifestyle'
      id: string
      profileId: string
      profileName: string
      reminderId: string
      title: string
      category: LifestyleCategory
      scheduledDate: string
      scheduledTime: string
      snoozed?: boolean
    }

export type StockPrediction = {
  medicineId: string
  currentStock: number
  dailyUsage: number
  averageDosesPerDay: number
  daysLeft: number | null
  expectedFinishDate: string | null
  refillRecommendedDate: string | null
  isLowStock: boolean
  lowStockMessage: string
}

export type AdherenceStats = {
  profileId: string
  totalScheduled: number
  totalTaken: number
  totalSkipped: number
  totalMissed: number
  adherencePercentage: number
  currentStreak: number
  bestStreak: number
  badges: string[]
}

export type AppSettings = {
  onboarded: boolean
  selectedProfileId: string
  theme: 'dark'
  notificationPermission: NotificationPermissionStatus
  notificationPrompted: boolean
  alarmSound: boolean
  snoozeMinutes: 5 | 10 | 15 | 30
  reminderHistoryClearedAt?: string
}

export type AppData = {
  profiles: PatientProfile[]
  medicines: Medicine[]
  doseLogs: DoseLog[]
  snoozedReminders: SnoozedReminder[]
  lifestyleReminders: LifestyleReminder[]
  lifestyleLogs: LifestyleLog[]
  recoveryLogs: RecoveryLog[]
  scanHistory: ScanHistory[]
  reportSummaries: ReportSummary[]
  medicineInteractionResults: MedicineInteractionResult[]
  emergencyProfiles: EmergencyProfile[]
  settings: AppSettings
}

export type Screen =
  | 'today'
  | 'medicines'
  | 'add'
  | 'health'
  | 'nearbyDoctors'
  | 'nearbyPharmacies'
  | 'nearbyHospitals'
  | 'more'
  | 'profiles'
  | 'emergency'
  | 'settings'
  | 'showEmergency'
  | 'medicineDetail'
  | 'doseLogs'
  | 'recovery'
  | 'reportAI'
  | 'doctorSummary'
  | 'backup'
  | 'scan'
