import { CalendarDays, HeartPulse, Home, Menu, ScanLine } from 'lucide-react'
import type { Screen } from '../types'

const tabs: Array<{ id: Screen; label: string; icon: typeof Home }> = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'medicines', label: 'Medicines', icon: CalendarDays },
  { id: 'health', label: 'Health', icon: HeartPulse },
  { id: 'more', label: 'More', icon: Menu },
]

export function BottomNav({ active, onNavigate }: { active: Screen; onNavigate: (screen: Screen) => void }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md px-4 pb-4">
      <div className="relative grid grid-cols-5 items-center rounded-[2rem] border border-white/10 bg-white/90 p-2 text-slate-500 shadow-2xl shadow-black/30 backdrop-blur-xl">
        {tabs.slice(0, 2).map((tab) => (
          <NavButton key={tab.id} tab={tab} active={active === tab.id} onNavigate={onNavigate} />
        ))}
        <button
          aria-label="Scan medicine"
          onClick={() => onNavigate('scan')}
          className={`pressable mx-auto -mt-8 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-cyan-400 text-white shadow-xl shadow-violet-500/50 ring-4 ring-white ${
            active === 'scan' ? 'drop-shadow-[0_0_16px_rgba(34,211,238,0.9)]' : ''
          }`}
        >
          <ScanLine size={28} />
        </button>
        {tabs.slice(2).map((tab) => (
          <NavButton key={tab.id} tab={tab} active={active === tab.id} onNavigate={onNavigate} />
        ))}
      </div>
    </nav>
  )
}

function NavButton({
  tab,
  active,
  onNavigate,
}: {
  tab: { id: Screen; label: string; icon: typeof Home }
  active: boolean
  onNavigate: (screen: Screen) => void
}) {
  const Icon = tab.icon
  return (
    <button
      onClick={() => onNavigate(tab.id)}
      className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[11px] font-semibold transition ${
        active ? 'text-violet-600 drop-shadow-[0_0_12px_rgba(124,58,237,0.75)]' : ''
      }`}
    >
      <Icon size={19} />
      {tab.label}
    </button>
  )
}
