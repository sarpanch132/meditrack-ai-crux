import type { AdherenceStats, DoseLog, DoseStatus, ExpiryStatus, Medicine, StockPrediction } from '../types'
import { uid } from './medicine'

const DAY_MS = 24 * 60 * 60 * 1000
const MISSED_AFTER_MS = 15 * 60 * 1000

export function todayIso(date = new Date()) {
  return date.toISOString().slice(0, 10)
}

export function formatFriendlyDate(iso: string | null) {
  if (!iso) return 'Not available'
  return new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short' }).format(new Date(`${iso}T12:00:00`))
}

export function parseDoseQuantity(quantity: string | number | undefined) {
  if (typeof quantity === 'number') return Number.isFinite(quantity) && quantity > 0 ? quantity : 1
  const parsed = Number.parseFloat(String(quantity ?? '').replace(/[^\d.]/g, ''))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1
}

export function calculateStockPrediction(medicine: Medicine): StockPrediction {
  const quantity = parseDoseQuantity(medicine.quantityPerDose)
  const weeklyDoses = medicine.times.length * medicine.days.length
  const averageDosesPerDay = weeklyDoses / 7
  const dailyUsage = averageDosesPerDay * quantity
  const isLowStock = medicine.currentStock <= medicine.lowStockLimit

  if (medicine.currentStock <= 0) {
    return {
      medicineId: medicine.id,
      currentStock: medicine.currentStock,
      dailyUsage,
      averageDosesPerDay,
      daysLeft: 0,
      expectedFinishDate: todayIso(),
      refillRecommendedDate: todayIso(),
      isLowStock: true,
      lowStockMessage: 'Out of stock',
    }
  }

  if (!dailyUsage) {
    return {
      medicineId: medicine.id,
      currentStock: medicine.currentStock,
      dailyUsage,
      averageDosesPerDay,
      daysLeft: null,
      expectedFinishDate: null,
      refillRecommendedDate: null,
      isLowStock,
      lowStockMessage: 'No usage schedule',
    }
  }

  const daysLeft = Math.max(0, Math.floor(medicine.currentStock / dailyUsage))
  const expected = new Date()
  expected.setDate(expected.getDate() + daysLeft)
  const refill = new Date(expected)
  refill.setDate(refill.getDate() - 2)

  return {
    medicineId: medicine.id,
    currentStock: medicine.currentStock,
    dailyUsage,
    averageDosesPerDay,
    daysLeft,
    expectedFinishDate: todayIso(expected),
    refillRecommendedDate: todayIso(refill),
    isLowStock,
    lowStockMessage: isLowStock
      ? `Only ${medicine.currentStock} ${medicine.type === 'capsule' ? 'capsules' : 'doses'} left.`
      : `${medicine.name} may finish in ${daysLeft} days.`,
  }
}

export function getExpiryStatus(expiryDate?: string): { status: ExpiryStatus; label: string; tone: string; safety?: string; daysUntil: number | null } {
  if (!expiryDate) return { status: 'unknown', label: 'Expiry unknown', tone: 'bg-slate-100 text-slate-600', daysUntil: null }
  const today = new Date(`${todayIso()}T00:00:00`)
  const expiry = new Date(`${expiryDate}T00:00:00`)
  const daysUntil = Math.ceil((expiry.getTime() - today.getTime()) / DAY_MS)
  if (daysUntil < 0) {
    return {
      status: 'expired',
      label: 'Expired',
      tone: 'bg-red-100 text-red-700',
      daysUntil,
      safety: 'This medicine is expired. Do not use expired medicine without checking with a pharmacist or doctor.',
    }
  }
  if (daysUntil <= 7) return { status: 'expiring_7_days', label: `Expires in ${daysUntil} days`, tone: 'bg-orange-100 text-orange-700', daysUntil }
  if (daysUntil <= 30) return { status: 'expiring_30_days', label: `Expires in ${daysUntil} days`, tone: 'bg-yellow-100 text-yellow-700', daysUntil }
  return { status: 'safe', label: 'Expiry safe', tone: 'bg-emerald-100 text-emerald-700', daysUntil }
}

export function scheduledDosesForDate(medicines: Medicine[], date = new Date()) {
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(date)
  const iso = todayIso(date)
  return medicines
    .filter((medicine) => medicine.active && medicine.days.includes(day) && medicine.startDate <= iso && (!medicine.endDate || medicine.endDate >= iso))
    .flatMap((medicine) => medicine.times.map((time) => ({ medicine, date: iso, time })))
    .sort((a, b) => a.time.localeCompare(b.time))
}

export function upsertDoseLog(logs: DoseLog[], medicine: Medicine, scheduledDate: string, scheduledTime: string, status: DoseStatus, notes?: string, stockDelta?: number) {
  const existing = logs.find(
    (log) => log.medicineId === medicine.id && log.scheduledDate === scheduledDate && log.scheduledTime === scheduledTime,
  )
  const actualTime = status === 'taken' ? new Date().toTimeString().slice(0, 5) : undefined
  if (existing) {
    return logs.map((log) =>
      log.id === existing.id
        ? { ...log, medicineName: medicine.name, status, actualTime, notes, stockDelta: status === 'taken' ? stockDelta ?? log.stockDelta : undefined, createdAt: log.createdAt }
        : log,
    )
  }
  return [
    ...logs,
    {
      id: uid('dose'),
      profileId: medicine.profileId,
      medicineId: medicine.id,
      medicineName: medicine.name,
      scheduledDate,
      scheduledTime,
      actualTime,
      status,
      notes,
      stockDelta: status === 'taken' ? stockDelta : undefined,
      createdAt: new Date().toISOString(),
    },
  ]
}

export function detectMissedDoses(medicines: Medicine[], logs: DoseLog[]) {
  const now = new Date()
  let nextLogs = logs
  for (const dose of scheduledDosesForDate(medicines, now)) {
    const scheduled = new Date(`${dose.date}T${dose.time}`)
    const already = nextLogs.some(
      (log) => log.medicineId === dose.medicine.id && log.scheduledDate === dose.date && log.scheduledTime === dose.time,
    )
    if (!already && now.getTime() - scheduled.getTime() > MISSED_AFTER_MS) {
      nextLogs = upsertDoseLog(nextLogs, dose.medicine, dose.date, dose.time, 'missed', 'Detected while dashboard was open')
    }
  }
  return nextLogs
}

export function calculateAdherence(profileId: string, medicines: Medicine[], logs: DoseLog[], rangeDays = 7, medicineId?: string): AdherenceStats {
  const start = new Date()
  start.setDate(start.getDate() - (rangeDays - 1))
  const scheduled = Array.from({ length: rangeDays }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return scheduledDosesForDate(
      medicines.filter((medicine) => medicine.profileId === profileId && (!medicineId || medicine.id === medicineId)),
      date,
    )
  }).flat()

  const relevantLogs = logs.filter((log) => log.profileId === profileId && (!medicineId || log.medicineId === medicineId))
  const logFor = (medicine: Medicine, date: string, time: string) =>
    relevantLogs.find((log) => log.medicineId === medicine.id && log.scheduledDate === date && log.scheduledTime === time)
  const totalTaken = scheduled.filter((dose) => logFor(dose.medicine, dose.date, dose.time)?.status === 'taken').length
  const totalSkipped = scheduled.filter((dose) => logFor(dose.medicine, dose.date, dose.time)?.status === 'skipped').length
  const totalMissed = scheduled.filter((dose) => logFor(dose.medicine, dose.date, dose.time)?.status === 'missed').length
  const totalScheduled = scheduled.length
  const adherencePercentage = totalScheduled ? Math.round((totalTaken / totalScheduled) * 100) : 0
  const streaks = calculateStreaks(profileId, medicines, logs)
  const badges = [
    streaks.currentStreak >= 3 ? '3 Day Streak' : '',
    streaks.currentStreak >= 7 ? '7 Day Consistency' : '',
    streaks.currentStreak >= 30 ? '30 Day Champion' : '',
    totalScheduled > 0 && totalMissed === 0 ? 'No Missed Dose Week' : '',
    adherencePercentage >= 80 ? 'Recovery Warrior' : '',
  ].filter(Boolean)

  return { profileId, totalScheduled, totalTaken, totalSkipped, totalMissed, adherencePercentage, currentStreak: streaks.currentStreak, bestStreak: streaks.bestStreak, badges }
}

function calculateStreaks(profileId: string, medicines: Medicine[], logs: DoseLog[]) {
  let currentStreak = 0
  let bestStreak = 0
  let activeRun = 0
  for (let offset = 29; offset >= 0; offset -= 1) {
    const date = new Date()
    date.setDate(date.getDate() - offset)
    const doses = scheduledDosesForDate(medicines.filter((medicine) => medicine.profileId === profileId), date)
    const dayLogs = logs.filter((log) => log.profileId === profileId && log.scheduledDate === todayIso(date))
    const taken = doses.filter((dose) => dayLogs.some((log) => log.medicineId === dose.medicine.id && log.scheduledTime === dose.time && log.status === 'taken')).length
    const missed = dayLogs.some((log) => log.status === 'missed')
    const successful = doses.length === 0 ? false : taken / doses.length >= 0.8 && !missed
    activeRun = successful ? activeRun + 1 : 0
    bestStreak = Math.max(bestStreak, activeRun)
    if (offset === 0) currentStreak = activeRun
  }
  return { currentStreak, bestStreak }
}
