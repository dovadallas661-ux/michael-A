import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

type Variant = 'primary' | 'gold' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
  children?: ReactNode
}

const variants: Record<Variant, string> = {
  primary: 'bg-ink text-[#f3eee6] hover:bg-[#2a2521] border-ink',
  gold: 'bg-gold text-white hover:bg-gold-dark border-gold',
  secondary: 'bg-transparent text-ink hover:bg-ivory border-line-strong',
  ghost: 'bg-transparent text-ink-soft hover:bg-ivory hover:text-ink border-transparent',
  danger: 'bg-danger text-white hover:bg-[#8c3f39] border-danger',
}

const sizes: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-[11px] gap-1.5 tracking-[0.04em]',
  md: 'px-4 py-2.5 text-[12px] gap-2 tracking-[0.04em]',
  lg: 'px-6 py-3 text-[12px] gap-2 tracking-[0.06em]',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}: Props) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center border font-medium uppercase transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/30 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}
