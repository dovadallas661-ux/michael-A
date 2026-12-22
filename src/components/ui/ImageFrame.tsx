import { useState } from 'react'
import { ImageOff } from 'lucide-react'

export function ImageFrame({
  src,
  alt = '',
  className = '',
}: {
  src: string | null | undefined
  alt?: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-ivory text-muted/60 ${className}`}
        title={src ? 'Image could not be loaded' : 'No image'}
      >
        <ImageOff className="size-5" />
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  )
}
