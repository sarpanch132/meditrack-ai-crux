import type { ReactNode } from 'react'
import type { Screen } from '../types'
import { BottomNav } from './BottomNav'

export function AppLayout({
  children,
  active,
  onNavigate,
}: {
  children: ReactNode
  active: Screen
  onNavigate: (screen: Screen) => void
}) {
  return (
    <div className="min-h-dvh overflow-hidden bg-[#030712] text-white">
      <div className="animated-bg fixed inset-0" />
      <main className="screen-shell relative mx-auto min-h-dvh max-w-md px-4 pb-32 pt-5">{children}</main>
      <BottomNav active={active} onNavigate={onNavigate} />
    </div>
  )
}
