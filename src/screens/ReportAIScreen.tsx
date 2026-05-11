import { useMemo, useState } from 'react'
import { Brain, ClipboardCopy, LoaderCircle, Share2, Trash2, Upload } from 'lucide-react'
import { GradientButton } from '../components/GradientButton'
import { analyzeReportSummary } from '../services/openaiService'
import { extractTextFromImage } from '../services/ocrService'
import type { Medicine, PatientProfile, ReportSummary } from '../types'
import { compressImageIfNeeded, createImagePreview, validateImageFile } from '../utils/imageUtils'
import { openWhatsAppShare } from '../utils/health'
import { toast, uid } from '../utils/medicine'

const reportTypes = [
  'Blood test report',
  'Thyroid report',
  'Sugar/HbA1c report',
  'Lipid profile',
  'Liver function report',
  'Kidney function report',
  'Urine test',
  'Ultrasound report',
  'Prescription',
  'Discharge summary',
  'General medical report',
]

function riskTone(level: ReportSummary['riskLevel']) {
  if (level === 'normal') return 'bg-emerald-100 text-emerald-700'
  if (level === 'urgent') return 'bg-rose-100 text-rose-700'
  return 'bg-amber-100 text-amber-700'
}

export function ReportAIScreen({
  profile,
  medicines,
  summaries,
  onSaveSummary,
  onDeleteSummary,
  isOnline = true,
}: {
  profile: PatientProfile
  medicines: Medicine[]
  summaries: ReportSummary[]
  onSaveSummary: (summary: ReportSummary) => void
  onDeleteSummary: (id: string) => void
  isOnline?: boolean
}) {
  const [reportType, setReportType] = useState(reportTypes[0])
  const [fileName, setFileName] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [extractedText, setExtractedText] = useState('')
  const [ocrLoading, setOcrLoading] = useState(false)
  const [ocrProgress, setOcrProgress] = useState(0)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')
  const [activeSummary, setActiveSummary] = useState<ReportSummary | null>(null)

  const history = useMemo(
    () => summaries.filter((item) => item.profileId === profile.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [profile.id, summaries],
  )

  async function onFileUpload(file: File | null) {
    setError('')
    setPreviewUrl('')
    if (!file) return
    setFileName(file.name)

    if (file.type.includes('pdf')) {
      setError('PDF text extraction is limited in this version. Please upload an image or paste report text.')
      return
    }
    if (file.type.startsWith('text/')) {
      const text = await file.text()
      setExtractedText(text.slice(0, 16000))
      return
    }

    const validation = validateImageFile(file)
    if (!validation.valid) {
      setError(validation.error ?? 'Unsupported file type.')
      return
    }
    const preview = await createImagePreview(file)
    setPreviewUrl(preview)

    setOcrLoading(true)
    setOcrProgress(0)
    try {
      const optimized = await compressImageIfNeeded(file)
      const result = await extractTextFromImage(optimized, 'other', (progress) => setOcrProgress(progress))
      if (!result.rawText.trim()) {
        setError('OCR failed to detect clear text. Please try better lighting or paste report text.')
      } else {
        setExtractedText(result.rawText.slice(0, 16000))
      }
    } catch {
      setError('OCR failed. Please try again.')
    } finally {
      setOcrLoading(false)
    }
  }

  async function explainReport() {
    setError('')
    if (!isOnline) {
      setError('Internet is required for AI reports and nearby doctors/pharmacies.')
      return
    }
    if (!extractedText.trim()) {
      setError('Please add report text before analysis.')
      return
    }
    setAnalyzing(true)
    const createdAt = new Date().toISOString()
    const id = uid('report_ai')

    try {
      const summary = await analyzeReportSummary({
        id,
        profileId: profile.id,
        reportType,
        fileName: fileName || undefined,
        extractedText,
        profile: {
          age: profile.age,
          gender: profile.gender,
          mainCondition: profile.mainCondition,
        },
        currentMedicines: medicines.filter((item) => item.profileId === profile.id && item.active).map((item) => item.name),
        createdAt,
      })
      onSaveSummary(summary)
      setActiveSummary(summary)
      toast('Report AI summary saved.')
    } catch (issue) {
      const message = issue instanceof Error ? issue.message : 'AI analysis failed. Please try again.'
      setError(message)
    } finally {
      setAnalyzing(false)
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[2rem] border border-cyan-300/30 bg-gradient-to-br from-[#1f1952] via-[#102347] to-[#052132] p-5 text-white shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15"><Brain className="text-cyan-200" /></div>
          <div>
            <h1 className="text-2xl font-black">Report AI</h1>
            <p className="text-sm text-cyan-100">Medical report simplifier for {profile.name}</p>
          </div>
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-white/10 bg-white/10 p-4 text-xs font-semibold leading-5 text-slate-300">
        Medical reports contain sensitive health information. Your report text is sent securely to AI for explanation.
        Do not upload someone else&apos;s report without permission.
      </section>
      {!isOnline && (
        <section className="rounded-[1.5rem] border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800">
          Internet is required for AI reports and nearby doctors/pharmacies.
        </section>
      )}

      <section className="space-y-4 rounded-[2rem] bg-white/95 p-4 text-slate-950 shadow-xl">
        <label className="block">
          <span className="label">Report Type</span>
          <select className="input" value={reportType} onChange={(event) => setReportType(event.target.value)}>
            {reportTypes.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>

        <label className="block">
          <span className="label">Upload report image/text</span>
          <label className="pressable flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 py-3 text-sm font-black text-white">
            <Upload size={16} /> Choose File
            <input
              type="file"
              accept="image/*,.pdf,.txt"
              className="hidden"
              disabled={!isOnline}
              onChange={(event) => void onFileUpload(event.target.files?.[0] ?? null)}
            />
          </label>
        </label>

        {fileName && <p className="text-xs font-bold text-slate-500">Selected: {fileName}</p>}
        {previewUrl && <img src={previewUrl} alt="Report preview" className="max-h-56 w-full rounded-2xl border border-slate-200 object-cover" />}

        {ocrLoading && (
          <div className="rounded-2xl bg-slate-100 p-3">
            <p className="text-xs font-bold text-slate-600">OCR progress {ocrProgress}%</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-400" style={{ width: `${ocrProgress}%` }} />
            </div>
          </div>
        )}

        <label className="block">
          <span className="label">Extracted / pasted report text (editable)</span>
          <textarea
            className="input min-h-44 resize-y"
            value={extractedText}
            onChange={(event) => setExtractedText(event.target.value.slice(0, 16000))}
            placeholder="Paste report text here, or upload an image for OCR."
          />
        </label>
        <p className="text-xs font-semibold text-slate-500">Always review and edit extracted text before AI analysis.</p>

        {error && <p className="rounded-2xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}

        <GradientButton onClick={() => void explainReport()} className="w-full" disabled={analyzing || ocrLoading || !isOnline}>
          {analyzing ? <LoaderCircle className="animate-spin" size={16} /> : <Brain size={16} />}
          {analyzing ? 'AI analyzing...' : 'Explain My Report'}
        </GradientButton>
      </section>

      {activeSummary && <ReportSummaryCard summary={activeSummary} onOpen={() => setActiveSummary(activeSummary)} />}

      <section className="space-y-3 rounded-[2rem] bg-white/95 p-4 text-slate-950 shadow-xl">
        <h2 className="text-xl font-black">Report History</h2>
        {history.length ? (
          history.map((item) => (
            <article key={item.id} className="rounded-[1.5rem] border border-slate-200 bg-white p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-black">{item.reportType || 'General report'} • {new Date(item.createdAt).toLocaleDateString()}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.simpleSummary}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-black ${riskTone(item.riskLevel)}`}>
                  {item.riskLevel.replace('_', ' ')}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button onClick={() => setActiveSummary(item)} className="rounded-2xl bg-violet-100 py-2 text-xs font-black text-violet-700">View Details</button>
                <button onClick={() => onDeleteSummary(item.id)} className="rounded-2xl bg-rose-100 py-2 text-xs font-black text-rose-700">
                  <Trash2 className="mr-1 inline" size={13} />Delete
                </button>
              </div>
            </article>
          ))
        ) : (
          <p className="text-sm text-slate-500">No AI report history yet.</p>
        )}
      </section>

      {activeSummary && (
        <ReportDetailModal
          summary={activeSummary}
          onClose={() => setActiveSummary(null)}
        />
      )}
    </div>
  )
}

function ReportSummaryCard({ summary, onOpen }: { summary: ReportSummary; onOpen: () => void }) {
  return (
    <section className="rounded-[2rem] bg-white/95 p-4 text-slate-950 shadow-xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-black">AI Summary Ready</h2>
          <p className="text-sm text-slate-600">{summary.simpleSummary}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-black ${riskTone(summary.riskLevel)}`}>{summary.riskLevel.replace('_', ' ')}</span>
      </div>
      <button onClick={onOpen} className="mt-3 rounded-2xl bg-violet-100 px-4 py-2 text-xs font-black text-violet-700">Open Details</button>
    </section>
  )
}

function ReportDetailModal({ summary, onClose }: { summary: ReportSummary; onClose: () => void }) {
  const shareText = [
    'MediTrack AI Report Summary',
    `Report Type: ${summary.reportType || 'General'}`,
    `Risk: ${summary.riskLevel}`,
    '',
    summary.simpleSummary,
    '',
    'Important Findings:',
    ...(summary.importantFindings.length ? summary.importantFindings.map((item) => `- ${item}`) : ['- None']),
    '',
    'Questions for Doctor:',
    ...(summary.questionsForDoctor.length ? summary.questionsForDoctor.map((item) => `- ${item}`) : ['- None']),
    '',
    summary.disclaimer,
  ].join('\n')

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <section className="max-h-[92dvh] w-full max-w-md overflow-auto rounded-[2rem] bg-white p-4 text-slate-950 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-2xl font-black">Report Detail</h3>
          <button onClick={onClose} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">Close</button>
        </div>
        <p className="mt-2 rounded-2xl bg-slate-50 p-3 text-sm">{summary.simpleSummary}</p>
        <span className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-black ${riskTone(summary.riskLevel)}`}>
          Risk: {summary.riskLevel.replace('_', ' ')}
        </span>

        {summary.riskLevel === 'urgent' && (
          <p className="mt-3 rounded-2xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
            Some findings may need urgent medical attention. Please contact a doctor or emergency service.
          </p>
        )}

        <DetailList title="Important Findings" items={summary.importantFindings} />

        <section className="mt-4 rounded-2xl border border-slate-200 p-3">
          <h4 className="text-sm font-black uppercase tracking-wide text-slate-500">Abnormal Values</h4>
          {summary.abnormalValues.length ? (
            <div className="mt-2 space-y-2">
              {summary.abnormalValues.map((item, index) => (
                <div key={`${item.name}-${index}`} className="rounded-xl bg-slate-50 p-2">
                  <p className="text-sm font-black">{item.name}: {item.value}</p>
                  <p className="text-xs font-bold capitalize text-slate-600">Status: {item.status}</p>
                  <p className="text-xs text-slate-600">{item.explanation}</p>
                </div>
              ))}
            </div>
          ) : <p className="mt-2 text-sm text-slate-500">No specific abnormal values captured.</p>}
        </section>

        <DetailList title="Lifestyle Tips" items={summary.lifestyleTips} />
        <DetailList title="Questions For Doctor" items={summary.questionsForDoctor} />

        <div className="mt-4 rounded-2xl bg-amber-50 p-3 text-xs font-semibold leading-5 text-amber-800">
          {summary.disclaimer}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              navigator.clipboard.writeText(shareText).then(() => toast('Summary copied'))
            }}
            className="rounded-2xl bg-slate-100 py-2 text-xs font-black text-slate-700"
          >
            <ClipboardCopy className="mr-1 inline" size={14} />
            Copy
          </button>
          <button onClick={() => openWhatsAppShare(shareText)} className="rounded-2xl bg-violet-100 py-2 text-xs font-black text-violet-700">
            <Share2 className="mr-1 inline" size={14} />
            Share
          </button>
        </div>
      </section>
    </div>
  )
}

function DetailList({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="mt-4 rounded-2xl border border-slate-200 p-3">
      <h4 className="text-sm font-black uppercase tracking-wide text-slate-500">{title}</h4>
      {items.length ? (
        <ul className="mt-2 space-y-1 text-sm">
          {items.map((item) => <li key={item} className="rounded-xl bg-slate-50 px-3 py-2">{item}</li>)}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-slate-500">No items.</p>
      )}
    </section>
  )
}
