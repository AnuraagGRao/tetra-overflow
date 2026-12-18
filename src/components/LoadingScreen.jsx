import { useEffect, useRef, useState } from 'react'

export default function LoadingScreen({ onDone }) {
  const [exiting, setExiting] = useState(false)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  useEffect(() => {
    const exitTimer = setTimeout(() => setExiting(true), 600)
    const doneTimer = setTimeout(() => onDoneRef.current?.(), 1020)

    return () => {
      clearTimeout(exitTimer)
      clearTimeout(doneTimer)
    }
  }, [])

  return (
    <div className={`loading-screen${exiting ? ' loading-exit' : ''}`}>
      <div className="loading-inner">
        <div className="loading-app-name">Tetra Overflow Ultra</div>
        <div className="loading-status" role="status" aria-live="polite">
          <span className="loading-spinner" aria-hidden="true" />
          Loading game…
        </div>
      </div>
    </div>
  )
}
