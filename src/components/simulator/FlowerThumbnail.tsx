import type { FlowerVariant } from '../../types/bouquet'

export function FlowerThumbnail({ variant, large = false }: { variant: FlowerVariant; large?: boolean }) {
  return (
    <img
      src={variant.thumbnailUrl}
      alt={large ? variant.name : ''}
      width={large ? 128 : 44}
      height={large ? 128 : 44}
      className={large ? 'studio-thumbnail-large' : 'studio-thumbnail'}
      draggable={false}
    />
  )
}
