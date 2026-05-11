import type { AppData } from '../types'
import { createDefaultData, makeEmergencyProfile } from '../data/defaults'

const STORAGE_KEY = 'meditrack-ai:v1'

function uniqueById<T extends { id: string }>(items: T[]) {
  const map = new Map<string, T>()
  for (const item of items) map.set(item.id, item)
  return Array.from(map.values())
}

function normalizeData(value: Partial<AppData> | null | undefined): AppData {
  const fallback = createDefaultData()
  if (!value) return fallback

  const profiles = value.profiles?.length ? value.profiles : fallback.profiles
  const selectedProfileId = profiles.some((profile) => profile.id === value.settings?.selectedProfileId)
    ? value.settings!.selectedProfileId
    : profiles[0].id
  const emergencyProfiles = profiles.map(
    (profile) => value.emergencyProfiles?.find((item) => item.profileId === profile.id) ?? makeEmergencyProfile(profile.id),
  )

  return {
    profiles,
    medicines: value.medicines ?? [],
    doseLogs: value.doseLogs ?? [],
    snoozedReminders: value.snoozedReminders ?? [],
    lifestyleReminders: value.lifestyleReminders ?? [],
    lifestyleLogs: value.lifestyleLogs ?? [],
    recoveryLogs: value.recoveryLogs ?? [],
    scanHistory: value.scanHistory ?? [],
    reportSummaries: value.reportSummaries ?? [],
    medicineInteractionResults: value.medicineInteractionResults ?? [],
    emergencyProfiles,
    settings: {
      onboarded: Boolean(value.settings?.onboarded),
      selectedProfileId,
      theme: 'dark',
      notificationPermission: value.settings?.notificationPermission ?? 'not-asked',
      notificationPrompted: Boolean(value.settings?.notificationPrompted),
      alarmSound: value.settings?.alarmSound ?? true,
      snoozeMinutes: value.settings?.snoozeMinutes ?? 10,
      reminderHistoryClearedAt: value.settings?.reminderHistoryClearedAt,
    },
  }
}

export const storageService = {
  load(): AppData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return createDefaultData()
      const parsed = JSON.parse(raw) as Partial<AppData>
      return normalizeData(parsed)
    } catch {
      return createDefaultData()
    }
  },
  save(data: AppData) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  },
  clear() {
    localStorage.removeItem(STORAGE_KEY)
  },
  exportAllData(data: AppData) {
    return JSON.stringify(data, null, 2)
  },
  importAllData(raw: string): { data?: AppData; error?: string } {
    try {
      const parsed = JSON.parse(raw) as Partial<AppData>
      if (!parsed || typeof parsed !== 'object') {
        return { error: 'Invalid backup file.' }
      }
      if (!Array.isArray(parsed.profiles) || !Array.isArray(parsed.medicines)) {
        return { error: 'Backup structure is incomplete.' }
      }
      return { data: normalizeData(parsed) }
    } catch {
      return { error: 'Could not read JSON backup file.' }
    }
  },
  mergeImportedData(current: AppData, incoming: AppData) {
    const mergedProfiles = uniqueById([...current.profiles, ...incoming.profiles])
    const merged = normalizeData({
      ...current,
      profiles: mergedProfiles,
      medicines: uniqueById([...current.medicines, ...incoming.medicines]),
      doseLogs: uniqueById([...current.doseLogs, ...incoming.doseLogs]),
      snoozedReminders: uniqueById([...current.snoozedReminders, ...incoming.snoozedReminders]),
      lifestyleReminders: uniqueById([...current.lifestyleReminders, ...incoming.lifestyleReminders]),
      lifestyleLogs: uniqueById([...current.lifestyleLogs, ...incoming.lifestyleLogs]),
      recoveryLogs: uniqueById([...current.recoveryLogs, ...incoming.recoveryLogs]),
      scanHistory: uniqueById([...current.scanHistory, ...incoming.scanHistory]),
      reportSummaries: uniqueById([...current.reportSummaries, ...incoming.reportSummaries]),
      medicineInteractionResults: uniqueById([
        ...current.medicineInteractionResults,
        ...incoming.medicineInteractionResults,
      ]),
      emergencyProfiles: [...current.emergencyProfiles, ...incoming.emergencyProfiles].reduce((acc, item) => {
        const index = acc.findIndex((existing) => existing.profileId === item.profileId)
        if (index >= 0) acc[index] = { ...acc[index], ...item }
        else acc.push(item)
        return acc
      }, [] as AppData['emergencyProfiles']),
    })
    return {
      ...merged,
      settings: {
        ...merged.settings,
        onboarded: current.settings.onboarded || merged.settings.onboarded,
        selectedProfileId: merged.profiles.some((profile) => profile.id === current.settings.selectedProfileId)
          ? current.settings.selectedProfileId
          : merged.settings.selectedProfileId,
      },
    }
  },
  replaceAllData(incoming: AppData) {
    return normalizeData(incoming)
  },
}
