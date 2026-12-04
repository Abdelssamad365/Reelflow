import { useState } from 'react'

/** Profile picture with an initial as fallback when there's no image or it fails to load. */
export function Avatar({ src, name, size = 32 }: { src?: string | null; name?: string | null; size?: number }) {
  const [failed, setFailed] = useState(false)
  const style = { width: size, height: size, fontSize: size * 0.42 }
  if (src && !failed) {
    return <img src={src} alt="" style={style} className="shrink-0 rounded-full object-cover" onError={() => setFailed(true)} />
  }
  return (
    <span style={style} className="grid shrink-0 place-items-center rounded-full bg-bubble font-semibold text-bubble-foreground" aria-hidden="true">
      {(name || '?').charAt(0).toUpperCase()}
    </span>
  )
}
