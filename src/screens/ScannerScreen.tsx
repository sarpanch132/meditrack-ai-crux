import { useMemo, useState, type ReactNode } from 'react'
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Droplets,
  FileImage,
  FlaskConical,
  Plus,
  ScanLine,
  Syringe,
  Trash2,
  Upload,
} from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { GradientButton } from '../components/GradientButton'
import { extractTextFromImage } from '../services/ocrService'
import type { FoodTiming, Medicine, MedicineType, PatientProfile, ScanHistory, ScanType, ScannedMedicineCandidate } from '../types'
import { compressImageIfNeeded, createImagePreview, validateImageFile } from '../utils/imageUtils'
import { todayIso } from '../utils/intelligence'
import { medicineTypeMeta, toast, uid, weekDays } from '../utils/medicine'

type ScannerScreenProps = {
  activeProfile: PatientProfile
  history: ScanHistory[]
  onSaveFromScan: (medicines: Medicine[], history: ScanHistory) => void
  onDeleteHistory: (id: string) => void
  onGoMedicines: () => void
}

type CandidateDraft = {
  id: string
  selected: boolean
  name: string
  type: MedicineType
  dosage: string
  currentStock: number
  quantityPerDose: string
  lowStockLimit: number
  expiryDate: string
  batchNumber: string
  condition: string
  times: string[]
  days: string[]
  foodTiming: FoodTiming
  notes: string
  sourceLine?: string
}

const scanTypeChoices: Array<{ value: ScanType; label: string; icon: ReactNode }> = [
  { value: 'medicine_strip', label: 'Medicine Strip', icon: <ScanLine size={16} /> },
  { value: 'medicine_box', label: 'Medicine Box', icon: <FileImage size={16} /> },
  { value: 'bill', label: 'Pharmacy Bill', icon: <ClipboardList size={16} /> },
  { value: 'prescription', label: 'Prescription', icon: <FlaskConical size={16} /> },
  { value: 'other', label: 'Other', icon: <Upload size={16} /> },
]

const foodTimings: FoodTiming[] = ['before food', 'after food', 'with food', 'not specified']

function toDraft(candidate?: ScannedMedicineCandidate): CandidateDraft {
  return {
    id: candidate?.id ?? uid('scan_candidate'),
    selected: true,
    name: candidate?.name ?? '',
    type: candidate?.type ?? 'other',
    dosage: candidate?.dosage ?? '',
    currentStock: candidate?.quantity ?? 10,
    quantityPerDose: '1',
    lowStockLimit: 5,
    expiryDate: candidate?.expiryDate ?? '',
    batchNumber: candidate?.batchNumber ?? '',
    condition: '',
    times: [],
    days: [...weekDays],
    foodTiming: 'not specified',
    notes: '',
    sourceLine: candidate?.sourceLine,
  }
}

function parseStock(value: string) {
  const numeric = Number.parseInt(value, 10)
  return Number.isFinite(numeric) ? Math.max(0, numeric) : 0
}

export function ScannerScreen({ activeProfile, history, onSaveFromScan, onDeleteHistory, onGoMedicines }: ScannerScreenProps) {
  const [scanType, setScanType] = useState<ScanType>('medicine_strip')
  const [file, setFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState('')
  const [compressedFile, setCompressedFile] = useState<File | null>(null)
  const [warning, setWarning] = useState('')
  const [error, setError] = useState('')
  const [ocrProgress, setOcrProgress] = useState(0)
  const [ocrStatus, setOcrStatus] = useState('')
  const [processing, setProcessing] = useState(false)
  const [rawText, setRawText] = useState('')
  const [rawExpanded, setRawExpanded] = useState(false)
  const [detectedDrafts, setDetectedDrafts] = useState<CandidateDraft[]>([])
  const [timeInputById, setTimeInputById] = useState<Record<string, string>>({})
  const [historyExpandedId, setHistoryExpandedId] = useState<string | null>(null)

  const profileHistory = useMemo(
    () =>
      history
        .filter((item) => item.profileId === activeProfile.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [activeProfile.id, history],
  )

  async function loadFile(nextFile: File | null) {
    setError('')
    setWarning('')
    setRawText('')
    setDetectedDrafts([])
    setRawExpanded(false)
    setOcrProgress(0)
    setOcrStatus('')
    setCompressedFile(null)
    if (!nextFile) {
      setFile(null)
      setImagePreview('')
      return
    }
    const check = validateImageFile(nextFile)
    if (!check.valid) {
      setError(check.error ?? 'Please select an image.')
      setFile(null)
      setImagePreview('')
      return
    }
    setWarning(check.warning ?? '')
    setFile(nextFile)
    setImagePreview(await createImagePreview(nextFile))
  }

  async function runOcr() {
    if (!file) {
      setError('Please choose an image first.')
      return
    }
    setProcessing(true)
    setError('')
    setWarning((current) => current)
    try {
      const optimized = await compressImageIfNeeded(file)
      setCompressedFile(optimized)
      const result = await extractTextFromImage(optimized, scanType, (progress, status) => {
        setOcrProgress(progress)
        setOcrStatus(status)
      })
      setRawText(result.rawText)
      setDetectedDrafts(result.detectedMedicines.map((candidate) => toDraft(candidate)))
      if (!result.detectedMedicines.length) {
        toast('No medicine found. You can add it manually.')
      } else {
        toast('OCR complete. Please review before saving.')
      }
      if ((result.confidence ?? 100) < 35) {
        setWarning('Could not detect medicine clearly. Try better lighting.')
      }
    } catch {
      setError('OCR failed. Please review the image and try again.')
    } finally {
      setProcessing(false)
    }
  }

  function updateDraft(id: string, update: Partial<CandidateDraft>) {
    setDetectedDrafts((current) => current.map((item) => (item.id === id ? { ...item, ...update } : item)))
  }

  function toggleDay(id: string, day: string) {
    setDetectedDrafts((current) =>
      current.map((item) => {
        if (item.id !== id) return item
        const exists = item.days.includes(day)
        return { ...item, days: exists ? item.days.filter((saved) => saved !== day) : [...item.days, day] }
      }),
    )
  }

  function addTime(id: string) {
    const value = (timeInputById[id] ?? '').trim()
    if (!value) return
    setDetectedDrafts((current) =>
      current.map((item) =>
        item.id !== id || item.times.includes(value) ? item : { ...item, times: [...item.times, value].sort() },
      ),
    )
    setTimeInputById((current) => ({ ...current, [id]: '' }))
  }

  function removeTime(id: string, value: string) {
    setDetectedDrafts((current) =>
      current.map((item) => (item.id === id ? { ...item, times: item.times.filter((time) => time !== value) } : item)),
    )
  }

  function addManualCandidate() {
    setDetectedDrafts((current) => [...current, toDraft()])
  }

  function validateCandidate(draft: CandidateDraft) {
    if (!draft.name.trim()) return 'Medicine name required'
    if (!draft.times.length) return 'Please add medicine time before saving.'
    if (!draft.days.length) return 'At least one day is required.'
    if (draft.currentStock < 0) return 'Stock cannot be negative.'
    if (draft.lowStockLimit < 0) return 'Low stock limit cannot be negative.'
    return ''
  }

  function saveSelectedMedicines() {
    const selected = detectedDrafts.filter((item) => item.selected)
    if (!selected.length) {
      setError('Please select at least one medicine to save.')
      return
    }
    const errors = selected.map(validateCandidate).filter(Boolean)
    if (errors.length) {
      setError(errors[0] ?? 'Please review selected medicines.')
      return
    }
    const now = new Date().toISOString()
    const medicines = selected.map<Medicine>((draft) => ({
      id: uid('medicine'),
      profileId: activeProfile.id,
      name: draft.name.trim(),
      type: draft.type || 'other',
      dosage: draft.dosage.trim(),
      quantityPerDose: draft.quantityPerDose.trim() || '1',
      times: draft.times,
      days: draft.days,
      startDate: todayIso(),
      endDate: '',
      foodTiming: draft.foodTiming,
      condition: draft.condition.trim(),
      notes: draft.notes.trim(),
      currentStock: Math.max(0, draft.currentStock),
      lowStockLimit: Math.max(0, draft.lowStockLimit),
      expiryDate: draft.expiryDate || todayIso(),
      batchNumber: draft.batchNumber.trim(),
      doctorName: '',
      doctorPhone: '',
      active: true,
      createdAt: now,
      updatedAt: now,
    }))

    const historyEntry: ScanHistory = {
      id: uid('scan'),
      profileId: activeProfile.id,
      imageName: compressedFile?.name ?? file?.name,
      scanType,
      rawText,
      detectedCount: detectedDrafts.length,
      savedMedicineIds: medicines.map((item) => item.id),
      createdAt: now,
    }

    onSaveFromScan(medicines, historyEntry)
    toast(`${medicines.length} medicines added from scan.`)
    onGoMedicines()
  }

  return (
    <div className="space-y-5">
      <header className="rounded-[2rem] border border-white/10 bg-white/10 p-4">
        <div className="flex items-center gap-3">
          <div className="scanner-beam scanner-frame grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-cyan-400 text-white shadow-lg">
            <ScanLine size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-black">Smart Scanner</h1>
            <p className="text-sm text-slate-300">Scan medicine strip, box, prescription, or pharmacy bill.</p>
          </div>
        </div>
        <p className="mt-3 text-xs font-semibold text-slate-300">
          Images are processed on your device in this version. Review all extracted details before saving.
        </p>
      </header>

      <section className="space-y-3 rounded-[2rem] bg-white/95 p-4 text-slate-950 shadow-xl">
        <h2 className="text-lg font-black">Select scan type</h2>
        <div className="grid grid-cols-2 gap-2">
          {scanTypeChoices.map((choice) => (
            <button
              key={choice.value}
              onClick={() => setScanType(choice.value)}
              className={`pressable flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-bold ${
                scanType === choice.value ? 'border-violet-500 bg-violet-50 text-violet-700' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {choice.icon}
              {choice.label}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-[2rem] border border-white/10 bg-white/10 p-4">
        <div className="scanner-frame rounded-[1.5rem] border border-cyan-300/40 bg-white/95 p-4 text-slate-950">
          <p className="text-sm font-bold text-slate-500">Upload or capture image</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="pressable flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-600 px-3 py-3 text-sm font-black text-white">
              <Upload size={16} /> Gallery
              <input type="file" accept="image/*" className="hidden" onChange={(event) => void loadFile(event.target.files?.[0] ?? null)} />
            </label>
            <label className="pressable flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-cyan-500 px-3 py-3 text-sm font-black text-white">
              <Camera size={16} /> Camera
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(event) => void loadFile(event.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          {imagePreview ? (
            <img src={imagePreview} alt="Selected scan preview" className="mt-3 h-48 w-full rounded-2xl border border-slate-200 object-cover" />
          ) : (
            <div className="mt-3 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm font-semibold text-slate-500">
              Choose a clear medicine or bill image with good lighting.
            </div>
          )}
          <GradientButton onClick={() => void runOcr()} disabled={!file || processing} className="mt-3 w-full">
            {processing ? 'Scanning...' : 'Start OCR Scan'}
          </GradientButton>
          {warning && <p className="mt-2 text-xs font-bold text-amber-700">{warning}</p>}
          {error && <p className="mt-2 text-xs font-bold text-red-600">{error}</p>}
          {processing && (
            <div className="mt-3">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-400 transition-all duration-300"
                  style={{ width: `${ocrProgress}%` }}
                />
              </div>
              <p className="mt-2 text-xs font-bold text-slate-600">
                OCR progress {ocrProgress}% {ocrStatus ? `- ${ocrStatus}` : ''}
              </p>
            </div>
          )}
        </div>
      </section>

      {rawText && (
        <section className="rounded-[2rem] bg-white/95 p-4 text-slate-950 shadow-xl">
          <button
            onClick={() => setRawExpanded((current) => !current)}
            className="flex w-full items-center justify-between text-left"
          >
            <h2 className="text-lg font-black">Extracted Text Preview</h2>
            {rawExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
          {rawExpanded && (
            <pre className="mt-3 max-h-48 overflow-auto rounded-2xl bg-slate-900 p-3 text-xs leading-5 text-cyan-100">
              {rawText}
            </pre>
          )}
          <p className="mt-3 text-xs font-semibold text-slate-500">OCR may make mistakes. Please review before saving.</p>
        </section>
      )}

      <section className="space-y-3 rounded-[2rem] bg-white/95 p-4 text-slate-950 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black">Review detected medicines</h2>
          <button onClick={addManualCandidate} className="pressable flex items-center gap-1 rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700">
            <Plus size={14} /> Add manual
          </button>
        </div>
        {detectedDrafts.length ? (
          <div className="space-y-3">
            {detectedDrafts.map((draft) => (
              <article key={draft.id} className="rounded-[1.5rem] border border-slate-200 bg-white p-3 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-sm font-bold">
                    <input
                      type="checkbox"
                      checked={draft.selected}
                      onChange={(event) => updateDraft(draft.id, { selected: event.target.checked })}
                    />
                    Include this medicine
                  </label>
                  <button onClick={() => setDetectedDrafts((current) => current.filter((item) => item.id !== draft.id))} className="rounded-full bg-rose-100 p-2 text-rose-700">
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <label className="col-span-2">
                    <span className="label">Medicine name</span>
                    <input className="input" value={draft.name} onChange={(event) => updateDraft(draft.id, { name: event.target.value })} />
                  </label>
                  <label>
                    <span className="label">Type</span>
                    <select className="input" value={draft.type} onChange={(event) => updateDraft(draft.id, { type: event.target.value as MedicineType })}>
                      {Object.keys(medicineTypeMeta).map((type) => (
                        <option key={type} value={type}>
                          {medicineTypeMeta[type as MedicineType].label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="label">Dosage</span>
                    <input className="input" value={draft.dosage} onChange={(event) => updateDraft(draft.id, { dosage: event.target.value })} />
                  </label>
                  <label>
                    <span className="label">Current stock</span>
                    <input
                      className="input"
                      type="number"
                      min={0}
                      value={draft.currentStock}
                      onChange={(event) => updateDraft(draft.id, { currentStock: parseStock(event.target.value) })}
                    />
                  </label>
                  <label>
                    <span className="label">Qty per dose</span>
                    <input className="input" value={draft.quantityPerDose} onChange={(event) => updateDraft(draft.id, { quantityPerDose: event.target.value })} />
                  </label>
                  <label>
                    <span className="label">Low stock limit</span>
                    <input
                      className="input"
                      type="number"
                      min={0}
                      value={draft.lowStockLimit}
                      onChange={(event) => updateDraft(draft.id, { lowStockLimit: parseStock(event.target.value) })}
                    />
                  </label>
                  <label>
                    <span className="label">Expiry date</span>
                    <input className="input" type="date" value={draft.expiryDate} onChange={(event) => updateDraft(draft.id, { expiryDate: event.target.value })} />
                  </label>
                  <label className="col-span-2">
                    <span className="label">Batch number</span>
                    <input className="input" value={draft.batchNumber} onChange={(event) => updateDraft(draft.id, { batchNumber: event.target.value })} />
                  </label>
                  <label>
                    <span className="label">Condition</span>
                    <input className="input" value={draft.condition} onChange={(event) => updateDraft(draft.id, { condition: event.target.value })} />
                  </label>
                  <label>
                    <span className="label">Food timing</span>
                    <select className="input" value={draft.foodTiming} onChange={(event) => updateDraft(draft.id, { foodTiming: event.target.value as FoodTiming })}>
                      {foodTimings.map((timing) => (
                        <option key={timing} value={timing}>
                          {timing}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="col-span-2">
                    <span className="label">Times</span>
                    <div className="flex gap-2">
                      <input
                        className="input"
                        type="time"
                        value={timeInputById[draft.id] ?? ''}
                        onChange={(event) => setTimeInputById((current) => ({ ...current, [draft.id]: event.target.value }))}
                      />
                      <button onClick={() => addTime(draft.id)} className="rounded-2xl bg-violet-600 px-3 text-sm font-black text-white">
                        Add
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {draft.times.map((time) => (
                        <button key={time} onClick={() => removeTime(draft.id, time)} className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700">
                          {time} x
                        </button>
                      ))}
                    </div>
                  </label>
                  <div className="col-span-2">
                    <span className="label">Days</span>
                    <div className="flex flex-wrap gap-2">
                      {weekDays.map((day) => (
                        <button
                          key={day}
                          onClick={() => toggleDay(draft.id, day)}
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            draft.days.includes(day) ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {day.slice(0, 3)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="col-span-2">
                    <span className="label">Notes</span>
                    <textarea className="input min-h-20 resize-none" value={draft.notes} onChange={(event) => updateDraft(draft.id, { notes: event.target.value })} />
                  </label>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState title="No medicine detected yet" body="No medicine found. You can add it manually." action={<GradientButton onClick={addManualCandidate}>Add Manual Medicine</GradientButton>} />
        )}
        <GradientButton onClick={saveSelectedMedicines} className="w-full">
          <Check size={16} /> Save Selected Medicines
        </GradientButton>
      </section>

      <section className="space-y-3 rounded-[2rem] border border-white/10 bg-white/10 p-4">
        <h2 className="text-lg font-black">Scan history</h2>
        {profileHistory.length ? (
          profileHistory.map((item) => (
            <article key={item.id} className="rounded-[1.5rem] bg-white/95 p-3 text-slate-950 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-black">{scanTypeChoices.find((choice) => choice.value === item.scanType)?.label ?? 'Scan'}</h3>
                  <p className="text-xs text-slate-500">
                    {new Date(item.createdAt).toLocaleString()} - detected {item.detectedCount}, saved {item.savedMedicineIds.length}
                  </p>
                  {item.imageName && <p className="text-xs text-slate-400">{item.imageName}</p>}
                </div>
                <button onClick={() => onDeleteHistory(item.id)} className="rounded-full bg-rose-100 p-2 text-rose-700">
                  <Trash2 size={14} />
                </button>
              </div>
              <button
                onClick={() => setHistoryExpandedId((current) => (current === item.id ? null : item.id))}
                className="mt-2 text-xs font-bold text-violet-700"
              >
                {historyExpandedId === item.id ? 'Hide extracted text' : 'View extracted text'}
              </button>
              {historyExpandedId === item.id && (
                <pre className="mt-2 max-h-40 overflow-auto rounded-xl bg-slate-900 p-3 text-xs text-cyan-100">{item.rawText || 'No text captured.'}</pre>
              )}
            </article>
          ))
        ) : (
          <p className="rounded-2xl bg-white/10 p-3 text-sm font-semibold text-slate-300">No scan history yet for this profile.</p>
        )}
      </section>

      <section className="rounded-[1.75rem] bg-white/10 p-4 text-xs font-semibold leading-5 text-slate-300">
        Always follow your doctor&apos;s prescription. MediTrack AI helps you remember and organize medicines; it does not replace medical advice.
      </section>

      <section className="grid grid-cols-3 gap-2 rounded-[1.75rem] bg-white/95 p-3 text-slate-950 shadow-xl">
        <div className="rounded-2xl bg-slate-100 p-3 text-center">
          <div className="text-xl">{'\u{1F48A}'}</div>
          <p className="mt-1 text-[11px] font-bold">Capsule</p>
        </div>
        <div className="rounded-2xl bg-slate-100 p-3 text-center">
          <div className="text-xl">{'\u26AA'}</div>
          <p className="mt-1 text-[11px] font-bold">Tablet</p>
        </div>
        <div className="rounded-2xl bg-slate-100 p-3 text-center">
          <div className="text-xl">{'\u{1F9F4}'}</div>
          <p className="mt-1 text-[11px] font-bold">Syrup</p>
        </div>
        <div className="rounded-2xl bg-slate-100 p-3 text-center">
          <div className="grid place-items-center">
            <Syringe size={16} />
          </div>
          <p className="mt-1 text-[11px] font-bold">Injection</p>
        </div>
        <div className="rounded-2xl bg-slate-100 p-3 text-center">
          <div className="grid place-items-center">
            <Droplets size={16} />
          </div>
          <p className="mt-1 text-[11px] font-bold">Drops</p>
        </div>
        <div className="rounded-2xl bg-slate-100 p-3 text-center">
          <div className="text-xl">{'\u{1F9EA}'}</div>
          <p className="mt-1 text-[11px] font-bold">Cream</p>
        </div>
      </section>
    </div>
  )
}
