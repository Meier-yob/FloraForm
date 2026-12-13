import { Link } from 'react-router'

export function CreateBouquetLink({
  secondary = false,
  className = '',
}: {
  secondary?: boolean
  className?: string
}) {
  return (
    <Link
      to="/studio/new"
      className={`bouquet-cta inline-flex min-h-12 w-fit items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-medium transition-all duration-200 ${
        secondary
          ? 'border border-forest/20 bg-warm-white text-forest hover:border-forest/35 hover:bg-sage-soft'
          : 'bg-forest text-white hover:bg-[#1f3028]'
      } ${className}`}
    >
      <span aria-hidden="true" className="text-[1.15rem] font-light leading-none">+</span>
      Create Bouquet
    </Link>
  )
}
