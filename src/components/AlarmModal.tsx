import { BellRing, Droplets, Footprints, GlassWater, HeartPulse, Moon, Syringe, Utensils } from 'lucide-react'
import type { AlarmTarget, LifestyleCategory } from '../types'
import { medicineTypeMeta } from '../utils/medicine'
import { GradientButton } from './GradientButton'

export function AlarmModal({
  alarm,
  snoozeMinutes,
  onTaken,
  onDone,
  onSnooze,
  onSkip,
}: {
  alarm: AlarmTarget
  snoozeMinutes: number
  onTaken: () => void
  onDone: () => void
  onSnooze: () => void
  onSkip: () => void
}) {
  const isMedicine = alarm.kind === 'medicine'
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-5 backdrop-blur-xl">
      <section className="alarm-pulse w-full max-w-md rounded-[2.25rem] border border-white/20 bg-white/95 p-6 text-center text-slate-950 shadow-2xl">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-[2rem] bg-gradient-to-br from-violet-600 to-cyan-400 text-4xl text-white shadow-xl shadow-violet-500/30">
          {isMedicine ? <MedicineAlarmIcon alarm={alarm} /> : <LifestyleAlarmIcon category={alarm.category} />}
        </div>
        <p className="mt-5 text-xs font-black uppercase tracking-[0.2em] text-violet-600">
          {isMedicine ? 'Medicine Reminder' : 'Wellness Reminder'}
        </p>
        <h2 className="mt-2 text-3xl font-black">
          {isMedicine ? `Time to take ${alarm.medicineName}` : alarm.title}
        </h2>
        <p className="mt-2 text-sm font-semibold text-slate-600">
          {isMedicine ? `${alarm.quantityPerDose} dose • ${alarm.foodTiming}` : `Scheduled wellness check • ${alarm.category.replace('_', ' ')}`}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3 text-sm font-bold">
          <span className="rounded-2xl bg-slate-100 p-3">Time<br /><b>{alarm.scheduledTime}</b></span>
          <span className="rounded-2xl bg-slate-100 p-3">Profile<br /><b>{alarm.profileName}</b></span>
        </div>
        <p className="mt-5 rounded-2xl bg-violet-50 p-3 text-xs font-bold leading-5 text-violet-700">
          {isMedicine ? "Only take as prescribed by your doctor. Always follow your doctor's prescription." : 'For urgent symptoms, contact a doctor or emergency service.'}
        </p>
        <div className="mt-5 grid gap-3">
          <GradientButton onClick={isMedicine ? onTaken : onDone}>{isMedicine ? 'Taken' : 'Done'}</GradientButton>
          <div className="grid grid-cols-2 gap-3">
            <GradientButton variant="ghost" onClick={onSnooze}>Snooze {snoozeMinutes} min</GradientButton>
            <GradientButton variant="danger" onClick={onSkip}>Skip</GradientButton>
          </div>
        </div>
        <BellRing className="mx-auto mt-5 text-violet-500 bell-ring" />
      </section>
    </div>
  )
}

function MedicineAlarmIcon({ alarm }: { alarm: Extract<AlarmTarget, { kind: 'medicine' }> }) {
  if (alarm.medicineType === 'injection') return <Syringe size={38} />
  if (alarm.medicineType === 'drops') return <Droplets size={38} />
  return <span>{medicineTypeMeta[alarm.medicineType].visual}</span>
}

function LifestyleAlarmIcon({ category }: { category: LifestyleCategory }) {
  if (category === 'walk') return <Footprints size={38} />
  if (category === 'water') return <GlassWater size={38} />
  if (category === 'sleep') return <Moon size={38} />
  if (category === 'meal') return <Utensils size={38} />
  return <HeartPulse size={38} />
}

