import { useEffect, useMemo, useRef, useState } from 'react'
import { AppLayout } from './components/AppLayout'
import { AlarmModal } from './components/AlarmModal'
import { makeEmergencyProfile, makeDefaultProfile } from './data/defaults'
import { NearbyPlacesScreen } from './screens/NearbyPlacesScreen'
import { ReportAIScreen } from './screens/ReportAIScreen'
import { ScannerScreen } from './screens/ScannerScreen'
import {
  BackupScreen,
  DoctorVisitSummaryScreen,
  DoseLogsScreen,
  EmergencyScreen,
  HealthScreen,
  MedicineDetailScreen,
  MedicineFormScreen,
  MedicinesScreen,
  MoreScreen,
  OnboardingScreen,
  ProfilesScreen,
  RecoveryTrackerScreen,
  SettingsScreen,
  ShowEmergencyScreen,
  TodayScreen,
} from './screens/Screens'
import { getNotificationPermissionStatus, requestNotificationPermission, sendBrowserNotification } from './services/notificationService'
import { checkMedicineInteraction, getOpenAiStatus } from './services/openaiService'
import { getGooglePlacesStatus } from './services/placesService'
import { evaluateReminders } from './services/reminderEngine'
import { playAlarmSound, stopAlarmSound } from './services/soundService'
import { storageService } from './services/storage'
import type {
  AlarmTarget,
  AppData,
  DoseStatus,
  EmergencyProfile,
  LifestyleLogStatus,
  LifestyleReminder,
  Medicine,
  MedicineInteractionResult,
  PatientProfile,
  RecoveryLog,
  ReportSummary,
  Screen,
} from './types'
import {
  buildEmergencyShareText,
  buildTodaySummary,
  openWhatsAppShare,
  pickDailyHealthTip,
} from './utils/health'
import { detectMissedDoses, parseDoseQuantity, todayIso, upsertDoseLog } from './utils/intelligence'
import { toast, uid } from './utils/medicine'

export default function App() {
  const [data, setData] = useState<AppData>(() => storageService.load())
  const [screen, setScreen] = useState<Screen>('today')
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null)
  const [editingRecovery, setEditingRecovery] = useState<RecoveryLog | null>(null)
  const [detailMedicineId, setDetailMedicineId] = useState<string | null>(null)
  const [toastMessage, setToastMessage] = useState('')
  const [activeAlarm, setActiveAlarm] = useState<AlarmTarget | null>(null)
  const [openAiConfigured, setOpenAiConfigured] = useState<boolean | null>(null)
  const [placesConfigured, setPlacesConfigured] = useState<boolean | null>(null)
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)
  const dataRef = useRef(data)
  const activeAlarmRef = useRef<AlarmTarget | null>(null)
  const triggeredAlarmIds = useRef<Set<string>>(new Set())

  useEffect(() => storageService.save(data), [data])
  useEffect(() => { dataRef.current = data }, [data])
  useEffect(() => { activeAlarmRef.current = activeAlarm }, [activeAlarm])

  useEffect(() => {
    const handler = (event: Event) => {
      const message = (event as CustomEvent<string>).detail
      setToastMessage(message)
      window.setTimeout(() => setToastMessage(''), 1800)
    }
    window.addEventListener('app-toast', handler)
    return () => window.removeEventListener('app-toast', handler)
  }, [])

  useEffect(() => {
    void refreshOpenAiStatus()
    void refreshPlacesStatus()
  }, [])

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const selectedProfile = useMemo(
    () => data.profiles.find((profile) => profile.id === data.settings.selectedProfileId) ?? data.profiles[0],
    [data.profiles, data.settings.selectedProfileId],
  )

  const selectedMedicines = useMemo(
    () => data.medicines.filter((medicine) => medicine.profileId === selectedProfile.id),
    [data.medicines, selectedProfile.id],
  )

  const selectedEmergency = useMemo(() => {
    const saved = data.emergencyProfiles.find((item) => item.profileId === selectedProfile.id) ?? makeEmergencyProfile(selectedProfile.id)
    const fallbackMeds = selectedMedicines.filter((medicine) => medicine.active).map((medicine) => medicine.name).join(', ')
    return {
      ...saved,
      existingConditions: saved.existingConditions || selectedProfile.mainCondition || '',
      currentMedicines: saved.currentMedicines || fallbackMeds || '',
    }
  }, [data.emergencyProfiles, selectedMedicines, selectedProfile.id, selectedProfile.mainCondition])

  const selectedRecoveryLogs = useMemo(
    () => data.recoveryLogs.filter((log) => log.profileId === selectedProfile.id),
    [data.recoveryLogs, selectedProfile.id],
  )
  const selectedReportSummaries = useMemo(
    () => data.reportSummaries.filter((item) => item.profileId === selectedProfile.id),
    [data.reportSummaries, selectedProfile.id],
  )
  const selectedInteractionResults = useMemo(
    () => data.medicineInteractionResults.filter((item) => item.profileId === selectedProfile.id),
    [data.medicineInteractionResults, selectedProfile.id],
  )
  const interactionByMedicineId = useMemo(() => {
    const map: Record<string, MedicineInteractionResult | undefined> = {}
    for (const result of selectedInteractionResults) {
      if (!result.medicineId) continue
      const previous = map[result.medicineId]
      if (!previous || previous.createdAt < result.createdAt) {
        map[result.medicineId] = result
      }
    }
    return map
  }, [selectedInteractionResults])
  const selectedLowStock = useMemo(
    () => selectedMedicines.filter((medicine) => medicine.currentStock <= medicine.lowStockLimit),
    [selectedMedicines],
  )

  const currentTip = useMemo(() => pickDailyHealthTip(selectedProfile, selectedMedicines), [selectedProfile, selectedMedicines])
  const detailMedicine = data.medicines.find((medicine) => medicine.id === detailMedicineId) ?? selectedMedicines[0] ?? null
  const editingMedicineInteraction = editingMedicine ? interactionByMedicineId[editingMedicine.id] : undefined

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setData((current) => {
        const profileMedicines = current.medicines.filter((medicine) => medicine.profileId === current.settings.selectedProfileId)
        const nextLogs = detectMissedDoses(profileMedicines, current.doseLogs)
        return nextLogs === current.doseLogs ? current : { ...current, doseLogs: nextLogs }
      })
    }, 0)
    return () => window.clearTimeout(timer)
  }, [screen, data.settings.selectedProfileId])

  useEffect(() => {
    const permissionTimer = window.setTimeout(() => {
      setData((current) => ({ ...current, settings: { ...current.settings, notificationPermission: getNotificationPermissionStatus() } }))
    }, 0)
    const check = () => runReminderCheck()
    const first = window.setTimeout(check, 800)
    const interval = window.setInterval(check, 30000)
    return () => {
      window.clearTimeout(permissionTimer)
      window.clearTimeout(first)
      window.clearInterval(interval)
      stopAlarmSound()
    }
  }, [])

  function runReminderCheck() {
    const current = dataRef.current
    const profile = current.profiles.find((item) => item.id === current.settings.selectedProfileId) ?? current.profiles[0]
    if (!profile) return
    const result = evaluateReminders({
      profile,
      medicines: current.medicines,
      doseLogs: current.doseLogs,
      lifestyleReminders: current.lifestyleReminders,
      lifestyleLogs: current.lifestyleLogs,
      snoozedReminders: current.snoozedReminders,
      triggeredAlarmIds: Array.from(triggeredAlarmIds.current),
    })
    const alarmToShow = !activeAlarmRef.current ? result.alarms[0] : undefined
    setData({
      ...current,
      doseLogs: result.doseLogs,
      lifestyleLogs: result.lifestyleLogs,
      snoozedReminders: result.snoozedReminders,
    })
    if (alarmToShow) {
      triggeredAlarmIds.current.add(alarmToShow.id)
      setActiveAlarm(alarmToShow)
      if (dataRef.current.settings.alarmSound) playAlarmSound()
      const title = alarmToShow.kind === 'medicine' ? `Time to take ${alarmToShow.medicineName}` : 'Wellness Reminder'
      const body = alarmToShow.kind === 'medicine' ? `${alarmToShow.quantityPerDose} dose - ${alarmToShow.foodTiming}` : alarmToShow.title
      sendBrowserNotification(title, body)
    }
  }

  function updateData(updater: (current: AppData) => AppData) {
    setData((current) => updater(current))
  }

  function navigate(next: Screen) {
    if (next === 'add') setEditingMedicine(null)
    setScreen(next)
  }

  function openMedicine(medicine: Medicine) {
    setDetailMedicineId(medicine.id)
    setScreen('medicineDetail')
  }

  function completeOnboarding() {
    updateData((current) => ({ ...current, settings: { ...current.settings, onboarded: true } }))
    setScreen('today')
  }

  function selectProfile(profileId: string) {
    updateData((current) => ({ ...current, settings: { ...current.settings, selectedProfileId: profileId } }))
  }

  function saveProfile(profile: PatientProfile) {
    updateData((current) => {
      const exists = current.profiles.some((item) => item.id === profile.id)
      const profiles = exists ? current.profiles.map((item) => (item.id === profile.id ? profile : item)) : [...current.profiles, profile]
      const emergencyProfiles = current.emergencyProfiles.some((item) => item.profileId === profile.id)
        ? current.emergencyProfiles
        : [...current.emergencyProfiles, makeEmergencyProfile(profile.id)]
      return { ...current, profiles, emergencyProfiles, settings: { ...current.settings, selectedProfileId: profile.id } }
    })
    toast('Profile saved')
  }

  function deleteProfile(profileId: string) {
    if (data.profiles.length === 1) {
      toast('At least one profile is required')
      return
    }
    updateData((current) => {
      const profiles = current.profiles.filter((profile) => profile.id !== profileId)
      const selectedProfileId = current.settings.selectedProfileId === profileId ? profiles[0].id : current.settings.selectedProfileId
      return {
        ...current,
        profiles,
        medicines: current.medicines.filter((medicine) => medicine.profileId !== profileId),
        doseLogs: current.doseLogs.filter((log) => log.profileId !== profileId),
        snoozedReminders: current.snoozedReminders.filter((item) => item.profileId !== profileId),
        lifestyleReminders: current.lifestyleReminders.filter((item) => item.profileId !== profileId),
        lifestyleLogs: current.lifestyleLogs.filter((item) => item.profileId !== profileId),
        recoveryLogs: current.recoveryLogs.filter((item) => item.profileId !== profileId),
        reportSummaries: current.reportSummaries.filter((item) => item.profileId !== profileId),
        medicineInteractionResults: current.medicineInteractionResults.filter((item) => item.profileId !== profileId),
        emergencyProfiles: current.emergencyProfiles.filter((item) => item.profileId !== profileId),
        settings: { ...current.settings, selectedProfileId },
      }
    })
    toast('Profile deleted')
  }

  function saveMedicine(medicine: Medicine) {
    updateData((current) => {
      const exists = current.medicines.some((item) => item.id === medicine.id)
      const medicines = exists
        ? current.medicines.map((item) => (item.id === medicine.id ? medicine : item))
        : [...current.medicines, medicine]
      return { ...current, medicines }
    })
    setEditingMedicine(null)
    setScreen('medicines')
    toast('Medicine saved')
  }

  function saveReportSummary(summary: ReportSummary) {
    updateData((current) => ({
      ...current,
      reportSummaries: current.reportSummaries.some((item) => item.id === summary.id)
        ? current.reportSummaries.map((item) => (item.id === summary.id ? summary : item))
        : [summary, ...current.reportSummaries],
    }))
  }

  function deleteReportSummary(id: string) {
    updateData((current) => ({
      ...current,
      reportSummaries: current.reportSummaries.filter((item) => item.id !== id),
    }))
    toast('Report summary deleted')
  }

  function saveInteractionResult(result: MedicineInteractionResult) {
    updateData((current) => ({
      ...current,
      medicineInteractionResults: current.medicineInteractionResults.some((item) => item.id === result.id)
        ? current.medicineInteractionResults.map((item) => (item.id === result.id ? result : item))
        : [result, ...current.medicineInteractionResults],
    }))
  }

  async function runInteractionCheck(targetMedicine: Medicine) {
    if (!isOnline) {
      toast('Internet is required for AI reports and nearby doctors/pharmacies.')
      return
    }
    try {
      const current = dataRef.current
      const activeMedicines = current.medicines
        .filter((item) => item.profileId === targetMedicine.profileId && item.active && item.id !== targetMedicine.id)
        .map((item) => ({
          id: item.id,
          name: item.name,
          dosage: item.dosage,
          type: item.type,
          foodTiming: item.foodTiming,
        }))
      const emergency = current.emergencyProfiles.find((item) => item.profileId === targetMedicine.profileId)
      const response = await checkMedicineInteraction({
        id: uid('interaction_ai'),
        profileId: targetMedicine.profileId,
        medicineId: targetMedicine.id,
        newMedicine: {
          name: targetMedicine.name,
          dosage: targetMedicine.dosage,
          type: targetMedicine.type,
          foodTiming: targetMedicine.foodTiming,
        },
        activeMedicines,
        allergies: emergency?.allergies,
        existingConditions: emergency?.existingConditions,
        createdAt: new Date().toISOString(),
      })
      saveInteractionResult(response)
      toast('Interaction check updated')
    } catch (issue) {
      const message = issue instanceof Error ? issue.message : 'Could not check medicine interaction right now. Please try again.'
      toast(message)
      throw issue
    }
  }

  function deleteMedicine(id: string) {
    updateData((current) => ({
      ...current,
      medicines: current.medicines.filter((medicine) => medicine.id !== id),
      doseLogs: current.doseLogs.filter((log) => log.medicineId !== id),
      medicineInteractionResults: current.medicineInteractionResults.filter((item) => item.medicineId !== id),
    }))
    if (detailMedicineId === id) {
      setDetailMedicineId(null)
      setScreen('medicines')
    }
    toast('Medicine deleted')
  }

  function editMedicine(medicine: Medicine) {
    setEditingMedicine(medicine)
    setScreen('add')
  }

  function updateEmergency(emergency: EmergencyProfile) {
    const next = { ...emergency, lastUpdatedAt: new Date().toISOString() }
    updateData((current) => ({
      ...current,
      emergencyProfiles: current.emergencyProfiles.some((item) => item.profileId === emergency.profileId)
        ? current.emergencyProfiles.map((item) => (item.profileId === emergency.profileId ? next : item))
        : [...current.emergencyProfiles, next],
    }))
    toast('Emergency card saved')
  }

  function markDose(medicine: Medicine, scheduledTime: string, status: DoseStatus, scheduledDate = todayIso()) {
    updateData((current) => {
      const existing = current.doseLogs.find(
        (log) => log.medicineId === medicine.id && log.scheduledDate === scheduledDate && log.scheduledTime === scheduledTime,
      )
      const shouldReduce = status === 'taken' && existing?.status !== 'taken'
      const shouldRestore = status !== 'taken' && existing?.status === 'taken'
      const quantity = parseDoseQuantity(medicine.quantityPerDose)
      let stockDelta = existing?.stockDelta
      const medicines = current.medicines.map((item) => {
        if (item.id !== medicine.id || (!shouldReduce && !shouldRestore)) return item
        if (shouldReduce) {
          stockDelta = Math.min(item.currentStock, quantity)
          return { ...item, currentStock: Math.max(0, item.currentStock - quantity), updatedAt: new Date().toISOString() }
        }
        return { ...item, currentStock: item.currentStock + (existing?.stockDelta ?? quantity), updatedAt: new Date().toISOString() }
      })
      return {
        ...current,
        medicines,
        doseLogs: upsertDoseLog(current.doseLogs, medicine, scheduledDate, scheduledTime, status, undefined, stockDelta),
      }
    })
    if (status === 'taken') toast('Dose marked as taken.')
    if (status === 'skipped') toast('Dose skipped. Do not double dose unless your doctor told you to.')
    if (status === 'snoozed') toast(`Snoozed for ${dataRef.current.settings.snoozeMinutes} minutes.`)
  }

  function clearSnoozesFor(alarm: AlarmTarget) {
    updateData((current) => ({
      ...current,
      snoozedReminders: current.snoozedReminders.filter((item) => {
        if (alarm.kind === 'medicine') {
          return !(item.medicineId === alarm.medicineId && item.originalScheduledTime === alarm.scheduledTime && item.scheduledDate === alarm.scheduledDate)
        }
        return !(item.lifestyleReminderId === alarm.reminderId && item.originalScheduledTime === alarm.scheduledTime && item.scheduledDate === alarm.scheduledDate)
      }),
    }))
  }

  function closeAlarm() {
    stopAlarmSound()
    setActiveAlarm(null)
  }

  function createSnooze(alarm: AlarmTarget) {
    const snoozeUntil = new Date()
    snoozeUntil.setMinutes(snoozeUntil.getMinutes() + dataRef.current.settings.snoozeMinutes)
    updateData((current) => ({
      ...current,
      snoozedReminders: [
        ...current.snoozedReminders.filter((item) => item.id !== `snooze_${alarm.id}`),
        {
          id: `snooze_${alarm.id}_${Date.now()}`,
          profileId: alarm.profileId,
          medicineId: alarm.kind === 'medicine' ? alarm.medicineId : undefined,
          lifestyleReminderId: alarm.kind === 'lifestyle' ? alarm.reminderId : undefined,
          scheduledDate: alarm.scheduledDate,
          originalScheduledTime: alarm.scheduledTime,
          snoozeUntil: snoozeUntil.toISOString(),
          createdAt: new Date().toISOString(),
        },
      ],
    }))
    if (alarm.kind === 'medicine') {
      const medicine = dataRef.current.medicines.find((item) => item.id === alarm.medicineId)
      if (medicine) markDose(medicine, alarm.scheduledTime, 'snoozed', alarm.scheduledDate)
    } else {
      markLifestyle(alarm.reminderId, alarm.scheduledTime, 'snoozed', alarm.scheduledDate)
    }
    closeAlarm()
  }

  function handleAlarmTaken() {
    if (!activeAlarm) return
    if (activeAlarm.kind === 'medicine') {
      const medicine = dataRef.current.medicines.find((item) => item.id === activeAlarm.medicineId)
      if (medicine) markDose(medicine, activeAlarm.scheduledTime, 'taken', activeAlarm.scheduledDate)
    } else {
      markLifestyle(activeAlarm.reminderId, activeAlarm.scheduledTime, 'done', activeAlarm.scheduledDate)
    }
    clearSnoozesFor(activeAlarm)
    closeAlarm()
  }

  function handleAlarmSkip() {
    if (!activeAlarm) return
    if (activeAlarm.kind === 'medicine') {
      const medicine = dataRef.current.medicines.find((item) => item.id === activeAlarm.medicineId)
      if (medicine) markDose(medicine, activeAlarm.scheduledTime, 'skipped', activeAlarm.scheduledDate)
    } else {
      markLifestyle(activeAlarm.reminderId, activeAlarm.scheduledTime, 'skipped', activeAlarm.scheduledDate)
    }
    clearSnoozesFor(activeAlarm)
    closeAlarm()
  }

  function refillMedicine(medicineId: string, quantity: number, mode: 'add' | 'set' = 'add') {
    updateData((current) => ({
      ...current,
      medicines: current.medicines.map((medicine) =>
        medicine.id === medicineId
          ? { ...medicine, currentStock: mode === 'set' ? Math.max(0, quantity) : Math.max(0, medicine.currentStock + quantity), updatedAt: new Date().toISOString() }
          : medicine,
      ),
    }))
    toast('Stock updated')
  }

  async function refreshOpenAiStatus() {
    try {
      const configured = await getOpenAiStatus()
      setOpenAiConfigured(configured)
    } catch {
      setOpenAiConfigured(false)
      toast('Could not verify AI connection right now.')
    }
  }

  async function refreshPlacesStatus() {
    try {
      const configured = await getGooglePlacesStatus()
      setPlacesConfigured(configured)
    } catch {
      setPlacesConfigured(false)
      toast('Could not verify Google Places connection right now.')
    }
  }

  async function enableNotifications() {
    const permission = await requestNotificationPermission()
    updateData((current) => ({
      ...current,
      settings: { ...current.settings, notificationPermission: permission, notificationPrompted: true },
    }))
    if (permission === 'granted') toast('Notifications enabled')
    if (permission === 'denied') toast('Notifications are blocked. Please enable them in Safari/iPhone settings.')
    if (permission === 'unsupported') toast('This browser does not support notifications.')
  }

  function updateSettings(settings: Partial<AppData['settings']>) {
    updateData((current) => ({ ...current, settings: { ...current.settings, ...settings } }))
  }

  function saveLifestyleReminder(reminder: LifestyleReminder) {
    updateData((current) => {
      const exists = current.lifestyleReminders.some((item) => item.id === reminder.id)
      return {
        ...current,
        lifestyleReminders: exists
          ? current.lifestyleReminders.map((item) => (item.id === reminder.id ? reminder : item))
          : [...current.lifestyleReminders, reminder],
      }
    })
    toast('Lifestyle reminder saved')
  }

  function deleteLifestyleReminder(id: string) {
    updateData((current) => ({
      ...current,
      lifestyleReminders: current.lifestyleReminders.filter((item) => item.id !== id),
      lifestyleLogs: current.lifestyleLogs.filter((item) => item.reminderId !== id),
      snoozedReminders: current.snoozedReminders.filter((item) => item.lifestyleReminderId !== id),
    }))
    toast('Lifestyle reminder deleted')
  }

  function markLifestyle(reminderId: string, scheduledTime: string, status: LifestyleLogStatus, date = todayIso()) {
    updateData((current) => {
      const reminder = current.lifestyleReminders.find((item) => item.id === reminderId)
      if (!reminder) return current
      const existing = current.lifestyleLogs.find((item) => item.reminderId === reminderId && item.date === date && item.scheduledTime === scheduledTime)
      const actualTime = status === 'done' ? new Date().toTimeString().slice(0, 5) : undefined
      const lifestyleLogs = existing
        ? current.lifestyleLogs.map((item) => item.id === existing.id ? { ...item, status, actualTime } : item)
        : [...current.lifestyleLogs, { id: `life_log_${Date.now()}_${reminderId}`, profileId: reminder.profileId, reminderId, date, scheduledTime, status, actualTime, createdAt: new Date().toISOString() }]
      return { ...current, lifestyleLogs }
    })
    if (status === 'done') toast('Lifestyle reminder completed.')
    if (status === 'skipped') toast('Lifestyle reminder skipped.')
    if (status === 'snoozed') toast(`Snoozed for ${dataRef.current.settings.snoozeMinutes} minutes.`)
  }

  function saveRecoveryLog(log: RecoveryLog) {
    updateData((current) => {
      const exists = current.recoveryLogs.some((item) => item.id === log.id)
      return {
        ...current,
        recoveryLogs: exists
          ? current.recoveryLogs.map((item) => (item.id === log.id ? log : item))
          : [...current.recoveryLogs, log],
      }
    })
    setEditingRecovery(null)
    toast('Recovery log saved')
  }

  function deleteRecoveryLog(id: string) {
    updateData((current) => ({ ...current, recoveryLogs: current.recoveryLogs.filter((item) => item.id !== id) }))
    toast('Recovery log deleted')
  }

  function snoozeLifestyle(reminder: LifestyleReminder) {
    const alarm: AlarmTarget = {
      kind: 'lifestyle',
      id: `manual_lifestyle:${reminder.id}:${todayIso()}:${reminder.time}`,
      profileId: reminder.profileId,
      profileName: selectedProfile.name,
      reminderId: reminder.id,
      title: reminder.title,
      category: reminder.category,
      scheduledDate: todayIso(),
      scheduledTime: reminder.time,
    }
    createSnooze(alarm)
  }

  function clearReminderHistory() {
    updateData((current) => ({
      ...current,
      doseLogs: [],
      lifestyleLogs: [],
      snoozedReminders: [],
      settings: { ...current.settings, reminderHistoryClearedAt: new Date().toISOString() },
    }))
    toast('Reminder history cleared')
  }

  function shareTodaySummary(profile: PatientProfile) {
    const profileEmergency = dataRef.current.emergencyProfiles.find((item) => item.profileId === profile.id) ?? makeEmergencyProfile(profile.id)
    const profileMeds = dataRef.current.medicines.filter((item) => item.profileId === profile.id)
    const text = buildTodaySummary(profile, profileMeds, dataRef.current.doseLogs, profileEmergency)
    openWhatsAppShare(text)
  }

  function shareEmergencySummary(profile: PatientProfile) {
    const profileEmergency = dataRef.current.emergencyProfiles.find((item) => item.profileId === profile.id) ?? makeEmergencyProfile(profile.id)
    const profileMeds = dataRef.current.medicines.filter((item) => item.profileId === profile.id)
    const text = buildEmergencyShareText(profile, profileEmergency, profileMeds)
    openWhatsAppShare(text)
  }

  function viewProfileMissed(profileId: string) {
    selectProfile(profileId)
    setScreen('doseLogs')
  }

  function viewProfileEmergency(profileId: string) {
    selectProfile(profileId)
    setScreen('showEmergency')
  }

  function clearAllData() {
    storageService.clear()
    const freshProfile = makeDefaultProfile()
    setData({
      profiles: [freshProfile],
      medicines: [],
      doseLogs: [],
      snoozedReminders: [],
      lifestyleReminders: [],
      lifestyleLogs: [],
      recoveryLogs: [],
      scanHistory: [],
      reportSummaries: [],
      medicineInteractionResults: [],
      emergencyProfiles: [makeEmergencyProfile(freshProfile.id)],
      settings: { onboarded: false, selectedProfileId: freshProfile.id, theme: 'dark', notificationPermission: getNotificationPermissionStatus(), notificationPrompted: false, alarmSound: true, snoozeMinutes: 10 },
    })
    setScreen('today')
    toast('Local data cleared')
  }

  function mergeImportedData(imported: AppData) {
    updateData((current) => storageService.mergeImportedData(current, imported))
    toast('Backup merged successfully')
  }

  function replaceImportedData(imported: AppData) {
    const replaced = storageService.replaceAllData(imported)
    setData(replaced)
    setScreen('today')
    toast('Backup replaced successfully')
  }

  function openNearbyPharmacies() {
    setScreen('nearbyPharmacies')
  }

  function saveFromScan(medicines: Medicine[], historyEntry: AppData['scanHistory'][number]) {
    updateData((current) => ({
      ...current,
      medicines: [...current.medicines, ...medicines],
      scanHistory: [historyEntry, ...current.scanHistory],
    }))
  }

  function deleteScanHistory(id: string) {
    updateData((current) => ({ ...current, scanHistory: current.scanHistory.filter((item) => item.id !== id) }))
    toast('Scan history item deleted')
  }

  if (!data.settings.onboarded) {
    return <OnboardingScreen onStart={completeOnboarding} notificationStatus={data.settings.notificationPermission} onEnableNotifications={enableNotifications} />
  }

  return (
    <AppLayout active={screen} onNavigate={navigate}>
      {!isOnline && (
        <div className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">
          Offline mode: AI and nearby places are unavailable.
        </div>
      )}
      {screen === 'today' && (
        <TodayScreen
          profile={selectedProfile}
          profiles={data.profiles}
          medicines={selectedMedicines}
          doseLogs={data.doseLogs}
          emergency={selectedEmergency}
          dailyTip={currentTip}
          onProfile={selectProfile}
          onAddProfile={() => setScreen('profiles')}
          onAddMedicine={() => navigate('add')}
          onEmergency={() => setScreen('showEmergency')}
          onDose={markDose}
          onOpenMedicine={openMedicine}
          onRefill={refillMedicine}
          onFindNearbyPharmacy={openNearbyPharmacies}
          onShareSummary={() => shareTodaySummary(selectedProfile)}
          onOpenScan={() => setScreen('scan')}
          lifestyleReminders={data.lifestyleReminders.filter((item) => item.profileId === selectedProfile.id)}
          lifestyleLogs={data.lifestyleLogs.filter((item) => item.profileId === selectedProfile.id)}
        />
      )}
      {screen === 'medicines' && (
        <MedicinesScreen
          medicines={selectedMedicines}
          interactions={interactionByMedicineId}
          onAdd={() => navigate('add')}
          onOpen={openMedicine}
          onEdit={editMedicine}
          onDelete={deleteMedicine}
          onRefill={refillMedicine}
        />
      )}
      {screen === 'add' && (
        <MedicineFormScreen
          profileId={selectedProfile.id}
          profiles={data.profiles}
          selected={editingMedicine}
          currentInteraction={editingMedicineInteraction}
          onCancel={() => setScreen('medicines')}
          onSave={saveMedicine}
          onCheckInteraction={runInteractionCheck}
        />
      )}
      {screen === 'health' && (
        <HealthScreen
          profile={selectedProfile}
          medicines={selectedMedicines}
          doseLogs={data.doseLogs.filter((item) => item.profileId === selectedProfile.id)}
          reminders={data.lifestyleReminders.filter((item) => item.profileId === selectedProfile.id)}
          logs={data.lifestyleLogs.filter((item) => item.profileId === selectedProfile.id)}
          recoveryLogs={selectedRecoveryLogs}
          dailyTip={currentTip}
          onSave={saveLifestyleReminder}
          onDelete={deleteLifestyleReminder}
          onMark={markLifestyle}
          onSnooze={snoozeLifestyle}
          onOpenRecovery={() => setScreen('recovery')}
          onOpenDoctorSummary={() => setScreen('doctorSummary')}
          onOpenDoctors={() => setScreen('nearbyDoctors')}
          onOpenPharmacies={() => setScreen('nearbyPharmacies')}
          onOpenHospitals={() => setScreen('nearbyHospitals')}
          onOpenReportAI={() => setScreen('reportAI')}
        />
      )}
      {screen === 'reportAI' && (
        <ReportAIScreen
          profile={selectedProfile}
          medicines={selectedMedicines}
          summaries={selectedReportSummaries}
          onSaveSummary={saveReportSummary}
          onDeleteSummary={deleteReportSummary}
          isOnline={isOnline}
        />
      )}
      {screen === 'nearbyDoctors' && <NearbyPlacesScreen mode="doctors" isOnline={isOnline} />}
      {screen === 'nearbyPharmacies' && <NearbyPlacesScreen mode="pharmacies" lowStockCount={selectedLowStock.length} isOnline={isOnline} />}
      {screen === 'nearbyHospitals' && <NearbyPlacesScreen mode="hospitals" isOnline={isOnline} />}
      {screen === 'more' && <MoreScreen onNavigate={setScreen} />}
      {screen === 'scan' && (
        <ScannerScreen
          activeProfile={selectedProfile}
          history={data.scanHistory}
          onSaveFromScan={saveFromScan}
          onDeleteHistory={deleteScanHistory}
          onGoMedicines={() => setScreen('medicines')}
        />
      )}
      {screen === 'doseLogs' && <DoseLogsScreen profiles={data.profiles} doseLogs={data.doseLogs.filter((log) => log.profileId === selectedProfile.id)} />}
      {screen === 'profiles' && (
        <ProfilesScreen
          profiles={data.profiles}
          selectedId={selectedProfile.id}
          doseLogs={data.doseLogs}
          medicines={data.medicines}
          recoveryLogs={data.recoveryLogs}
          emergencies={data.emergencyProfiles}
          onSelect={selectProfile}
          onSave={saveProfile}
          onDelete={deleteProfile}
          onShareSummary={shareTodaySummary}
          onViewMissed={viewProfileMissed}
          onViewEmergency={viewProfileEmergency}
        />
      )}
      {screen === 'emergency' && <EmergencyScreen profile={selectedProfile} emergency={selectedEmergency} medicines={selectedMedicines} onSave={updateEmergency} onShow={() => setScreen('showEmergency')} onShare={() => shareEmergencySummary(selectedProfile)} />}
      {screen === 'showEmergency' && (
        <ShowEmergencyScreen
          profile={selectedProfile}
          emergency={selectedEmergency}
          medicines={selectedMedicines}
          interactionWarnings={selectedInteractionResults}
          onBack={() => setScreen('emergency')}
          onShare={() => shareEmergencySummary(selectedProfile)}
        />
      )}
      {screen === 'settings' && (
        <SettingsScreen
          settings={data.settings}
          openAiConfigured={openAiConfigured}
          placesConfigured={placesConfigured}
          isOnline={isOnline}
          appVersion="8.0.0"
          onClear={clearAllData}
          onEnableNotifications={enableNotifications}
          onUpdateSettings={updateSettings}
          onClearReminderHistory={clearReminderHistory}
          onTestAiConnection={refreshOpenAiStatus}
          onTestPlacesConnection={refreshPlacesStatus}
        />
      )}
      {screen === 'medicineDetail' && detailMedicine && (
        <MedicineDetailScreen
          medicine={detailMedicine}
          doseLogs={data.doseLogs.filter((log) => log.medicineId === detailMedicine.id)}
          interaction={interactionByMedicineId[detailMedicine.id]}
          onBack={() => setScreen('medicines')}
          onDose={markDose}
          onRefill={refillMedicine}
          onEdit={editMedicine}
          onDelete={deleteMedicine}
          onCheckInteraction={runInteractionCheck}
        />
      )}
      {screen === 'recovery' && (
        <RecoveryTrackerScreen
          profile={selectedProfile}
          medicines={selectedMedicines}
          doseLogs={data.doseLogs.filter((item) => item.profileId === selectedProfile.id)}
          logs={selectedRecoveryLogs}
          editingLog={editingRecovery}
          onBack={() => setScreen('health')}
          onEdit={setEditingRecovery}
          onDelete={deleteRecoveryLog}
          onSave={saveRecoveryLog}
        />
      )}
      {screen === 'doctorSummary' && (
        <DoctorVisitSummaryScreen
          profile={selectedProfile}
          emergency={selectedEmergency}
          medicines={selectedMedicines}
          doseLogs={data.doseLogs.filter((item) => item.profileId === selectedProfile.id)}
          recoveryLogs={selectedRecoveryLogs}
          reportSummaries={selectedReportSummaries}
          interactionResults={selectedInteractionResults}
          onBack={() => setScreen('health')}
        />
      )}
      {screen === 'backup' && (
        <BackupScreen
          data={data}
          onBack={() => setScreen('more')}
          onMergeImport={mergeImportedData}
          onReplaceImport={replaceImportedData}
        />
      )}
      {toastMessage && <div className="fixed left-1/2 top-5 z-50 -translate-x-1/2 rounded-full bg-white px-5 py-3 text-sm font-bold text-slate-950 shadow-2xl">{toastMessage}</div>}
      {activeAlarm && (
        <AlarmModal
          alarm={activeAlarm}
          snoozeMinutes={data.settings.snoozeMinutes}
          onTaken={handleAlarmTaken}
          onDone={handleAlarmTaken}
          onSnooze={() => createSnooze(activeAlarm)}
          onSkip={handleAlarmSkip}
        />
      )}
    </AppLayout>
  )
}


