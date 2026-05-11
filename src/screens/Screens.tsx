import { useMemo, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  Bell,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Download,
  Droplets,
  Flame,
  Footprints,
  GlassWater,
  HeartPulse,
  MapPin,
  Moon,
  Package,
  Phone,
  Pill,
  Printer,
  ScanLine,
  Search,
  Settings,
  Share2,
  ShieldPlus,
  Sparkles,
  Stethoscope,
  Syringe,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
  Utensils,
} from 'lucide-react'
import { BrandMark } from '../components/BrandMark'
import { EmergencyCard } from '../components/EmergencyCard'
import { EmptyState } from '../components/EmptyState'
import { GradientButton } from '../components/GradientButton'
import { MedicineCard } from '../components/MedicineCard'
import { ProfileSwitcher } from '../components/ProfileSwitcher'
import { StatCard } from '../components/StatCard'
import { makeBlankMedicine } from '../data/defaults'
import { storageService } from '../services/storage'
import type {
  AppData,
  AppSettings,
  DoseLog,
  DoseStatus,
  EmergencyProfile,
  FoodTiming,
  HealthTip,
  LifestyleCategory,
  LifestyleLog,
  LifestyleLogStatus,
  LifestyleReminder,
  Medicine,
  MedicineInteractionResult,
  MedicineType,
  PatientProfile,
  RecoveryAppetite,
  RecoveryLog,
  RecoveryMood,
  Relation,
  ReportSummary,
  Screen,
} from '../types'
import {
  buildDoctorVisitSummary,
  conditionFromProfile,
  lifestyleCompletionRate,
  openWhatsAppShare,
  recoverySummary,
} from '../utils/health'
import {
  calculateAdherence,
  calculateStockPrediction,
  formatFriendlyDate,
  getExpiryStatus,
  scheduledDosesForDate,
  todayIso,
} from '../utils/intelligence'
import { medicineTypeMeta, toast, uid, weekDays } from '../utils/medicine'
import { isDueNow } from '../services/reminderEngine'

export function OnboardingScreen({ onStart, notificationStatus, onEnableNotifications }: { onStart: () => void; notificationStatus: string; onEnableNotifications: () => void }) {
  const features = ['Smart medicine reminders', 'Family medicine care', 'Emergency card', 'Stock and expiry tracking', 'AI health insights coming soon']
  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#030712] px-6 py-8 text-white">
      <div className="animated-bg fixed inset-0" />
      <section className="relative z-10 mx-auto flex min-h-[calc(100dvh-4rem)] max-w-md flex-col justify-center">
        <div className="mx-auto scale-90"><BrandMark /></div>
        <Panel>
          <h2 className="text-3xl font-black">Welcome to <span className="gradient-text">MediTrack AI</span></h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Your personal AI health and medicine companion.</p>
          <div className="mt-6 space-y-3">
            {features.map((feature) => <InfoRow key={feature} icon={<Check size={16} />} label={feature} />)}
          </div>
          <div className="mt-5 rounded-2xl bg-violet-50 p-4 text-sm font-bold leading-6 text-violet-700">
            <p>Install on iPhone:</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs font-semibold">
              <li>Open MediTrack AI in Safari</li>
              <li>Tap Share and choose Add to Home Screen</li>
              <li>Open from Home Screen and allow notifications</li>
            </ol>
          </div>
          {notificationStatus !== 'granted' && <GradientButton variant="ghost" onClick={onEnableNotifications} className="mt-4 w-full">Enable Notifications</GradientButton>}
          <GradientButton onClick={onStart} className="mt-6 w-full">Get Started <ChevronRight size={18} /></GradientButton>
        </Panel>
      </section>
    </main>
  )
}

export function TodayScreen({
  profile,
  profiles,
  medicines,
  doseLogs,
  emergency,
  dailyTip,
  onProfile,
  onAddProfile,
  onAddMedicine,
  onEmergency,
  onDose,
  onOpenMedicine,
  onRefill,
  onFindNearbyPharmacy,
  onShareSummary,
  onOpenScan,
  lifestyleReminders,
  lifestyleLogs,
}: {
  profile: PatientProfile
  profiles: PatientProfile[]
  medicines: Medicine[]
  doseLogs: DoseLog[]
  emergency: EmergencyProfile
  dailyTip: HealthTip
  onProfile: (id: string) => void
  onAddProfile: () => void
  onAddMedicine: () => void
  onEmergency: () => void
  onDose: (medicine: Medicine, scheduledTime: string, status: DoseStatus, scheduledDate?: string) => void
  onOpenMedicine: (medicine: Medicine) => void
  onRefill: (medicineId: string, quantity: number, mode?: 'add' | 'set') => void
  onFindNearbyPharmacy: () => void
  onShareSummary: () => void
  onOpenScan: () => void
  lifestyleReminders: LifestyleReminder[]
  lifestyleLogs: LifestyleLog[]
}) {
  const today = todayIso()
  const todayDoses = scheduledDosesForDate(medicines)
  const stats = calculateAdherence(profile.id, medicines, doseLogs)
  const todayLogs = doseLogs.filter((log) => log.scheduledDate === today)
  const lowStock = medicines.filter((medicine) => calculateStockPrediction(medicine).isLowStock)
  const expiryAlerts = medicines.filter((medicine) => getExpiryStatus(medicine.expiryDate).status !== 'safe')
  const lifestyleToday = lifestyleReminders.filter((reminder) => reminder.enabled && reminder.days.includes(new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date())))
  const nextDose = todayDoses.find((dose) => !todayLogs.some((log) => log.medicineId === dose.medicine.id && log.scheduledTime === dose.time && ['taken', 'skipped', 'snoozed'].includes(log.status)))
  const count = (status: DoseStatus) => todayLogs.filter((log) => log.status === status).length

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-300">Good morning</p>
          <h1 className="text-3xl font-black">Hello, {profile.name}</h1>
        </div>
        <button aria-label="Notifications" onClick={() => toast('Notification center coming soon')} className="pressable grid h-11 w-11 place-items-center rounded-2xl bg-white/10"><Bell size={20} /></button>
      </header>
      <ProfileSwitcher profiles={profiles} selectedId={profile.id} onSelect={onProfile} onAdd={onAddProfile} />

      <section className="rounded-[2rem] bg-gradient-to-br from-violet-600 via-indigo-500 to-cyan-400 p-5 shadow-2xl shadow-violet-700/30">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-black">Today's overview</h2>
            <p className="text-sm text-white/80">You took {stats.adherencePercentage}% of scheduled doses this week.</p>
          </div>
          <ProgressRing value={stats.adherencePercentage} />
        </div>
        <div className="mt-4 grid grid-cols-5 gap-2 text-center text-xs font-bold">
          <span>Due<br /><b>{todayDoses.length}</b></span>
          <span>Taken<br /><b>{count('taken')}</b></span>
          <span>Missed<br /><b>{count('missed')}</b></span>
          <span>Skipped<br /><b>{count('skipped')}</b></span>
          <span>Low<br /><b>{lowStock.length}</b></span>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Due today" value={todayDoses.length} icon={<CalendarCheck size={19} />} />
        <StatCard label="Low stock" value={lowStock.length} icon={<Package size={19} />} />
      </div>

      <StreakCard stats={stats} />
      <section className="rounded-[1.75rem] border border-white/10 bg-white/10 p-4 text-white">
        <div className="flex items-center gap-3">
          <Bell className="bell-ring text-cyan-300" />
          <div>
            <h3 className="font-black">Reminder engine active</h3>
            <p className="text-sm text-slate-300">Checks every 30 seconds while the app is open. Open from Home Screen for best reminder experience.</p>
          </div>
        </div>
      </section>

      {nextDose ? (
        <DoseActionCard dose={nextDose} log={findDoseLog(todayLogs, nextDose.medicine.id, nextDose.time)} onDose={onDose} onOpen={() => onOpenMedicine(nextDose.medicine)} />
      ) : medicines.length ? (
        <AlertBox title="All clear for now" body="Every visible dose has a status. Missed a dose? Do not double dose unless your doctor has told you to." />
      ) : (
        <EmptyState title="No medicines yet" body="Add your first medicine to see stock prediction, adherence, and dose actions." action={<GradientButton onClick={onAddMedicine}>Add Medicine</GradientButton>} />
      )}

      <SectionTitle title="Today's schedule" />
      <div className="space-y-3">
        {todayDoses.map((dose) => <DoseActionCard key={`${dose.medicine.id}-${dose.time}`} compact dose={dose} log={findDoseLog(todayLogs, dose.medicine.id, dose.time)} onDose={onDose} onOpen={() => onOpenMedicine(dose.medicine)} />)}
      </div>
      {lifestyleToday.length > 0 && (
        <>
          <SectionTitle title="Lifestyle reminders" />
          <div className="space-y-3">
            {lifestyleToday.map((reminder) => {
              const log = lifestyleLogs.find((item) => item.reminderId === reminder.id && item.date === today && item.scheduledTime === reminder.time)
              return <LifestyleMiniCard key={reminder.id} reminder={reminder} status={log?.status} />
            })}
          </div>
        </>
      )}

      <SectionTitle title="Low stock alerts" />
      {lowStock.length ? lowStock.map((medicine) => <LowStockCard key={medicine.id} medicine={medicine} onRefill={onRefill} onFindNearbyPharmacy={onFindNearbyPharmacy} />) : <AlertBox title="Low stock alert" body="All stocks look fine." />}

      <SectionTitle title="Expiry alerts" />
      {expiryAlerts.length ? expiryAlerts.map((medicine) => <ExpiryAlert key={medicine.id} medicine={medicine} />) : <AlertBox title="Expiry alert" body="No near expiry medicine found." />}

      <HealthTipCard tip={dailyTip} />
      <SafetyCopy />
      <EmergencyCard profile={profile} emergency={emergency} onShow={onEmergency} />
      <div className="grid grid-cols-2 gap-3">
        <Quick icon={<Package />} label="Add Medicine" onClick={onAddMedicine} />
        <Quick icon={<ShieldPlus />} label="Emergency Card" onClick={onEmergency} />
        <Quick icon={<Share2 />} label="Share Summary" onClick={onShareSummary} />
        <Quick icon={<ScanLine />} label="Scan Medicine" onClick={onOpenScan} />
      </div>
    </div>
  )
}

export function MedicinesScreen({
  medicines,
  interactions,
  onAdd,
  onOpen,
  onEdit,
  onDelete,
  onRefill,
}: {
  medicines: Medicine[]
  interactions: Record<string, MedicineInteractionResult | undefined>
  onAdd: () => void
  onOpen: (medicine: Medicine) => void
  onEdit: (medicine: Medicine) => void
  onDelete: (id: string) => void
  onRefill: (medicineId: string, quantity: number, mode?: 'add' | 'set') => void
}) {
  const [filter, setFilter] = useState('All')
  const filtered = medicines.filter((medicine) => {
    const prediction = calculateStockPrediction(medicine)
    const expiry = getExpiryStatus(medicine.expiryDate)
    return filter === 'All' || (filter === 'Active' && medicine.active) || (filter === 'Low Stock' && prediction.isLowStock) || (filter === 'Expiring' && expiry.status !== 'safe')
  })
  return (
    <div className="space-y-5">
      <Header title="Medicines" action={<Search size={21} />} />
      <div className="flex gap-2 overflow-x-auto pb-1">
        {['All', 'Active', 'Low Stock', 'Expiring'].map((item) => (
          <button key={item} onClick={() => setFilter(item)} className={`rounded-full px-4 py-2 text-sm font-bold ${filter === item ? 'bg-white text-violet-700' : 'bg-white/10 text-white'}`}>{item}</button>
        ))}
      </div>
      {filtered.length ? (
        <div className="space-y-4">
          {filtered.map((medicine) => (
            <MedicineCard
              key={medicine.id}
              medicine={medicine}
              interaction={interactions[medicine.id]}
              onOpen={() => onOpen(medicine)}
              onEdit={() => onEdit(medicine)}
              onDelete={() => onDelete(medicine.id)}
              onRefill={() => onRefill(medicine.id, 10)}
            />
          ))}
        </div>
      ) : (
        <EmptyState title="No medicines found" body="Create a medicine or change the active filter." action={<GradientButton onClick={onAdd}>Add Medicine</GradientButton>} />
      )}
    </div>
  )
}

export function MedicineDetailScreen({
  medicine,
  doseLogs,
  interaction,
  onBack,
  onDose,
  onRefill,
  onEdit,
  onDelete,
  onCheckInteraction,
}: {
  medicine: Medicine
  doseLogs: DoseLog[]
  interaction?: MedicineInteractionResult
  onBack: () => void
  onDose: (medicine: Medicine, scheduledTime: string, status: DoseStatus, scheduledDate?: string) => void
  onRefill: (medicineId: string, quantity: number, mode?: 'add' | 'set') => void
  onEdit: (medicine: Medicine) => void
  onDelete: (id: string) => void
  onCheckInteraction: (medicine: Medicine) => Promise<void>
}) {
  const [refillOpen, setRefillOpen] = useState(false)
  const prediction = calculateStockPrediction(medicine)
  const expiry = getExpiryStatus(medicine.expiryDate)
  const stats = calculateAdherence(medicine.profileId, [medicine], doseLogs, 30, medicine.id)
  const nextTime = medicine.times[0] ?? '09:00'

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-white/80"><ChevronLeft size={18} />Back</button>
      <section className="rounded-[2.25rem] bg-white/95 p-5 text-slate-950 shadow-2xl">
        <div className="flex gap-4">
          <TypeVisual medicine={medicine} large />
          <div className="min-w-0">
            <h1 className="text-3xl font-black">{medicine.name}</h1>
            <p className="mt-1 text-sm text-slate-500">{medicine.dosage} • {medicine.foodTiming}</p>
            <span className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-black ${expiry.tone}`}>{expiry.label}</span>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2 text-center text-xs font-bold">
          <Metric label="Stock" value={medicine.currentStock} />
          <Metric label="Days left" value={prediction.daysLeft ?? '--'} />
          <Metric label="Adherence" value={`${stats.adherencePercentage}%`} />
        </div>
      </section>

      <Panel>
        <h2 className="text-xl font-black">Stock prediction</h2>
        <p className="text-sm text-slate-600">{prediction.lowStockMessage}</p>
        <p className="text-sm font-bold text-violet-700">Refill before {formatFriendlyDate(prediction.refillRecommendedDate)}</p>
        <GradientButton onClick={() => setRefillOpen(true)} className="w-full">Refill Now</GradientButton>
      </Panel>

      <Panel>
        <h2 className="text-xl font-black">Schedule</h2>
        <p className="text-sm text-slate-600">{medicine.times.join(', ')} • {medicine.days.join(', ')}</p>
        <div className="grid grid-cols-3 gap-2">
          <GradientButton onClick={() => onDose(medicine, nextTime, 'taken')}>Take</GradientButton>
          <GradientButton variant="ghost" onClick={() => onDose(medicine, nextTime, 'skipped')}>Skip</GradientButton>
          <GradientButton variant="ghost" onClick={() => onDose(medicine, nextTime, 'snoozed')}>Snooze</GradientButton>
        </div>
      </Panel>

      <Panel>
        <h2 className="text-xl font-black">Adherence</h2>
        <div className="flex items-center gap-4"><ProgressRing value={stats.adherencePercentage} dark /><p className="text-sm text-slate-600">{stats.totalTaken} taken • {stats.totalMissed} missed • {stats.totalSkipped} skipped</p></div>
      </Panel>

      <Panel>
        <h2 className="text-xl font-black">Doctor and notes</h2>
        <p className="text-sm text-slate-600">Doctor: {medicine.doctorName || 'Not added'}</p>
        <p className="text-sm text-slate-600">Phone: {medicine.doctorPhone || 'Not added'}</p>
        <p className="text-sm text-slate-600">Notes: {medicine.notes || 'No notes'}</p>
        {expiry.safety && <p className="rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-700">{expiry.safety}</p>}
      </Panel>

      <Panel>
        <h2 className="text-xl font-black">AI Interaction Check</h2>
        {interaction ? (
          <>
            <p className={`inline-flex rounded-full px-3 py-1 text-xs font-black ${interactionRiskTone(interaction.riskLevel)}`}>
              {interactionRiskLabel(interaction.riskLevel)}
            </p>
            <p className="text-sm text-slate-600">{interaction.summary}</p>
            <DetailChips title="Possible concerns" items={interaction.possibleConcerns} />
            <DetailChips title="Questions for doctor" items={interaction.doctorQuestions} />
          </>
        ) : (
          <p className="text-sm text-slate-500">No AI interaction check yet.</p>
        )}
        <GradientButton onClick={() => void onCheckInteraction(medicine)} className="w-full">Recheck Interaction</GradientButton>
      </Panel>

      <Panel>
        <h2 className="text-xl font-black">Dose history</h2>
        {doseLogs.length ? doseLogs.slice(-6).reverse().map((log) => <DoseLogRow key={log.id} log={log} />) : <p className="text-sm text-slate-500">No dose history yet.</p>}
      </Panel>

      <div className="grid grid-cols-2 gap-3">
        <GradientButton onClick={() => onEdit(medicine)}>Edit Medicine</GradientButton>
        <GradientButton variant="danger" onClick={() => onDelete(medicine.id)}>Delete Medicine</GradientButton>
      </div>
      <SafetyCopy />
      {refillOpen && <RefillModal medicine={medicine} onClose={() => setRefillOpen(false)} onRefill={onRefill} />}
    </div>
  )
}

export function DoseLogsScreen({ profiles, doseLogs }: { profiles: PatientProfile[]; doseLogs: DoseLog[] }) {
  const [filter, setFilter] = useState<DoseStatus | 'all'>('all')
  const filtered = filter === 'all' ? doseLogs : doseLogs.filter((log) => log.status === filter)
  return (
    <div className="space-y-5">
      <Header title="Dose Logs" action={<CalendarCheck />} />
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(['all', 'taken', 'skipped', 'missed', 'snoozed'] as const).map((item) => <button key={item} onClick={() => setFilter(item)} className={`rounded-full px-4 py-2 text-sm font-bold capitalize ${filter === item ? 'bg-white text-violet-700' : 'bg-white/10 text-white'}`}>{item}</button>)}
      </div>
      {filtered.length ? filtered.slice().reverse().map((log) => <DoseLogRow key={log.id} log={log} profileName={profiles.find((profile) => profile.id === log.profileId)?.name} />) : <EmptyState title="No logs yet" body="Dose activity will appear after Take, Skip, Snooze, or missed detection." />}
    </div>
  )
}

export function RecoveryTrackerScreen({
  profile,
  medicines,
  doseLogs,
  logs,
  editingLog,
  onBack,
  onEdit,
  onDelete,
  onSave,
}: {
  profile: PatientProfile
  medicines: Medicine[]
  doseLogs: DoseLog[]
  logs: RecoveryLog[]
  editingLog: RecoveryLog | null
  onBack: () => void
  onEdit: (log: RecoveryLog | null) => void
  onDelete: (id: string) => void
  onSave: (log: RecoveryLog) => void
}) {
  const [draft, setDraft] = useState<RecoveryLog>(() => editingLog ?? blankRecovery(profile.id))
  const sorted = useMemo(() => logs.slice().sort((a, b) => b.date.localeCompare(a.date)), [logs])
  const latest = sorted[0] ?? null
  const summary = recoverySummary(profile.id, logs, calculateAdherence(profile.id, medicines, doseLogs, 7))

  const chartPoints = summary.last7
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((item, index) => `${(index / Math.max(summary.last7.length - 1, 1)) * 100},${100 - item.recoveryScore}`)
    .join(' ')

  const submit = () => {
    if (!draft.date) return toast('Date is required')
    if (!draft.symptoms.trim()) return toast('Symptoms are required')
    onSave({ ...draft, updatedAt: new Date().toISOString(), createdAt: draft.createdAt || new Date().toISOString() })
    setDraft(blankRecovery(profile.id))
    onEdit(null)
  }

  const setMood = (mood: RecoveryMood) => setDraft((current) => ({ ...current, mood }))
  const setAppetite = (appetite: RecoveryAppetite) => setDraft((current) => ({ ...current, appetite }))

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-white/80"><ChevronLeft size={18} />Back to Health</button>
      <Header title="Recovery Tracker" action={<HeartPulse />} />

      <section className="rounded-[2rem] bg-gradient-to-br from-violet-600 via-indigo-500 to-cyan-400 p-5 text-white shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-white/80">Latest score</p>
            <h2 className="text-4xl font-black">{latest?.recoveryScore ?? '--'}</h2>
          </div>
          <ProgressRing value={latest?.recoveryScore ?? 0} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-sm font-bold">
          <span className="rounded-2xl bg-white/15 p-3">Avg recovery: {summary.avgRecovery}</span>
          <span className="rounded-2xl bg-white/15 p-3">Avg pain: {summary.avgPain}</span>
        </div>
      </section>

      <Panel>
        <h3 className="text-xl font-black">7-day trend</h3>
        {summary.last7.length ? (
          <svg viewBox="0 0 100 100" className="h-40 w-full rounded-2xl bg-slate-50 p-2">
            <polyline points="0,100 100,100" fill="none" stroke="#cbd5e1" strokeWidth="1" />
            <polyline points={chartPoints} fill="none" stroke="#7c3aed" strokeWidth="3" strokeLinecap="round" />
          </svg>
        ) : (
          <EmptyState title="No trend yet" body="Add recovery logs to build your trend chart." />
        )}
        {summary.insights.length ? summary.insights.map((insight) => <p key={insight} className="rounded-2xl bg-violet-50 p-3 text-sm font-bold text-violet-700">{insight}</p>) : <p className="text-sm text-slate-600">Add more check-ins to unlock insights.</p>}
      </Panel>

      <Panel>
        <h3 className="text-xl font-black">{editingLog ? 'Edit recovery log' : 'Add daily check-in'}</h3>
        <Input label="Date" type="date" value={draft.date} onChange={(value) => setDraft({ ...draft, date: value })} />
        <Input label="Symptoms" value={draft.symptoms} onChange={(value) => setDraft({ ...draft, symptoms: value })} />
        <Input label="Pain level (1-10)" type="number" value={draft.painLevel} onChange={(value) => setDraft({ ...draft, painLevel: clamp(Number(value), 1, 10) })} />
        <Input label="Sleep quality (1-10)" type="number" value={draft.sleepQuality} onChange={(value) => setDraft({ ...draft, sleepQuality: clamp(Number(value), 1, 10) })} />
        <Input label="Energy level (1-10)" type="number" value={draft.energyLevel} onChange={(value) => setDraft({ ...draft, energyLevel: clamp(Number(value), 1, 10) })} />
        <Input label="Recovery score (1-100)" type="number" value={draft.recoveryScore} onChange={(value) => setDraft({ ...draft, recoveryScore: clamp(Number(value), 1, 100) })} />
        <TextArea label="Notes" value={draft.notes ?? ''} onChange={(value) => setDraft({ ...draft, notes: value })} />

        <label className="label">Mood</label>
        <div className="grid grid-cols-5 gap-2">
          {([
            ['very_bad', '😣'],
            ['bad', '🙁'],
            ['okay', '😐'],
            ['good', '🙂'],
            ['great', '😁'],
          ] as Array<[RecoveryMood, string]>).map(([mood, emoji]) => (
            <button key={mood} onClick={() => setMood(mood)} className={`rounded-2xl border py-2 text-xl ${draft.mood === mood ? 'border-violet-500 bg-violet-50' : 'border-slate-200 bg-slate-50'}`}>{emoji}</button>
          ))}
        </div>

        <label className="label">Appetite</label>
        <div className="grid grid-cols-3 gap-2">
          {(['low', 'normal', 'high'] as const).map((item) => <Toggle key={item} active={draft.appetite === item} label={item} onClick={() => setAppetite(item)} />)}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <GradientButton variant="ghost" onClick={() => { setDraft(blankRecovery(profile.id)); onEdit(null) }}>Reset</GradientButton>
          <GradientButton onClick={submit}>Save Recovery Log</GradientButton>
        </div>
      </Panel>

      <SectionTitle title="Recent logs" />
      {sorted.length ? sorted.slice(0, 7).map((log) => (
        <article key={log.id} className="rounded-[1.75rem] bg-white/95 p-4 text-slate-950 shadow-xl">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-black">{log.date}</h3>
              <p className="text-sm text-slate-500">Score {log.recoveryScore} • Pain {log.painLevel} • Mood {log.mood.replace('_', ' ')}</p>
              <p className="mt-1 text-sm text-slate-600">{log.symptoms}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => { setDraft(log); onEdit(log) }} className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700">Edit</button>
              <button onClick={() => onDelete(log.id)} className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700">Delete</button>
            </div>
          </div>
        </article>
      )) : <EmptyState title="No recovery logs yet" body="Add your first daily check-in to track improvement." />}
    </div>
  )
}

export function DoctorVisitSummaryScreen({
  profile,
  emergency,
  medicines,
  doseLogs,
  recoveryLogs,
  reportSummaries,
  interactionResults,
  onBack,
}: {
  profile: PatientProfile
  emergency: EmergencyProfile
  medicines: Medicine[]
  doseLogs: DoseLog[]
  recoveryLogs: RecoveryLog[]
  reportSummaries: ReportSummary[]
  interactionResults: MedicineInteractionResult[]
  onBack: () => void
}) {
  const summary = buildDoctorVisitSummary({
    profile,
    emergency,
    medicines,
    doseLogs,
    recoveryLogs,
    reportSummaries,
    interactionResults,
  })
  const downloadText = () => {
    const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `meditrack-doctor-summary-${profile.name.toLowerCase().replace(/\s+/g, '-')}-${todayIso()}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-white/80"><ChevronLeft size={18} />Back to Health</button>
      <Header title="Doctor Visit Summary" action={<Stethoscope />} />
      <Panel>
        <p className="rounded-2xl bg-cyan-50 p-3 text-sm font-bold text-cyan-700">This summary is for discussion with a doctor and is not a medical diagnosis.</p>
        <pre className="max-h-[55dvh] overflow-auto whitespace-pre-wrap rounded-2xl bg-slate-50 p-4 text-xs leading-5 text-slate-700">{summary}</pre>
        <div className="grid grid-cols-2 gap-3">
          <GradientButton onClick={() => navigator.clipboard.writeText(summary).then(() => toast('Summary copied'))}><Copy size={16} />Copy</GradientButton>
          <GradientButton onClick={() => openWhatsAppShare(summary)}><Share2 size={16} />WhatsApp</GradientButton>
          <GradientButton variant="ghost" onClick={downloadText}><Download size={16} />Export Text</GradientButton>
          <GradientButton variant="ghost" onClick={() => window.print()}><Printer size={16} />Print</GradientButton>
        </div>
      </Panel>
      <SafetyCopy />
    </div>
  )
}

export function BackupScreen({
  data,
  onBack,
  onMergeImport,
  onReplaceImport,
}: {
  data: AppData
  onBack: () => void
  onMergeImport: (data: AppData) => void
  onReplaceImport: (data: AppData) => void
}) {
  const [imported, setImported] = useState<AppData | null>(null)
  const [error, setError] = useState('')

  function exportBackup() {
    const blob = new Blob([storageService.exportAllData(data)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `meditrack-ai-backup-${todayIso()}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast('Backup exported')
  }

  async function handleImport(file?: File | null) {
    if (!file) return
    setError('')
    setImported(null)
    const raw = await file.text()
    const parsed = storageService.importAllData(raw)
    if (parsed.error || !parsed.data) {
      setError(parsed.error ?? 'Invalid backup file.')
      return
    }
    setImported(parsed.data)
  }

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-white/80"><ChevronLeft size={18} />Back to More</button>
      <Header title="Export / Import" action={<Download />} />
      <Panel>
        <h3 className="text-xl font-black">Backup your local data</h3>
        <p className="text-sm text-slate-600">Includes profiles, medicines, emergency profile, dose logs, recovery logs, reminders, AI summaries, interaction checks, and settings.</p>
        <GradientButton onClick={exportBackup} className="w-full"><Download size={16} />Export JSON Backup</GradientButton>
      </Panel>

      <Panel>
        <h3 className="text-xl font-black">Import backup</h3>
        <label className="pressable flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-violet-300 bg-violet-50 py-4 font-bold text-violet-700">
          <Upload size={18} />
          Select backup JSON
          <input className="hidden" type="file" accept="application/json" onChange={(event) => handleImport(event.target.files?.[0])} />
        </label>
        {error && <p className="rounded-2xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}
        {imported && (
          <div className="space-y-3 rounded-2xl bg-slate-50 p-4 text-sm font-bold text-slate-700">
            <p>Preview</p>
            <p>Profiles: {imported.profiles.length}</p>
            <p>Medicines: {imported.medicines.length}</p>
            <p>Dose Logs: {imported.doseLogs.length}</p>
            <p>Recovery Logs: {imported.recoveryLogs.length}</p>
            <p>Lifestyle Reminders: {imported.lifestyleReminders.length}</p>
            <p>Report Summaries: {imported.reportSummaries.length}</p>
            <p>Interaction Checks: {imported.medicineInteractionResults.length}</p>
            <div className="grid grid-cols-2 gap-2">
              <GradientButton variant="ghost" onClick={() => onMergeImport(imported)}>Merge Data</GradientButton>
              <GradientButton variant="danger" onClick={() => onReplaceImport(imported)}>Replace All Data</GradientButton>
            </div>
          </div>
        )}
      </Panel>
    </div>
  )
}

export function MedicineFormScreen({
  profileId,
  profiles,
  selected,
  currentInteraction,
  onCancel,
  onSave,
  onCheckInteraction,
}: {
  profileId: string
  profiles: PatientProfile[]
  selected: Medicine | null
  currentInteraction?: MedicineInteractionResult
  onCancel: () => void
  onSave: (medicine: Medicine) => void
  onCheckInteraction: (medicine: Medicine) => Promise<void>
}) {
  const [medicine, setMedicine] = useState<Medicine>(() => selected ?? makeBlankMedicine(profileId))
  const [interactionLoading, setInteractionLoading] = useState(false)
  const [newTime, setNewTime] = useState('09:00')
  const errors = validateMedicine(medicine)
  const update = <K extends keyof Medicine>(key: K, value: Medicine[K]) => setMedicine((current) => ({ ...current, [key]: value, updatedAt: new Date().toISOString() }))
  const submit = () => errors.length ? toast(errors[0]) : onSave(medicine)
  const checkInteraction = async () => {
    if (!medicine.name.trim()) {
      toast('Add medicine name first.')
      return
    }
    setInteractionLoading(true)
    try {
      await onCheckInteraction(medicine)
    } finally {
      setInteractionLoading(false)
    }
  }
  return (
    <div className="space-y-5">
      <Header title={selected ? 'Edit Medicine' : 'Add Medicine'} action={<button aria-label="Save medicine" onClick={submit} className="text-cyan-300"><Check /></button>} />
      <Panel>
        <label className="label">Profile</label>
        <select className="input" value={medicine.profileId} onChange={(event) => update('profileId', event.target.value)}>
          {profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
        </select>
        <label className="label">Select medicine type</label>
        <div className="grid grid-cols-3 gap-3">
          {(Object.keys(medicineTypeMeta) as MedicineType[]).map((type) => (
            <button key={type} onClick={() => update('type', type)} className={`pressable rounded-3xl border p-3 text-center ${medicine.type === type ? 'border-violet-500 bg-violet-50' : 'border-slate-200 bg-white'}`}>
              <span className={`mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${medicineTypeMeta[type].tint} text-2xl`}>{medicineTypeMeta[type].visual}</span>
              <span className="mt-2 block text-xs font-bold">{medicineTypeMeta[type].label}</span>
            </button>
          ))}
        </div>
        <Input label="Medicine name *" value={medicine.name} onChange={(value) => update('name', value)} />
        <Input label="Dosage" value={medicine.dosage} onChange={(value) => update('dosage', value)} />
        <Input label="Quantity per dose" value={medicine.quantityPerDose} onChange={(value) => update('quantityPerDose', value)} />
        <label className="label">Times *</label>
        <div className="flex gap-2">
          <input className="input" type="time" value={newTime} onChange={(event) => setNewTime(event.target.value)} />
          <button className="rounded-2xl bg-violet-600 px-4 font-bold text-white" onClick={() => update('times', Array.from(new Set([...medicine.times, newTime])))}>Add</button>
        </div>
        <div className="flex flex-wrap gap-2">{medicine.times.map((time) => <Chip key={time} label={time} onClick={() => update('times', medicine.times.filter((item) => item !== time))} />)}</div>
        <label className="label">Days *</label>
        <div className="grid grid-cols-2 gap-2">{weekDays.map((day) => <Toggle key={day} active={medicine.days.includes(day)} label={day} onClick={() => update('days', medicine.days.includes(day) ? medicine.days.filter((item) => item !== day) : [...medicine.days, day])} />)}</div>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Start date" type="date" value={medicine.startDate} onChange={(value) => update('startDate', value)} />
          <Input label="End date" type="date" value={medicine.endDate ?? ''} onChange={(value) => update('endDate', value)} />
        </div>
        <label className="label">Food timing</label>
        <select className="input" value={medicine.foodTiming} onChange={(event) => update('foodTiming', event.target.value as FoodTiming)}>
          {['before food', 'after food', 'with food', 'not specified'].map((item) => <option key={item}>{item}</option>)}
        </select>
        <Input label="Disease / condition" value={medicine.condition ?? ''} onChange={(value) => update('condition', value)} />
        <Input label="Current stock" type="number" value={medicine.currentStock} onChange={(value) => update('currentStock', Number(value))} />
        <Input label="Low stock limit" type="number" value={medicine.lowStockLimit} onChange={(value) => update('lowStockLimit', Number(value))} />
        <Input label="Expiry date" type="date" value={medicine.expiryDate} onChange={(value) => update('expiryDate', value)} />
        <Input label="Batch number" value={medicine.batchNumber ?? ''} onChange={(value) => update('batchNumber', value)} />
        <Input label="Doctor name" value={medicine.doctorName ?? ''} onChange={(value) => update('doctorName', value)} />
        <Input label="Doctor phone" type="tel" value={medicine.doctorPhone ?? ''} onChange={(value) => update('doctorPhone', value)} />
        <TextArea label="Notes" value={medicine.notes ?? ''} onChange={(value) => update('notes', value)} />
        <section className="rounded-2xl border border-cyan-200 bg-cyan-50 p-3">
          <h3 className="text-sm font-black text-cyan-800">AI Interaction Check</h3>
          <p className="mt-1 text-xs font-semibold text-cyan-700">AI interaction checks are informational and should be confirmed with a doctor or pharmacist.</p>
          {currentInteraction && (
            <p className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-black ${interactionRiskTone(currentInteraction.riskLevel)}`}>
              {interactionRiskLabel(currentInteraction.riskLevel)}
            </p>
          )}
          {currentInteraction && <p className="mt-2 text-xs text-cyan-800">{currentInteraction.summary}</p>}
          <GradientButton onClick={() => void checkInteraction()} className="mt-3 w-full" disabled={interactionLoading}>
            {interactionLoading ? 'Checking...' : 'Check Interaction'}
          </GradientButton>
        </section>
        {errors.length > 0 && <p className="rounded-2xl bg-rose-50 p-3 text-sm font-bold text-rose-600">{errors[0]}</p>}
        <div className="grid grid-cols-2 gap-3">
          <GradientButton variant="ghost" onClick={onCancel}>Cancel</GradientButton>
          <GradientButton onClick={submit}>Save Medicine</GradientButton>
        </div>
      </Panel>
    </div>
  )
}

export function ProfilesScreen({
  profiles,
  selectedId,
  medicines,
  doseLogs,
  recoveryLogs,
  emergencies,
  onSelect,
  onSave,
  onDelete,
  onShareSummary,
  onViewMissed,
  onViewEmergency,
}: {
  profiles: PatientProfile[]
  selectedId: string
  medicines: Medicine[]
  doseLogs: DoseLog[]
  recoveryLogs: RecoveryLog[]
  emergencies: EmergencyProfile[]
  onSelect: (id: string) => void
  onSave: (profile: PatientProfile) => void
  onDelete: (id: string) => void
  onShareSummary: (profile: PatientProfile) => void
  onViewMissed: (profileId: string) => void
  onViewEmergency: (profileId: string) => void
}) {
  const blank = (): PatientProfile => ({ id: uid('profile'), name: '', relation: 'Other', age: '', gender: '', mainCondition: '', createdAt: new Date().toISOString() })
  const [draft, setDraft] = useState<PatientProfile>(blank)
  const save = () => draft.name.trim() ? (onSave(draft), setDraft(blank())) : toast('Profile name is required')

  return (
    <div className="space-y-5">
      <Header title="Family Profiles" action={<UserPlus />} />
      <div className="space-y-3">{profiles.map((profile) => {
        const profileMeds = medicines.filter((medicine) => medicine.profileId === profile.id)
        const todayLogs = doseLogs.filter((log) => log.profileId === profile.id && log.scheduledDate === todayIso())
        const missedWeekly = doseLogs.filter((log) => log.profileId === profile.id && log.status === 'missed').length
        const lowStock = profileMeds.filter((medicine) => calculateStockPrediction(medicine).isLowStock).length
        const latestRecovery = recoveryLogs.filter((log) => log.profileId === profile.id).sort((a, b) => b.date.localeCompare(a.date))[0]
        const emergency = emergencies.find((item) => item.profileId === profile.id)
        return (
          <article key={profile.id} className={`rounded-[1.75rem] border p-4 ${selectedId === profile.id ? 'border-cyan-300 bg-white text-slate-950' : 'border-white/10 bg-white/10 text-white'}`}>
            <button onClick={() => onSelect(profile.id)} className="w-full text-left">
              <div className="flex items-center justify-between"><b>{profile.name}</b><span>{profile.relation}</span></div>
              <p className="mt-1 text-sm opacity-70">{profile.age || 'Age not set'} • {profile.gender || 'Gender not set'} • {profile.mainCondition || 'No condition'}</p>
            </button>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-bold">
              <span className="rounded-xl bg-black/10 p-2">Today taken: {todayLogs.filter((log) => log.status === 'taken').length}</span>
              <span className="rounded-xl bg-black/10 p-2">Pending: {Math.max(profileMeds.reduce((acc, medicine) => acc + medicine.times.length, 0) - todayLogs.length, 0)}</span>
              <span className="rounded-xl bg-black/10 p-2">Missed: {missedWeekly}</span>
              <span className="rounded-xl bg-black/10 p-2">Low stock: {lowStock}</span>
              <span className="col-span-2 rounded-xl bg-black/10 p-2">Recovery: {latestRecovery ? `score ${latestRecovery.recoveryScore}` : 'no check-in yet'}</span>
              <span className="col-span-2 rounded-xl bg-black/10 p-2">Emergency contact: {emergency?.emergencyContactName || '-'} {emergency?.emergencyContactPhone || ''}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button onClick={() => onShareSummary(profile)} className="pressable rounded-2xl bg-emerald-500 py-2 text-xs font-black text-white">Share Today's Summary</button>
              <button onClick={() => onViewMissed(profile.id)} className="pressable rounded-2xl bg-yellow-100 py-2 text-xs font-black text-yellow-700">View missed doses</button>
              <button onClick={() => onViewEmergency(profile.id)} className="pressable rounded-2xl bg-rose-100 py-2 text-xs font-black text-rose-700">View emergency card</button>
              <button onClick={() => setDraft(profile)} className="pressable rounded-2xl bg-violet-100 py-2 text-xs font-black text-violet-700">Edit profile</button>
            </div>
            <div className="mt-3 flex gap-2">
              <button onClick={() => onDelete(profile.id)} className="pressable rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700">Delete</button>
            </div>
          </article>
        )
      })}</div>
      <Panel>
        <h3 className="text-xl font-black">{profiles.some((p) => p.id === draft.id) ? 'Edit profile' : 'Add profile'}</h3>
        <Input label="Name" value={draft.name} onChange={(value) => setDraft({ ...draft, name: value })} />
        <label className="label">Relation</label>
        <select className="input" value={draft.relation} onChange={(event) => setDraft({ ...draft, relation: event.target.value as Relation })}>{['Self', 'Father', 'Mother', 'Grandparent', 'Child', 'Spouse', 'Other'].map((item) => <option key={item}>{item}</option>)}</select>
        <Input label="Age" value={draft.age ?? ''} onChange={(value) => setDraft({ ...draft, age: value })} />
        <label className="label">Gender</label>
        <select className="input" value={draft.gender ?? ''} onChange={(event) => setDraft({ ...draft, gender: event.target.value as PatientProfile['gender'] })}><option value="">Not specified</option><option>Male</option><option>Female</option><option>Other</option></select>
        <Input label="Main condition" value={draft.mainCondition ?? ''} onChange={(value) => setDraft({ ...draft, mainCondition: value })} />
        <GradientButton onClick={save} className="w-full">Save Profile</GradientButton>
      </Panel>
    </div>
  )
}

export function EmergencyScreen({
  profile,
  emergency,
  medicines,
  onSave,
  onShow,
  onShare,
}: {
  profile: PatientProfile
  emergency: EmergencyProfile
  medicines: Medicine[]
  onSave: (emergency: EmergencyProfile) => void
  onShow: () => void
  onShare: () => void
}) {
  const [draft, setDraft] = useState({
    ...emergency,
    existingConditions: emergency.existingConditions || profile.mainCondition || '',
    currentMedicines: emergency.currentMedicines || medicines.filter((medicine) => medicine.active).map((medicine) => medicine.name).join(', '),
  })
  const update = (key: keyof EmergencyProfile, value: string) => setDraft((current) => ({ ...current, [key]: value }))
  return (
    <div className="space-y-5">
      <Header title="Emergency Card" action={<ShieldPlus />} />
      <EmergencyCard profile={profile} emergency={draft} onShow={onShow} />
      <Panel>
        {(['bloodGroup', 'allergies', 'emergencyContactName', 'emergencyContactPhone', 'existingConditions', 'currentMedicines', 'primaryDoctorName', 'doctorPhone', 'importantNotes'] as Array<keyof EmergencyProfile>).map((key) => (
          <Input key={key} label={labelize(key)} type={key.toLowerCase().includes('phone') ? 'tel' : 'text'} value={String(draft[key] ?? '')} onChange={(value) => update(key, value)} />
        ))}
        <p className="rounded-2xl bg-red-50 p-3 text-xs font-bold text-red-700">In emergency, call local emergency services immediately.</p>
        <div className="grid grid-cols-3 gap-3">
          <GradientButton onClick={() => onSave(draft)}>Save</GradientButton>
          <GradientButton onClick={onShare} variant="ghost"><Share2 size={16} />Share</GradientButton>
          <GradientButton variant="danger" onClick={onShow}>Show Card</GradientButton>
        </div>
      </Panel>
    </div>
  )
}

export function ShowEmergencyScreen({
  profile,
  emergency,
  medicines,
  interactionWarnings,
  onBack,
  onShare,
}: {
  profile: PatientProfile
  emergency: EmergencyProfile
  medicines: Medicine[]
  interactionWarnings?: MedicineInteractionResult[]
  onBack: () => void
  onShare: () => void
}) {
  const currentMedicines = emergency.currentMedicines || medicines.filter((medicine) => medicine.active).map((medicine) => medicine.name).join(', ')
  const highRiskInteractions = (interactionWarnings ?? []).filter((item) => item.riskLevel === 'high').slice(0, 3)
  const details = [
    `Emergency profile for ${profile.name}`,
    `Blood group: ${emergency.bloodGroup || '-'}`,
    `Allergies: ${emergency.allergies || '-'}`,
    `Conditions: ${emergency.existingConditions || profile.mainCondition || '-'}`,
    `Current medicines: ${currentMedicines || '-'}`,
    `High-risk interaction warnings: ${highRiskInteractions.length ? highRiskInteractions.map((item) => item.summary).join('; ') : '-'}`,
    `Contact: ${emergency.emergencyContactName || '-'} ${emergency.emergencyContactPhone || ''}`.trim(),
    `Doctor: ${emergency.primaryDoctorName || '-'} ${emergency.doctorPhone || ''}`.trim(),
  ].join('\n')
  return (
    <div className="space-y-5">
      <button onClick={onBack} className="text-sm font-bold text-white/70">Back</button>
      <section className="rounded-[2.5rem] bg-gradient-to-br from-red-700 via-rose-600 to-orange-500 p-6 text-white shadow-2xl shadow-red-700/40">
        <p className="text-sm font-black uppercase tracking-widest">Medical emergency mode</p>
        <h1 className="mt-3 text-4xl font-black">{profile.name}</h1>
        <div className="mt-6 rounded-3xl bg-white/15 p-5"><p className="text-sm">Blood group</p><b className="text-6xl">{emergency.bloodGroup || 'Add'}</b></div>
        <EmergencyLine label="Allergies" value={emergency.allergies} />
        <EmergencyLine label="Existing conditions" value={emergency.existingConditions || profile.mainCondition} />
        <EmergencyLine label="Current medicines" value={currentMedicines} />
        {highRiskInteractions.length > 0 && (
          <div className="mt-4 rounded-2xl bg-white/15 p-4">
            <p className="text-sm text-red-100">High-risk interaction warnings</p>
            <ul className="mt-2 space-y-2 text-sm font-bold">
              {highRiskInteractions.map((item) => <li key={item.id}>- {item.summary}</li>)}
            </ul>
          </div>
        )}
        <EmergencyLine label="Important notes" value={emergency.importantNotes} />
        <p className="mt-4 rounded-2xl bg-white/20 p-3 text-xs font-bold">In emergency, call local emergency services immediately.</p>
        <p className="mt-2 text-xs font-bold text-red-100">Last updated: {emergency.lastUpdatedAt ? new Date(emergency.lastUpdatedAt).toLocaleString() : 'Not set'}</p>
      </section>
      <div className="grid gap-3">
        <a className="pressable flex items-center justify-center gap-2 rounded-2xl bg-red-600 py-4 font-black text-white" href={`tel:${emergency.emergencyContactPhone || ''}`}><Phone />Call Emergency Contact</a>
        <a className="pressable flex items-center justify-center gap-2 rounded-2xl bg-white py-4 font-black text-slate-950" href={`tel:${emergency.doctorPhone || ''}`}><Phone />Call Doctor</a>
        <GradientButton onClick={() => navigator.clipboard.writeText(details).then(() => toast('Copied'))}><Copy size={18} />Copy Details</GradientButton>
        <GradientButton onClick={onShare}><Share2 size={18} />Share on WhatsApp</GradientButton>
      </div>
    </div>
  )
}

export function HealthScreen({
  profile,
  medicines,
  doseLogs,
  reminders,
  logs,
  recoveryLogs,
  dailyTip,
  onSave,
  onDelete,
  onMark,
  onSnooze,
  onOpenRecovery,
  onOpenDoctorSummary,
  onOpenDoctors,
  onOpenPharmacies,
  onOpenHospitals,
  onOpenReportAI,
}: {
  profile: PatientProfile
  medicines: Medicine[]
  doseLogs: DoseLog[]
  reminders: LifestyleReminder[]
  logs: LifestyleLog[]
  recoveryLogs: RecoveryLog[]
  dailyTip: HealthTip
  onSave: (reminder: LifestyleReminder) => void
  onDelete: (id: string) => void
  onMark: (reminderId: string, scheduledTime: string, status: LifestyleLogStatus, date?: string) => void
  onSnooze: (reminder: LifestyleReminder) => void
  onOpenRecovery: () => void
  onOpenDoctorSummary: () => void
  onOpenDoctors: () => void
  onOpenPharmacies: () => void
  onOpenHospitals: () => void
  onOpenReportAI: () => void
}) {
  const blank = (): LifestyleReminder => ({
    id: uid('life'),
    profileId: profile.id,
    title: '',
    disease: profile.mainCondition || '',
    category: 'water',
    time: '18:00',
    days: [...weekDays],
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  })
  const [draft, setDraft] = useState<LifestyleReminder>(blank)
  const condition = conditionFromProfile(profile, medicines)
  const suggestions = lifestyleSuggestions(condition)
  const today = todayIso()
  const save = () => draft.title.trim() ? (onSave({ ...draft, updatedAt: new Date().toISOString() }), setDraft(blank())) : toast('Reminder title is required')
  const adherence = calculateAdherence(profile.id, medicines, doseLogs, 7)
  const latestRecovery = recoveryLogs.slice().sort((a, b) => b.date.localeCompare(a.date))[0]
  const completion = lifestyleCompletionRate(profile.id, logs)

  return (
    <div className="space-y-5">
      <Header title="Health" action={<HeartPulse />} />
      <section className="rounded-[2rem] bg-gradient-to-br from-violet-600 via-indigo-500 to-cyan-400 p-5 text-white shadow-2xl">
        <p className="text-sm text-white/80">Active profile</p>
        <h2 className="text-3xl font-black">{profile.name}</h2>
        <div className="mt-4 grid grid-cols-3 gap-2 text-xs font-bold">
          <span className="rounded-2xl bg-white/15 p-2">Recovery<br /><b>{latestRecovery?.recoveryScore ?? '--'}</b></span>
          <span className="rounded-2xl bg-white/15 p-2">Adherence<br /><b>{adherence.adherencePercentage}%</b></span>
          <span className="rounded-2xl bg-white/15 p-2">Lifestyle<br /><b>{completion}%</b></span>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Quick icon={<HeartPulse />} label="Recovery Tracker" onClick={onOpenRecovery} />
        <Quick icon={<Stethoscope />} label="Doctors Near Me" onClick={onOpenDoctors} />
        <Quick icon={<Package />} label="Medical Stores Near Me" onClick={onOpenPharmacies} />
        <Quick icon={<MapPin />} label="Hospitals / Clinics" onClick={onOpenHospitals} />
        <Quick icon={<ClipboardCheck />} label="Doctor Summary" onClick={onOpenDoctorSummary} />
        <Quick icon={<Sparkles />} label="Report AI" onClick={onOpenReportAI} />
      </div>

      <HealthTipCard tip={dailyTip} />
      <Panel>
        <h2 className="text-xl font-black">Suggested reminders</h2>
        <div className="grid gap-2">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.title}
              onClick={() => onSave({ ...blank(), ...suggestion, id: uid('life'), profileId: profile.id, disease: profile.mainCondition || suggestion.disease, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })}
              className="pressable flex items-center justify-between rounded-2xl bg-slate-50 p-3 text-left text-sm font-bold"
            >
              <span className="flex items-center gap-3"><LifestyleIcon category={suggestion.category} />{suggestion.title}</span><PlusIcon />
            </button>
          ))}
        </div>
      </Panel>

      <Panel>
        <h2 className="text-xl font-black">{reminders.some((item) => item.id === draft.id) ? 'Edit reminder' : 'Add custom reminder'}</h2>
        <Input label="Title" value={draft.title} onChange={(value) => setDraft({ ...draft, title: value })} />
        <Input label="Disease / condition" value={draft.disease} onChange={(value) => setDraft({ ...draft, disease: value })} />
        <label className="label">Category</label>
        <select className="input" value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value as LifestyleCategory })}>
          {['water', 'walk', 'meal', 'sleep', 'bp_check', 'sugar_check', 'thyroid', 'custom'].map((item) => <option key={item}>{item}</option>)}
        </select>
        <Input label="Time" type="time" value={draft.time} onChange={(value) => setDraft({ ...draft, time: value })} />
        <label className="label">Days</label>
        <div className="grid grid-cols-2 gap-2">{weekDays.map((day) => <Toggle key={day} active={draft.days.includes(day)} label={day} onClick={() => setDraft({ ...draft, days: draft.days.includes(day) ? draft.days.filter((item) => item !== day) : [...draft.days, day] })} />)}</div>
        <Toggle active={draft.enabled} label={draft.enabled ? 'Enabled' : 'Disabled'} onClick={() => setDraft({ ...draft, enabled: !draft.enabled })} />
        <GradientButton onClick={save} className="w-full">Save Lifestyle Reminder</GradientButton>
      </Panel>

      <SectionTitle title="Lifestyle reminders" />
      {reminders.length ? reminders.map((reminder) => {
        const log = logs.find((item) => item.reminderId === reminder.id && item.date === today && item.scheduledTime === reminder.time)
        return (
          <article key={reminder.id} className="rounded-[1.75rem] bg-white/95 p-4 text-slate-950 shadow-xl">
            <div className="flex items-start gap-3">
              <LifestyleIcon category={reminder.category} />
              <div className="min-w-0 flex-1">
                <h3 className="font-black">{reminder.title}</h3>
                <p className="text-sm text-slate-500">{reminder.time} • {reminder.disease || 'General'} • {reminder.enabled ? 'Enabled' : 'Off'}</p>
              </div>
              {log && <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-black capitalize text-violet-700">{log.status}</span>}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <button onClick={() => onMark(reminder.id, reminder.time, 'done')} className="pressable rounded-2xl bg-emerald-500 py-3 text-xs font-black text-white">Done</button>
              <button onClick={() => onSnooze(reminder)} className="pressable rounded-2xl bg-blue-100 py-3 text-xs font-black text-blue-700">Snooze</button>
              <button onClick={() => onMark(reminder.id, reminder.time, 'skipped')} className="pressable rounded-2xl bg-yellow-100 py-3 text-xs font-black text-yellow-700">Skip</button>
            </div>
            <div className="mt-3 flex gap-2">
              <button onClick={() => setDraft(reminder)} className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700">Edit</button>
              <button onClick={() => onDelete(reminder.id)} className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700">Delete</button>
            </div>
          </article>
        )
      }) : <EmptyState title="No lifestyle reminders" body="Add a suggested or custom wellness reminder for this profile." />}

      <SafetyCopy />
    </div>
  )
}

export function MoreScreen({ onNavigate }: { onNavigate: (screen: Screen) => void }) {
  const items: Array<[string, Screen, typeof Users]> = [
    ['Family Profiles', 'profiles', Users],
    ['Emergency Card', 'emergency', ShieldPlus],
    ['Dose Logs', 'doseLogs', CalendarCheck],
    ['Backup Import / Export', 'backup', Download],
    ['Settings', 'settings', Settings],
  ]
  return (
    <div className="space-y-5">
      <Header title="More" action={<BrandMark compact />} />
      {items.map(([label, target, Icon]) => <button key={label} onClick={() => onNavigate(target)} className="pressable flex w-full items-center justify-between rounded-[1.75rem] bg-white/95 p-4 text-slate-950"><span className="flex items-center gap-3 font-black"><Icon className="text-violet-600" />{label}</span><ChevronRight /></button>)}
      <AlertBox title="Medical disclaimer" body="MediTrack AI helps organize and explain health information. It does not provide diagnosis or replace professional medical advice." />
    </div>
  )
}

export function SettingsScreen({
  settings,
  openAiConfigured,
  placesConfigured,
  isOnline,
  appVersion,
  onClear,
  onEnableNotifications,
  onUpdateSettings,
  onClearReminderHistory,
  onTestAiConnection,
  onTestPlacesConnection,
}: {
  settings: AppSettings
  openAiConfigured: boolean | null
  placesConfigured: boolean | null
  isOnline: boolean
  appVersion: string
  onClear: () => void
  onEnableNotifications: () => void
  onUpdateSettings: (settings: Partial<AppSettings>) => void
  onClearReminderHistory: () => void
  onTestAiConnection: () => Promise<void>
  onTestPlacesConnection: () => Promise<void>
}) {
  const statusLabel = settings.notificationPermission === 'not-asked' ? 'Not asked' : settings.notificationPermission[0].toUpperCase() + settings.notificationPermission.slice(1)
  const [testingAi, setTestingAi] = useState(false)
  const [testingPlaces, setTestingPlaces] = useState(false)

  const testAi = async () => {
    setTestingAi(true)
    try {
      await onTestAiConnection()
    } finally {
      setTestingAi(false)
    }
  }

  const testPlaces = async () => {
    setTestingPlaces(true)
    try {
      await onTestPlacesConnection()
    } finally {
      setTestingPlaces(false)
    }
  }

  return (
    <div className="space-y-5">
      <Header title="Settings" action={<Settings />} />
      <Panel>
        <h2 className="text-xl font-black">App info</h2>
        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="text-sm font-bold text-slate-500">MediTrack AI from Crux</p>
          <p className="text-xl font-black text-slate-900">Version {appVersion}</p>
          <p className="mt-2 text-xs font-semibold text-slate-600">Status: {isOnline ? 'Online' : 'Offline mode'}</p>
        </div>
      </Panel>
      <AlertBox title="App theme" body="Dark premium theme is active. More themes coming soon." />
      <Panel>
        <h2 className="text-xl font-black">OpenAI status</h2>
        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="text-sm font-bold text-slate-500">Backend AI configuration</p>
          <p className={`text-xl font-black ${openAiConfigured ? 'text-emerald-700' : 'text-rose-700'}`}>
            {openAiConfigured === null ? 'Checking...' : openAiConfigured ? 'Configured' : 'Not configured'}
          </p>
          <p className="mt-2 text-xs font-semibold text-slate-600">AI features use secure backend routes. API key is never stored on your device.</p>
        </div>
        <GradientButton onClick={() => void testAi()} className="w-full" disabled={testingAi}>
          {testingAi ? 'Testing...' : 'Test AI connection'}
        </GradientButton>
      </Panel>
      <Panel>
        <h2 className="text-xl font-black">Google Places status</h2>
        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="text-sm font-bold text-slate-500">Nearby care backend configuration</p>
          <p className={`text-xl font-black ${placesConfigured ? 'text-emerald-700' : 'text-rose-700'}`}>
            {placesConfigured === null ? 'Checking...' : placesConfigured ? 'Configured' : 'Not configured'}
          </p>
          <p className="mt-2 text-xs font-semibold text-slate-600">Google Maps API key is used only in secure backend routes.</p>
        </div>
        <GradientButton onClick={() => void testPlaces()} className="w-full" disabled={testingPlaces}>
          {testingPlaces ? 'Testing...' : 'Test Google Places connection'}
        </GradientButton>
      </Panel>
      <Panel>
        <h2 className="text-xl font-black">Reminder settings</h2>
        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="text-sm font-bold text-slate-500">Notification status</p>
          <p className="text-2xl font-black">{statusLabel}</p>
          {settings.notificationPermission === 'denied' && <p className="mt-2 text-sm font-bold text-red-600">Notifications are blocked. Please enable them in Safari/iPhone settings.</p>}
        </div>
        <GradientButton onClick={onEnableNotifications} className="w-full">Enable Notifications</GradientButton>
        <div className="grid grid-cols-2 gap-3">
          <Toggle active={settings.alarmSound} label={`Alarm Sound: ${settings.alarmSound ? 'On' : 'Off'}`} onClick={() => onUpdateSettings({ alarmSound: !settings.alarmSound })} />
          <label>
            <span className="label">Snooze</span>
            <select className="input" value={settings.snoozeMinutes} onChange={(event) => onUpdateSettings({ snoozeMinutes: Number(event.target.value) as AppSettings['snoozeMinutes'] })}>
              {[5, 10, 15, 30].map((item) => <option key={item} value={item}>{item} minutes</option>)}
            </select>
          </label>
        </div>
      </Panel>
      <AlertBox title="Reminder check status" body="Active while the app is open. This PWA does not claim to work exactly like the iPhone Clock app." />
      <Panel>
        <h2 className="text-xl font-black">Install on iPhone</h2>
        <ol className="space-y-2 rounded-2xl bg-slate-50 p-4 text-sm font-semibold text-slate-700">
          <li>1. Open MediTrack AI in Safari</li>
          <li>2. Tap the Share button</li>
          <li>3. Tap Add to Home Screen</li>
          <li>4. Open the app from your Home Screen</li>
          <li>5. Allow notifications for best reminder experience</li>
        </ol>
        <p className="mt-3 text-xs font-semibold text-slate-500">For best reminder experience on iPhone, open MediTrack AI from your Home Screen.</p>
      </Panel>
      <AlertBox title="Privacy note" body="Data is stored locally in your browser for this phase." />
      <AlertBox title="Medical disclaimer" body="MediTrack AI helps organize and explain health information. It does not provide diagnosis or replace professional medical advice. Always consult a qualified doctor or pharmacist before making medical decisions." />
      <AlertBox title="Urgency notice" body="For severe symptoms or emergencies, contact local emergency services immediately." />
      <button onClick={onClearReminderHistory} className="pressable flex w-full items-center justify-center gap-2 rounded-2xl bg-white/95 py-4 font-black text-slate-950"><Trash2 />Clear reminder history</button>
      <button onClick={onClear} className="pressable flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 py-4 font-black text-white"><Trash2 />Clear all local data</button>
    </div>
  )
}

function DoseActionCard({ dose, log, onDose, onOpen, compact = false }: { dose: { medicine: Medicine; date: string; time: string }; log?: DoseLog; onDose: (medicine: Medicine, scheduledTime: string, status: DoseStatus, scheduledDate?: string) => void; onOpen: () => void; compact?: boolean }) {
  const status = log?.status
  const dueNow = !status && isDueNow(dose.time)
  return (
    <section className={`rounded-[1.75rem] border p-4 text-slate-950 shadow-xl ${dueNow ? 'due-now-glow border-cyan-300 bg-white' : 'border-white/10 bg-white/95'}`}>
      <button onClick={onOpen} className="flex w-full items-center gap-3 text-left">
        <TypeVisual medicine={dose.medicine} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase text-emerald-600">{compact ? dose.time : 'Next dose'}</p>
          <h3 className="truncate text-xl font-black">{dose.medicine.name}</h3>
          <p className="text-sm text-slate-500">{dose.medicine.dosage} • {dose.medicine.foodTiming}</p>
        </div>
        {status ? <StatusBadge status={status} /> : <span className={`rounded-full px-3 py-1 text-xs font-black ${dueNow ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{dueNow ? 'Due now' : 'Pending'}</span>}
      </button>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <button onClick={() => onDose(dose.medicine, dose.time, 'taken', dose.date)} className="pressable rounded-2xl bg-emerald-500 py-3 text-xs font-black text-white">Take Now</button>
        <button onClick={() => onDose(dose.medicine, dose.time, 'skipped', dose.date)} className="pressable rounded-2xl bg-slate-100 py-3 text-xs font-black text-slate-700">Skip</button>
        <button onClick={() => onDose(dose.medicine, dose.time, 'snoozed', dose.date)} className="pressable rounded-2xl bg-violet-100 py-3 text-xs font-black text-violet-700">Snooze</button>
      </div>
    </section>
  )
}

function LowStockCard({
  medicine,
  onRefill,
  onFindNearbyPharmacy,
}: {
  medicine: Medicine
  onRefill: (medicineId: string, quantity: number, mode?: 'add' | 'set') => void
  onFindNearbyPharmacy: () => void
}) {
  const prediction = calculateStockPrediction(medicine)
  return (
    <section className="low-stock-pulse rounded-[1.75rem] border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-4 text-slate-950 shadow-xl">
      <div className="flex gap-3">
        <TypeVisual medicine={medicine} />
        <div>
          <h3 className="font-black">{medicine.name}</h3>
          <p className="text-sm text-slate-600">Your medicine may finish in {prediction.daysLeft ?? 0} days. Nearby pharmacy available.</p>
          <p className="mt-1 text-xs font-black text-orange-700">{prediction.lowStockMessage} Refill before {formatFriendlyDate(prediction.refillRecommendedDate)}.</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button onClick={() => onRefill(medicine.id, 10)} className="pressable rounded-2xl bg-orange-500 py-3 text-sm font-black text-white">Refill Now</button>
        <button onClick={onFindNearbyPharmacy} className="pressable rounded-2xl bg-white py-3 text-sm font-black text-orange-700">Find Nearby Pharmacy</button>
      </div>
    </section>
  )
}

function ExpiryAlert({ medicine }: { medicine: Medicine }) {
  const expiry = getExpiryStatus(medicine.expiryDate)
  return (
    <section className="rounded-[1.75rem] bg-white/95 p-4 text-slate-950 shadow-xl">
      <div className="flex items-center gap-3">
        <TypeVisual medicine={medicine} />
        <div>
          <h3 className="font-black">{medicine.name}</h3>
          <span className={`mt-1 inline-flex rounded-full px-3 py-1 text-xs font-black ${expiry.tone}`}>{expiry.label}</span>
          {expiry.safety && <p className="mt-2 text-sm font-bold text-red-700">{expiry.safety}</p>}
        </div>
      </div>
    </section>
  )
}

function LifestyleMiniCard({ reminder, status }: { reminder: LifestyleReminder; status?: LifestyleLogStatus }) {
  return (
    <article className="rounded-[1.5rem] bg-white/95 p-4 text-slate-950 shadow-xl">
      <div className="flex items-center gap-3">
        <LifestyleIcon category={reminder.category} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-black">{reminder.title}</h3>
          <p className="text-sm text-slate-500">{reminder.time} • {reminder.category.replace('_', ' ')}</p>
        </div>
        <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-black capitalize text-blue-700">{status ?? (isDueNow(reminder.time) ? 'Due now' : 'Pending')}</span>
      </div>
    </article>
  )
}

function LifestyleIcon({ category }: { category: LifestyleCategory }) {
  const base = 'grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white shadow-lg'
  if (category === 'water') return <span className={`${base} bg-gradient-to-br from-cyan-400 to-blue-600`}><GlassWater size={21} /></span>
  if (category === 'walk') return <span className={`${base} bg-gradient-to-br from-emerald-400 to-teal-600`}><Footprints size={21} /></span>
  if (category === 'sleep') return <span className={`${base} bg-gradient-to-br from-indigo-500 to-violet-700`}><Moon size={21} /></span>
  if (category === 'meal') return <span className={`${base} bg-gradient-to-br from-orange-400 to-rose-500`}><Utensils size={21} /></span>
  return <span className={`${base} bg-gradient-to-br from-violet-500 to-cyan-400`}><HeartPulse size={21} /></span>
}

function PlusIcon() {
  return <span className="grid h-8 w-8 place-items-center rounded-full bg-violet-100 text-lg font-black text-violet-700">+</span>
}

function lifestyleSuggestions(condition: string): Array<Pick<LifestyleReminder, 'title' | 'disease' | 'category' | 'time' | 'days' | 'enabled'>> {
  const everyDay = [...weekDays]
  if (condition.includes('pcod') || condition.includes('pcos')) {
    return [
      { title: 'Walk 20-30 minutes', disease: 'PCOD/PCOS', category: 'walk', time: '18:30', days: everyDay, enabled: true },
      { title: 'Drink water', disease: 'PCOD/PCOS', category: 'water', time: '11:00', days: everyDay, enabled: true },
      { title: 'Avoid sugary drinks', disease: 'PCOD/PCOS', category: 'meal', time: '16:00', days: everyDay, enabled: true },
      { title: 'Sleep on time', disease: 'PCOD/PCOS', category: 'sleep', time: '22:30', days: everyDay, enabled: true },
      { title: 'Protein-rich meal reminder', disease: 'PCOD/PCOS', category: 'meal', time: '13:00', days: everyDay, enabled: true },
    ]
  }
  if (condition.includes('diabetes') || condition.includes('sugar')) {
    return [
      { title: 'Check blood sugar', disease: 'Diabetes', category: 'sugar_check', time: '08:00', days: everyDay, enabled: true },
      { title: 'Walk after meal', disease: 'Diabetes', category: 'walk', time: '20:30', days: everyDay, enabled: true },
      { title: 'Do not skip meals', disease: 'Diabetes', category: 'meal', time: '13:00', days: everyDay, enabled: true },
      { title: 'Drink water', disease: 'Diabetes', category: 'water', time: '11:00', days: everyDay, enabled: true },
    ]
  }
  if (condition.includes('blood_pressure') || condition.includes('bp') || condition.includes('hypertension')) {
    return [
      { title: 'Check BP', disease: 'Blood Pressure', category: 'bp_check', time: '09:00', days: everyDay, enabled: true },
      { title: 'Low-salt reminder', disease: 'Blood Pressure', category: 'meal', time: '12:30', days: everyDay, enabled: true },
      { title: 'Breathing stress break', disease: 'Blood Pressure', category: 'custom', time: '17:00', days: everyDay, enabled: true },
      { title: 'Hydration reminder', disease: 'Blood Pressure', category: 'water', time: '15:00', days: everyDay, enabled: true },
    ]
  }
  if (condition.includes('thyroid')) {
    return [
      { title: 'Take thyroid medicine empty stomach', disease: 'Thyroid', category: 'thyroid', time: '06:30', days: everyDay, enabled: true },
      { title: 'Wait before tea or coffee', disease: 'Thyroid', category: 'meal', time: '07:00', days: everyDay, enabled: true },
      { title: 'Thyroid test reminder', disease: 'Thyroid', category: 'thyroid', time: '09:30', days: ['Monday'], enabled: true },
    ]
  }
  return [
    { title: 'Drink water', disease: 'General', category: 'water', time: '11:00', days: everyDay, enabled: true },
    { title: 'Walk 20 minutes', disease: 'General', category: 'walk', time: '18:30', days: everyDay, enabled: true },
    { title: 'Sleep on time', disease: 'General', category: 'sleep', time: '22:30', days: everyDay, enabled: true },
    { title: 'Eat balanced meal', disease: 'General', category: 'meal', time: '13:00', days: everyDay, enabled: true },
  ]
}

function HealthTipCard({ tip }: { tip: HealthTip }) {
  return (
    <section className="rounded-[1.75rem] border border-cyan-200/40 bg-gradient-to-br from-cyan-50 to-blue-100 p-4 text-slate-950 shadow-xl">
      <div className="flex items-center gap-3">
        <div className="bell-ring grid h-12 w-12 place-items-center rounded-2xl bg-white text-cyan-500 shadow-lg"><Sparkles size={22} /></div>
        <div>
          <h3 className="font-black">{tip.title}</h3>
          <p className="text-sm leading-5 text-slate-600">{tip.body}</p>
          <p className="mt-1 text-xs font-bold text-slate-500">General wellness tip, not medical advice. Always follow your doctor&apos;s prescription.</p>
        </div>
      </div>
    </section>
  )
}

function RefillModal({ medicine, onClose, onRefill }: { medicine: Medicine; onClose: () => void; onRefill: (medicineId: string, quantity: number, mode?: 'add' | 'set') => void }) {
  const [mode, setMode] = useState<'add' | 'set'>('add')
  const [quantity, setQuantity] = useState(10)
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <section className="fade-in w-full max-w-md rounded-[2rem] bg-white p-5 text-slate-950 shadow-2xl">
        <h2 className="text-2xl font-black">Refill {medicine.name}</h2>
        <p className="mt-1 text-sm text-slate-500">Current stock: {medicine.currentStock}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Toggle active={mode === 'add'} label="Add quantity" onClick={() => setMode('add')} />
          <Toggle active={mode === 'set'} label="New total" onClick={() => setMode('set')} />
        </div>
        <Input label={mode === 'add' ? 'Quantity to add' : 'New total stock'} type="number" value={quantity} onChange={(value) => setQuantity(Number(value))} />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <GradientButton variant="ghost" onClick={onClose}>Cancel</GradientButton>
          <GradientButton onClick={() => (onRefill(medicine.id, quantity, mode), onClose())}>Save Stock</GradientButton>
        </div>
      </section>
    </div>
  )
}

function StreakCard({ stats }: { stats: ReturnType<typeof calculateAdherence> }) {
  const badgeProgress = [
    { label: '3 Day Streak', met: stats.currentStreak >= 3, progress: `${Math.min(stats.currentStreak, 3)}/3` },
    { label: '7 Day Consistency', met: stats.currentStreak >= 7, progress: `${Math.min(stats.currentStreak, 7)}/7` },
    { label: '30 Day Champion', met: stats.currentStreak >= 30, progress: `${Math.min(stats.currentStreak, 30)}/30` },
    { label: 'No Missed Dose Week', met: stats.badges.includes('No Missed Dose Week'), progress: stats.totalMissed === 0 ? 'On track' : `${stats.totalMissed} missed` },
    { label: 'Recovery Warrior', met: stats.badges.includes('Recovery Warrior'), progress: `${stats.adherencePercentage}%` },
  ]
  return (
    <section className="streak-glow rounded-[2rem] border border-violet-300/30 bg-gradient-to-br from-[#201047] to-[#07162f] p-5 text-white shadow-2xl">
      <div className="flex items-center gap-4">
        <div className="grid h-16 w-16 place-items-center rounded-3xl bg-orange-500/20 text-orange-300"><Flame size={34} /></div>
        <div>
          <p className="text-sm text-violet-100">Pill-taking streak</p>
          <h2 className="text-3xl font-black">{stats.currentStreak} days in a row</h2>
          <p className="text-sm text-cyan-200">Best streak: {stats.bestStreak} days</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {badgeProgress.map((badge) => (
          <span key={badge.label} className={`rounded-full px-3 py-1 text-xs font-bold ${badge.met ? 'bg-white/18 text-white' : 'bg-white/8 text-white/60'}`}>
            <Trophy className="mr-1 inline" size={13} />{badge.label} • {badge.progress}
          </span>
        ))}
      </div>
    </section>
  )
}

function ProgressRing({ value, dark = false }: { value: number; dark?: boolean }) {
  return <div className={`grid h-20 w-20 place-items-center rounded-full ${dark ? 'text-slate-950' : 'text-white'}`} style={{ background: `radial-gradient(circle at center, ${dark ? '#fff' : 'rgba(255,255,255,0.16)'} 57%, transparent 59%), conic-gradient(#22d3ee 0 ${value}%, rgba(255,255,255,0.25) ${value}% 100%)` }}><span className="text-xl font-black">{value}%</span></div>
}

function TypeVisual({ medicine, large = false }: { medicine: Medicine; large?: boolean }) {
  const meta = medicineTypeMeta[medicine.type]
  const className = `${large ? 'h-20 w-20 text-4xl' : 'h-14 w-14 text-2xl'} grid shrink-0 place-items-center rounded-3xl bg-gradient-to-br ${meta.tint} shadow-inner`
  if (medicine.type === 'injection') return <div className={className}><Syringe /></div>
  if (medicine.type === 'drops') return <div className={className}><Droplets /></div>
  if (medicine.type === 'capsule') return <div className={className}><Pill /></div>
  return <div className={className}>{meta.visual}</div>
}

function DoseLogRow({ log, profileName }: { log: DoseLog; profileName?: string }) {
  return (
    <article className="rounded-[1.5rem] bg-white/95 p-4 text-slate-950 shadow-xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-black">{log.medicineName}</h3>
          <p className="text-sm text-slate-500">{log.scheduledDate} • scheduled {log.scheduledTime}{log.actualTime ? ` • actual ${log.actualTime}` : ''}</p>
          {profileName && <p className="text-xs text-slate-400">{profileName}</p>}
        </div>
        <StatusBadge status={log.status} />
      </div>
    </article>
  )
}

function StatusBadge({ status }: { status: DoseStatus }) {
  const tones: Record<DoseStatus, string> = {
    taken: 'bg-emerald-100 text-emerald-700',
    skipped: 'bg-slate-100 text-slate-700',
    missed: 'bg-red-100 text-red-700',
    snoozed: 'bg-violet-100 text-violet-700',
  }
  return <span className={`rounded-full px-3 py-1 text-xs font-black capitalize ${tones[status]}`}>{status}</span>
}

function interactionRiskTone(riskLevel: MedicineInteractionResult['riskLevel']) {
  if (riskLevel === 'none_known') return 'bg-emerald-100 text-emerald-700'
  if (riskLevel === 'low') return 'bg-cyan-100 text-cyan-700'
  if (riskLevel === 'medium') return 'bg-amber-100 text-amber-700'
  if (riskLevel === 'high') return 'bg-rose-100 text-rose-700'
  return 'bg-slate-100 text-slate-700'
}

function interactionRiskLabel(riskLevel: MedicineInteractionResult['riskLevel']) {
  if (riskLevel === 'none_known') return 'No known issue'
  if (riskLevel === 'low') return 'Low risk'
  if (riskLevel === 'medium') return 'Medium risk'
  if (riskLevel === 'high') return 'High risk'
  return 'Unknown risk'
}

function DetailChips({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div className="mt-3">
      <p className="text-xs font-black uppercase tracking-wide text-slate-500">{title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.slice(0, 6).map((item) => (
          <span key={item} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}

function findDoseLog(logs: DoseLog[], medicineId: string, time: string) {
  return logs.find((log) => log.medicineId === medicineId && log.scheduledTime === time)
}

function validateMedicine(medicine: Medicine) {
  const errors: string[] = []
  if (!medicine.name.trim()) errors.push('Medicine name is required')
  if (!medicine.times.length) errors.push('At least one time is required')
  if (!medicine.days.length) errors.push('At least one day is required')
  if (medicine.currentStock < 0) errors.push('Stock cannot be negative')
  if (medicine.lowStockLimit < 0) errors.push('Low stock limit cannot be negative')
  if (medicine.endDate && medicine.startDate && medicine.endDate < medicine.startDate) errors.push('End date cannot be before start date')
  return errors
}

function Header({ title, action }: { title: string; action: ReactNode }) {
  return <header className="flex items-center justify-between"><h1 className="text-3xl font-black">{title}</h1><div className="grid min-h-11 min-w-11 place-items-center rounded-2xl bg-white/10 text-white">{action}</div></header>
}

function Panel({ children }: { children: ReactNode }) {
  return <section className="space-y-4 rounded-[2rem] border border-white/10 bg-white/95 p-4 text-slate-950 shadow-xl">{children}</section>
}

function Input({ label, value, onChange, type = 'text' }: { label: string; value: string | number; onChange: (value: string) => void; type?: string }) {
  return <label className="block"><span className="label">{label}</span><input className="input" type={type} value={value} onChange={(event) => onChange(event.target.value)} /></label>
}

function TextArea({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block"><span className="label">{label}</span><textarea className="input min-h-24 resize-none" value={value} onChange={(event) => onChange(event.target.value)} /></label>
}

function Chip({ label, onClick }: { label: string; onClick: () => void }) {
  return <button onClick={onClick} className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700">{label} x</button>
}

function Toggle({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return <button onClick={onClick} className={`rounded-2xl px-3 py-2 text-sm font-bold ${active ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{label}</button>
}

function SectionTitle({ title }: { title: string }) {
  return <h2 className="text-lg font-black">{title}</h2>
}

function AlertBox({ title, body }: { title: string; body: string }) {
  return <section className="rounded-[1.75rem] border border-white/10 bg-white/10 p-4 text-white"><div className="flex gap-3"><AlertTriangle className="text-cyan-300" /><div><h3 className="font-black">{title}</h3><p className="mt-1 text-sm text-slate-300">{body}</p></div></div></section>
}

function Quick({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return <button onClick={onClick} className="pressable rounded-[1.5rem] bg-white/95 p-4 text-left text-sm font-black text-slate-950 shadow-xl"><span className="mb-3 grid h-10 w-10 place-items-center rounded-2xl bg-violet-100 text-violet-600">{icon}</span>{label}</button>
}

function EmergencyLine({ label, value }: { label: string; value?: string }) {
  return <div className="mt-4 rounded-2xl bg-white/15 p-4"><p className="text-sm text-red-100">{label}</p><b className="text-lg">{value || 'Not added'}</b></div>
}

function Metric({ label, value }: { label: string; value: ReactNode }) {
  return <span className="rounded-2xl bg-slate-100 p-3"><b className="block text-lg">{value}</b>{label}</span>
}

function InfoRow({ icon, label }: { icon: ReactNode; label: string }) {
  return <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 text-sm font-semibold"><span className="grid h-8 w-8 place-items-center rounded-xl bg-violet-100 text-violet-600">{icon}</span>{label}</div>
}

function SafetyCopy() {
  return <p className="rounded-2xl border border-white/10 bg-white/10 p-3 text-xs font-semibold leading-5 text-slate-300">MediTrack AI helps organize and explain health information. It does not provide diagnosis or replace professional medical advice. Always consult a qualified doctor or pharmacist before making medical decisions. For severe symptoms or emergencies, contact local emergency services immediately.</p>
}

function labelize(key: string) {
  return key.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase())
}

function blankRecovery(profileId: string): RecoveryLog {
  const now = new Date().toISOString()
  return {
    id: uid('recovery'),
    profileId,
    date: todayIso(),
    symptoms: '',
    painLevel: 5,
    mood: 'okay',
    sleepQuality: 5,
    energyLevel: 5,
    appetite: 'normal',
    notes: '',
    recoveryScore: 60,
    createdAt: now,
    updatedAt: now,
  }
}

function clamp(value: number, min: number, max: number) {
  if (Number.isNaN(value)) return min
  return Math.max(min, Math.min(max, value))
}
