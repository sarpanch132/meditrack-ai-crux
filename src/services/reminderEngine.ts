import type { AlarmTarget, DoseLog, LifestyleLog, LifestyleReminder, Medicine, PatientProfile, SnoozedReminder } from '../types'
import { todayIso, upsertDoseLog } from '../utils/intelligence'

const TRIGGER_WINDOW_MS = 60 * 1000
const MISSED_AFTER_MS = 15 * 60 * 1000

export type ReminderEvaluation = {
  alarms: AlarmTarget[]
  doseLogs: DoseLog[]
  lifestyleLogs: LifestyleLog[]
  snoozedReminders: SnoozedReminder[]
}

function minutesOf(time: string) {
  const [h = '0', m = '0'] = time.split(':')
  return Number(h) * 60 + Number(m)
}

function currentDay(date: Date) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(date)
}

function logExists(logs: DoseLog[], medicineId: string, date: string, time: string) {
  return logs.some((log) => log.medicineId === medicineId && log.scheduledDate === date && log.scheduledTime === time)
}

function lifestyleLogExists(logs: LifestyleLog[], reminderId: string, date: string, time: string) {
  return logs.some((log) => log.reminderId === reminderId && log.date === date && log.scheduledTime === time)
}

function scheduledTime(date: string, time: string) {
  return new Date(`${date}T${time}:00`)
}

export function evaluateReminders({
  profile,
  medicines,
  doseLogs,
  lifestyleReminders,
  lifestyleLogs,
  snoozedReminders,
  triggeredAlarmIds,
  now = new Date(),
}: {
  profile: PatientProfile
  medicines: Medicine[]
  doseLogs: DoseLog[]
  lifestyleReminders: LifestyleReminder[]
  lifestyleLogs: LifestyleLog[]
  snoozedReminders: SnoozedReminder[]
  triggeredAlarmIds: string[]
  now?: Date
}): ReminderEvaluation {
  const date = todayIso(now)
  const day = currentDay(now)
  const alarms: AlarmTarget[] = []
  let nextDoseLogs = doseLogs
  let nextLifestyleLogs = lifestyleLogs
  let nextSnoozes = snoozedReminders

  for (const medicine of medicines.filter((item) => item.active && item.profileId === profile.id && item.days.includes(day) && item.startDate <= date && (!item.endDate || item.endDate >= date))) {
    for (const time of medicine.times) {
      const id = `medicine:${medicine.id}:${date}:${time}`
      const existing = nextDoseLogs.find((log) => log.medicineId === medicine.id && log.scheduledDate === date && log.scheduledTime === time)
      if (existing && existing.status !== 'snoozed') continue
      const scheduled = scheduledTime(date, time)
      const diff = now.getTime() - scheduled.getTime()
      if (diff >= 0 && diff <= TRIGGER_WINDOW_MS && !triggeredAlarmIds.includes(id)) {
        alarms.push({
          kind: 'medicine',
          id,
          profileId: profile.id,
          profileName: profile.name,
          medicineId: medicine.id,
          medicineName: medicine.name,
          medicineType: medicine.type,
          dosage: medicine.dosage,
          quantityPerDose: medicine.quantityPerDose,
          foodTiming: medicine.foodTiming,
          scheduledDate: date,
          scheduledTime: time,
        })
      }
      if (diff > MISSED_AFTER_MS && !logExists(nextDoseLogs, medicine.id, date, time)) {
        nextDoseLogs = upsertDoseLog(nextDoseLogs, medicine, date, time, 'missed', 'Detected by reminder engine')
      }
    }
  }

  for (const reminder of lifestyleReminders.filter((item) => item.enabled && item.profileId === profile.id && item.days.includes(day))) {
    const id = `lifestyle:${reminder.id}:${date}:${reminder.time}`
    const existing = nextLifestyleLogs.find((log) => log.reminderId === reminder.id && log.date === date && log.scheduledTime === reminder.time)
    if (existing && existing.status !== 'snoozed') continue
    const diff = now.getTime() - scheduledTime(date, reminder.time).getTime()
    if (diff >= 0 && diff <= TRIGGER_WINDOW_MS && !triggeredAlarmIds.includes(id)) {
      alarms.push({
        kind: 'lifestyle',
        id,
        profileId: profile.id,
        profileName: profile.name,
        reminderId: reminder.id,
        title: reminder.title,
        category: reminder.category,
        scheduledDate: date,
        scheduledTime: reminder.time,
      })
    }
    if (diff > MISSED_AFTER_MS && !lifestyleLogExists(nextLifestyleLogs, reminder.id, date, reminder.time)) {
      nextLifestyleLogs = [
        ...nextLifestyleLogs,
        { id: `life_log_${Date.now()}_${reminder.id}`, profileId: profile.id, reminderId: reminder.id, date, scheduledTime: reminder.time, status: 'missed', createdAt: new Date().toISOString() },
      ]
    }
  }

  for (const snooze of snoozedReminders) {
    if (new Date(snooze.snoozeUntil).getTime() > now.getTime()) continue
    if (snooze.profileId !== profile.id) continue
    const id = `snooze:${snooze.id}`
    if (triggeredAlarmIds.includes(id)) continue
    const medicine = medicines.find((item) => item.id === snooze.medicineId)
    const lifestyle = lifestyleReminders.find((item) => item.id === snooze.lifestyleReminderId)
    if (medicine) {
      alarms.push({
        kind: 'medicine',
        id,
        profileId: profile.id,
        profileName: profile.name,
        medicineId: medicine.id,
        medicineName: medicine.name,
        medicineType: medicine.type,
        dosage: medicine.dosage,
        quantityPerDose: medicine.quantityPerDose,
        foodTiming: medicine.foodTiming,
        scheduledDate: snooze.scheduledDate,
        scheduledTime: snooze.originalScheduledTime,
        snoozed: true,
      })
      nextSnoozes = nextSnoozes.filter((item) => item.id !== snooze.id)
    }
    if (lifestyle) {
      alarms.push({
        kind: 'lifestyle',
        id,
        profileId: profile.id,
        profileName: profile.name,
        reminderId: lifestyle.id,
        title: lifestyle.title,
        category: lifestyle.category,
        scheduledDate: snooze.scheduledDate,
        scheduledTime: snooze.originalScheduledTime,
        snoozed: true,
      })
      nextSnoozes = nextSnoozes.filter((item) => item.id !== snooze.id)
    }
  }

  return { alarms, doseLogs: nextDoseLogs, lifestyleLogs: nextLifestyleLogs, snoozedReminders: nextSnoozes }
}

export function isDueNow(time: string, now = new Date()) {
  const current = now.getHours() * 60 + now.getMinutes()
  const target = minutesOf(time)
  return current - target >= 0 && current - target <= 1
}
