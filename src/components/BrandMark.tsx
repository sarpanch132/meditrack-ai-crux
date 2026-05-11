export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`${compact ? 'h-12 w-12' : 'h-24 w-24'} relative logo-glow shrink-0`}>
        <div className="absolute inset-2 rotate-45 rounded-[42%_42%_12%_42%] bg-gradient-to-br from-fuchsia-400 via-blue-500 to-cyan-300 shadow-2xl shadow-cyan-400/30" />
        <div className="absolute bottom-3 right-1 h-9 w-14 -rotate-45 rounded-full bg-white shadow-xl shadow-white/30">
          <span className="absolute left-5 top-1 text-lg font-black text-sky-400">+</span>
          <span className="absolute bottom-1 left-1 h-1 w-12 rounded-full bg-blue-500" />
        </div>
      </div>
      {!compact && (
        <div>
          <h1 className="text-4xl font-black tracking-normal text-white">
            MediTrack <span className="gradient-text">AI</span>
          </h1>
          <p className="mt-1 text-center text-lg tracking-[0.18em] text-slate-400">from Crux</p>
        </div>
      )}
    </div>
  )
}
