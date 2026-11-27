import { useState } from 'react'
import { ImageOff } from 'lucide-react'

export default function SafeImage({
  src,
  alt = '',
  className = '',
  wrapperClassName = '',
  fallbackText = '',
}) {
  const [state, setState] = useState('loading')

  return (
    <div className={`relative overflow-hidden bg-slate-100 ${wrapperClassName}`}>
      {state === 'loading' && (
        <div className="absolute inset-0 animate-pulse bg-slate-100" aria-hidden />
      )}
      {state === 'error' || !src ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-sky-50 to-emerald-50 text-slate-400">
          <ImageOff size={22} />
          {fallbackText && <span className="text-[11px] px-3 text-center">{fallbackText}</span>}
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onLoad={() => setState('loaded')}
          onError={() => setState('error')}
          className={`${className} transition-opacity duration-500 ${state === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
  )
}
