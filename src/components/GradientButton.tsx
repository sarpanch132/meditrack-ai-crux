import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { clsx } from 'clsx'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode
  variant?: 'primary' | 'danger' | 'ghost'
}

export function GradientButton({ children, className, variant = 'primary', ...props }: Props) {
  return (
    <button
      className={clsx(
        'pressable inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition disabled:opacity-50',
        variant === 'primary' && 'bg-gradient-to-r from-violet-600 via-indigo-500 to-cyan-400 text-white shadow-lg shadow-violet-600/30',
        variant === 'danger' && 'bg-gradient-to-r from-rose-600 to-red-400 text-white shadow-lg shadow-red-600/30',
        variant === 'ghost' && 'border border-white/10 bg-white/8 text-white',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
