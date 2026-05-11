import { Plus } from 'lucide-react'
import type { PatientProfile } from '../types'

export function ProfileSwitcher({
  profiles,
  selectedId,
  onSelect,
  onAdd,
}: {
  profiles: PatientProfile[]
  selectedId: string
  onSelect: (id: string) => void
  onAdd: () => void
}) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2">
      <div className="flex min-w-max gap-2">
        {profiles.map((profile) => (
          <button
            key={profile.id}
            onClick={() => onSelect(profile.id)}
            className={`pressable rounded-full border px-4 py-2 text-sm font-bold transition ${
              selectedId === profile.id
                ? 'border-cyan-300 bg-white text-slate-950 shadow-lg shadow-cyan-400/25'
                : 'border-white/10 bg-white/10 text-white'
            }`}
          >
            {profile.name}
          </button>
        ))}
        <button onClick={onAdd} className="pressable grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-white">
          <Plus size={18} />
        </button>
      </div>
    </div>
  )
}
