import { Sparkles } from 'lucide-react'

export function HealthTipCard() {
  return (
    <section className="rounded-[1.75rem] border border-cyan-200/40 bg-gradient-to-br from-cyan-50 to-blue-100 p-4 text-slate-950 shadow-xl">
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-cyan-500 shadow-lg">
          <Sparkles size={22} />
        </div>
        <div>
          <h3 className="font-black">Daily health tip</h3>
          <p className="text-sm leading-5 text-slate-600">Staying hydrated helps your medicines work better.</p>
        </div>
      </div>
    </section>
  )
}
