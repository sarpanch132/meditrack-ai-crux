import type { ReactNode } from 'react'

export function StatCard({ label, value, icon }: { label: string; value: string | number; icon: ReactNode }) {
  return (
    <div className="fade-in rounded-3xl border border-white/10 bg-white/95 p-4 text-slate-950 shadow-xl shadow-black/10">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <span className="grid h-9 w-9 place-items-center rounded-2xl bg-violet-100 text-violet-600">{icon}</span>
      </div>
      <p className="mt-4 text-3xl font-black">{value}</p>
    </div>
  )
}
