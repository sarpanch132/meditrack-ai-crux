import type { Medicine, MedicineInteractionResult, PatientProfile, ReportSummary } from '../types'
import { apiUrl } from './apiBase'

type ApiError = { error?: string }

async function parseJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => ({}))) as T & ApiError
  if (!response.ok) {
    throw new Error((payload as ApiError).error || 'AI analysis failed. Please try again.')
  }
  return payload
}

export async function getOpenAiStatus() {
  const response = await fetch(apiUrl('/api/openai/status'))
  const payload = await parseJson<{ configured: boolean }>(response)
  return payload.configured
}

export async function analyzeReportSummary(input: {
  id: string
  profileId: string
  reportType?: string
  fileName?: string
  extractedText: string
  profile: Pick<PatientProfile, 'age' | 'gender' | 'mainCondition'>
  currentMedicines: string[]
  createdAt: string
}) {
  const response = await fetch(apiUrl('/api/openai/report-summary'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  const payload = await parseJson<{ summary: ReportSummary }>(response)
  return payload.summary
}

export async function checkMedicineInteraction(input: {
  id: string
  profileId: string
  medicineId?: string
  newMedicine: Pick<Medicine, 'name' | 'dosage' | 'type' | 'foodTiming'>
  activeMedicines: Array<Pick<Medicine, 'id' | 'name' | 'dosage' | 'type' | 'foodTiming'>>
  allergies?: string
  existingConditions?: string
  createdAt: string
}) {
  const response = await fetch(apiUrl('/api/openai/medicine-interaction'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  const payload = await parseJson<{ result: MedicineInteractionResult }>(response)
  return payload.result
}
