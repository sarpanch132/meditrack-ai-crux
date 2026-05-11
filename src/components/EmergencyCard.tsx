import { Phone } from 'lucide-react'
import type { EmergencyProfile, PatientProfile } from '../types'

export function EmergencyCard({ profile, emergency, onShow }: { profile: PatientProfile; emergency: EmergencyProfile; onShow: () => void }) {
  return (
    <button onClick={onShow} className="pressable w-full rounded-[2rem] border border-red-300/30 bg-gradient-to-br from-red-600 to-rose-500 p-5 text-left text-white shadow-xl shadow-red-600/25">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-red-100">Emergency card</p>
          <h3 className="mt-1 text-2xl font-black">{profile.name}</h3>
        </div>
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/20">
          <Phone size={23} />
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
        <span className="rounded-2xl bg-white/15 p-3">Blood: <b>{emergency.bloodGroup || 'Add'}</b></span>
        <span className="rounded-2xl bg-white/15 p-3">Contact: <b>{emergency.emergencyContactName || 'Add'}</b></span>
      </div>
    </button>
  )
}
