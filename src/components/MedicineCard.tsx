import { Edit3, PackagePlus, Trash2 } from 'lucide-react'
import type { Medicine, MedicineInteractionResult } from '../types'
import { calculateStockPrediction, formatFriendlyDate, getExpiryStatus } from '../utils/intelligence'
import { medicineTypeMeta } from '../utils/medicine'

export function MedicineCard({
  medicine,
  onOpen,
  onEdit,
  onDelete,
  onRefill,
  interaction,
}: {
  medicine: Medicine
  onOpen: () => void
  onEdit: () => void
  onDelete: () => void
  onRefill: () => void
  interaction?: MedicineInteractionResult
}) {
  const meta = medicineTypeMeta[medicine.type]
  const prediction = calculateStockPrediction(medicine)
  const expiry = getExpiryStatus(medicine.expiryDate)

  return (
    <article className="fade-in rounded-[1.75rem] border border-white/10 bg-white/95 p-4 text-slate-950 shadow-xl shadow-black/10">
      <button onClick={onOpen} className="flex w-full gap-4 text-left">
        <div className={`grid h-16 w-16 shrink-0 place-items-center rounded-3xl bg-gradient-to-br ${meta.tint} text-3xl shadow-inner`}>
          {meta.visual}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="truncate text-lg font-black">{medicine.name}</h3>
              <p className="text-sm text-slate-500">
                {medicine.dosage || 'Dose not set'} • {medicine.foodTiming}
              </p>
            </div>
            <p className="text-xs font-bold text-slate-500">{medicine.times.join(', ')}</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
            <span className="rounded-full bg-violet-100 px-3 py-1 text-violet-700">{meta.label}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">Stock: {medicine.currentStock}</span>
            {prediction.isLowStock && <span className="rounded-full bg-orange-100 px-3 py-1 text-orange-700">Low stock</span>}
            <span className={`rounded-full px-3 py-1 ${expiry.tone}`}>{expiry.label}</span>
            {interaction && (
              <>
                <span className="rounded-full bg-cyan-100 px-3 py-1 text-cyan-700">AI checked</span>
                <span className={`rounded-full px-3 py-1 ${riskTone(interaction.riskLevel)}`}>
                  {riskLabel(interaction.riskLevel)}
                </span>
              </>
            )}
          </div>
          <p className="mt-3 line-clamp-2 text-xs text-slate-500">
            {prediction.daysLeft === null ? 'No stock prediction yet' : `May finish in ${prediction.daysLeft} days • Refill before ${formatFriendlyDate(prediction.refillRecommendedDate)}`}
          </p>
        </div>
      </button>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <button onClick={onEdit} className="pressable rounded-2xl bg-slate-100 py-3 text-xs font-bold text-slate-700"><Edit3 className="mx-auto" size={17} />Edit</button>
        <button onClick={onRefill} className="pressable rounded-2xl bg-blue-100 py-3 text-xs font-bold text-blue-700"><PackagePlus className="mx-auto" size={17} />Refill</button>
        <button onClick={onDelete} className="pressable rounded-2xl bg-rose-100 py-3 text-xs font-bold text-rose-700"><Trash2 className="mx-auto" size={17} />Delete</button>
      </div>
    </article>
  )
}

function riskLabel(level: MedicineInteractionResult['riskLevel']) {
  if (level === 'none_known') return 'No known issue'
  if (level === 'low') return 'Low risk'
  if (level === 'medium') return 'Medium risk'
  if (level === 'high') return 'High risk'
  return 'Unknown risk'
}

function riskTone(level: MedicineInteractionResult['riskLevel']) {
  if (level === 'none_known') return 'bg-emerald-100 text-emerald-700'
  if (level === 'low') return 'bg-blue-100 text-blue-700'
  if (level === 'medium') return 'bg-amber-100 text-amber-700'
  if (level === 'high') return 'bg-rose-100 text-rose-700'
  return 'bg-slate-100 text-slate-700'
}
