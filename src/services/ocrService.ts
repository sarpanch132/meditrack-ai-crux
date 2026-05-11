import Tesseract from 'tesseract.js'
import type { OCRResult, ScanType, ScannedMedicineCandidate } from '../types'
import { uid } from '../utils/medicine'

const BILL_NOISE = [
  'total',
  'subtotal',
  'gst',
  'invoice',
  'amount',
  'price',
  'discount',
  'tax',
  'phone',
  'address',
  'bill no',
  'invoice no',
  'cash',
  'upi',
  'grand total',
]

const MED_WORDS = /(tablet|tab|capsule|cap|syrup|suspension|injection|inj|drops|cream|ointment|mg|ml)\b/i
const DOSAGE_REGEX = /\b\d+(?:\.\d+)?\s?(?:mg|ml|mcg|g)\b/i
const QUANTITY_REGEXES = [
  /(?:qty|quantity)\s*[:-]?\s*(\d{1,4})/i,
  /strip\s*of\s*(\d{1,4})/i,
  /(\d{1,4})\s*(?:tablets?|tabs?|capsules?|caps?|bottles?|vials?|strips?)/i,
]
const EXPIRY_REGEXES = [
  /(?:exp|expiry|expires?)\s*[:-]?\s*(\d{1,2})[/-](\d{2,4})/i,
  /(?:exp|expiry|expires?)\s*[:-]?\s*(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/i,
]
const BATCH_REGEX = /(?:batch(?:\s*no)?|b\.?\s*no|bn)\s*[:#-]?\s*([a-z0-9/-]+)/i

function normalizeLine(line: string) {
  return line
    .replace(/\s+/g, ' ')
    .replace(/[|]/g, ' ')
    .replace(/[^\w\s./()%-]/g, ' ')
    .trim()
}

function isBillNoise(line: string) {
  const lower = line.toLowerCase()
  return BILL_NOISE.some((word) => lower.includes(word))
}

function inferType(line: string): ScannedMedicineCandidate['type'] {
  const lower = line.toLowerCase()
  if (lower.includes('capsule') || lower.includes(' cap ')) return 'capsule'
  if (lower.includes('tablet') || lower.includes(' tab ')) return 'tablet'
  if (lower.includes('syrup') || lower.includes('suspension')) return 'syrup'
  if (lower.includes('injection') || lower.includes('inj')) return 'injection'
  if (lower.includes('drops')) return 'drops'
  if (lower.includes('cream') || lower.includes('ointment')) return 'cream'
  return 'other'
}

function parseExpiry(line: string): string | undefined {
  for (const regex of EXPIRY_REGEXES) {
    const match = line.match(regex)
    if (!match) continue
    if (match.length >= 4) {
      const day = Number(match[1])
      const month = Number(match[2])
      const year = normalizeYear(match[3])
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      }
    }
    const month = Number(match[1])
    const year = normalizeYear(match[2])
    if (month >= 1 && month <= 12) {
      return `${year}-${String(month).padStart(2, '0')}-01`
    }
  }
  return undefined
}

function normalizeYear(raw: string) {
  const value = Number(raw)
  if (raw.length === 2) return value >= 70 ? 1900 + value : 2000 + value
  return value
}

function parseQuantity(line: string): number | undefined {
  for (const regex of QUANTITY_REGEXES) {
    const match = line.match(regex)
    const qty = Number(match?.[1])
    if (Number.isFinite(qty) && qty > 0) return qty
  }
  return undefined
}

function cleanupName(line: string) {
  return line
    .replace(/\b(?:qty|quantity|strip|tablets?|capsules?|bottles?|vials?|mrp|rs|inr|batch|exp|expiry|mfg)\b.*$/i, '')
    .replace(/\b\d+(?:\.\d+)?\s?(?:mg|ml|mcg|g)\b/gi, '')
    .replace(/\b\d{1,2}[/-]\d{2,4}\b/g, '')
    .replace(/\b\d+(?:\.\d{1,2})?\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

function parseLine(line: string): ScannedMedicineCandidate | null {
  const normalized = normalizeLine(line)
  if (!normalized) return null
  if (isBillNoise(normalized)) return null
  if (!MED_WORDS.test(normalized) && !DOSAGE_REGEX.test(normalized)) return null

  const dosage = normalized.match(DOSAGE_REGEX)?.[0]
  const name = cleanupName(normalized)
  if (!name) return null

  return {
    id: uid('scan_med'),
    name,
    type: inferType(normalized),
    dosage,
    quantity: parseQuantity(normalized),
    expiryDate: parseExpiry(normalized),
    batchNumber: normalized.match(BATCH_REGEX)?.[1],
    confidence: undefined,
    sourceLine: normalized,
  }
}

function dedupeCandidates(items: ScannedMedicineCandidate[]) {
  const map = new Map<string, ScannedMedicineCandidate>()
  for (const item of items) {
    const key = `${item.name.toLowerCase()}::${item.dosage ?? ''}`
    if (!map.has(key)) map.set(key, item)
  }
  return Array.from(map.values())
}

export function detectMedicineCandidates(extractedText: string): ScannedMedicineCandidate[] {
  const lines = extractedText
    .split(/\r?\n/)
    .map((line) => normalizeLine(line))
    .filter(Boolean)

  const candidates: ScannedMedicineCandidate[] = []
  for (const line of lines) {
    const candidate = parseLine(line)
    if (candidate) candidates.push(candidate)
  }
  return dedupeCandidates(candidates)
}

export function parseMedicineText(extractedText: string): ScannedMedicineCandidate[] {
  const all = detectMedicineCandidates(extractedText)
  return all.slice(0, 4)
}

export function parseBillText(extractedText: string): ScannedMedicineCandidate[] {
  return detectMedicineCandidates(extractedText)
}

export async function extractTextFromImage(
  file: File | Blob | string,
  scanType: ScanType = 'other',
  onProgress?: (progressPercent: number, status: string) => void,
): Promise<OCRResult> {
  const worker = await Tesseract.createWorker('eng', 1, {
    logger: (message) => {
      if (typeof message.progress === 'number') {
        onProgress?.(Math.round(message.progress * 100), message.status ?? 'processing')
      }
    },
  })

  try {
    const { data } = await worker.recognize(file)
    const rawText = data.text ?? ''
    const candidates =
      scanType === 'bill'
        ? parseBillText(rawText)
        : scanType === 'medicine_strip' || scanType === 'medicine_box'
          ? parseMedicineText(rawText)
          : detectMedicineCandidates(rawText)

    return {
      rawText,
      confidence: data.confidence,
      detectedMedicines: candidates.map((item) => ({
        ...item,
        confidence: data.confidence,
      })),
      createdAt: new Date().toISOString(),
    }
  } finally {
    await worker.terminate()
  }
}
