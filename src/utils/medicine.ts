import type { Medicine, MedicineType } from '../types'

export const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export const medicineTypeMeta: Record<MedicineType, { label: string; visual: string; tint: string }> = {
  tablet: { label: 'Tablet', visual: '\u26AA', tint: 'from-slate-100 to-slate-300 text-slate-700' },
  capsule: { label: 'Capsule', visual: '\u{1F48A}', tint: 'from-rose-200 to-violet-300 text-rose-700' },
  syrup: { label: 'Syrup', visual: '\u{1F9F4}', tint: 'from-amber-100 to-orange-300 text-amber-800' },
  injection: { label: 'Injection', visual: '\u{1F489}', tint: 'from-cyan-100 to-blue-300 text-blue-800' },
  drops: { label: 'Drops', visual: '\u{1F4A7}', tint: 'from-sky-100 to-cyan-300 text-sky-800' },
  cream: { label: 'Cream', visual: '\u{1F9EA}', tint: 'from-emerald-100 to-teal-300 text-teal-800' },
  other: { label: 'Other', visual: '\u271A', tint: 'from-violet-100 to-indigo-300 text-indigo-800' },
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export function isLowStock(medicine: Medicine) {
  return medicine.currentStock <= medicine.lowStockLimit
}

export function isExpiring(medicine: Medicine) {
  if (!medicine.expiryDate) return false
  const expiry = new Date(medicine.expiryDate)
  const inThirtyDays = new Date()
  inThirtyDays.setDate(inThirtyDays.getDate() + 30)
  return expiry <= inThirtyDays
}

export function dateTodayName() {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date())
}

export function toast(message: string) {
  window.dispatchEvent(new CustomEvent('app-toast', { detail: message }))
}
