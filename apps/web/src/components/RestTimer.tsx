import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { REST_TIMER_SECONDS_KEY } from '../constants/storageKeys'
import {
  formatRestTime,
  getRemainingSeconds,
  resolveSavedRestSeconds,
  REST_PRESETS,
} from '../features/rest-timer/domain/restTimer'
import { Button } from './ui/Button'

/** The last rest length used, or the default when none can be read. */
function readSavedSeconds() {
  try {
    return resolveSavedRestSeconds(localStorage.getItem(REST_TIMER_SECONDS_KEY))
  } catch {
    return resolveSavedRestSeconds(null)
  }
}

/** Remembers the rest length for next time. */
function saveSeconds(seconds: number) {
  try {
    localStorage.setItem(REST_TIMER_SECONDS_KEY, String(seconds))
  } catch {
    // Remembering the last rest length is optional
  }
}

/** Plays three short beeps; does nothing without an audio context. */
function playBeep(audio: AudioContext | null) {
  if (!audio) {
    return
  }

  for (const delay of [0, 0.3, 0.6]) {
    const startAt = audio.currentTime + delay
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.frequency.value = 880
    gain.gain.value = 0.2
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(startAt)
    oscillator.stop(startAt + 0.15)
  }
}

/** A countdown for resting between sets, which beeps and vibrates at the end. */
export function RestTimer({
  className = '',
}: Readonly<{ className?: string }>) {
  const [seconds, setSeconds] = useState(readSavedSeconds)
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [remaining, setRemaining] = useState(0)
  const [isFinished, setIsFinished] = useState(false)
  const audioRef = useRef<AudioContext | null>(null)

  useEffect(() => {
    if (endsAt === null) {
      return
    }

    // Count from the end time, because browsers pause timers in the background
    const tick = () => {
      const nextRemaining = getRemainingSeconds(endsAt, Date.now())
      setRemaining(nextRemaining)
      if (nextRemaining === 0) {
        setEndsAt(null)
        setIsFinished(true)
        playBeep(audioRef.current)
        navigator.vibrate?.([200, 100, 200])
      }
    }

    tick()
    const interval = globalThis.setInterval(tick, 250)
    return () => globalThis.clearInterval(interval)
  }, [endsAt])

  const isRunning = endsAt !== null

  // Keep the screen on, because a locked phone can't sound the alert
  useEffect(() => {
    if (!isRunning) {
      return
    }

    let isActive = true
    let lock: WakeLockSentinel | null = null
    navigator.wakeLock
      ?.request('screen')
      .then((nextLock) => {
        if (isActive) {
          lock = nextLock
        } else {
          void nextLock.release()
        }
      })
      .catch(() => undefined)

    return () => {
      isActive = false
      void lock?.release()
    }
  }, [isRunning])

  useEffect(() => () => void audioRef.current?.close(), [])

  const start = (nextSeconds: number) => {
    // Browsers only allow sound that is set up during a tap
    if (typeof AudioContext !== 'undefined') {
      audioRef.current ??= new AudioContext()
      void audioRef.current.resume()
    }
    setSeconds(nextSeconds)
    saveSeconds(nextSeconds)
    setRemaining(nextSeconds)
    setIsFinished(false)
    setEndsAt(Date.now() + nextSeconds * 1000)
  }

  return (
    <section
      aria-label="Rest timer"
      className={clsx(
        'rounded-2xl border p-3 text-slate-900 dark:text-slate-100',
        isFinished
          ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950'
          : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800',
        // Stay in view below the header while scrolling through exercises
        isRunning && 'sticky top-18 z-20 shadow-md',
        className,
      )}
    >
      {isRunning ? (
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm text-slate-600 dark:text-slate-300">
              Resting
            </div>
            <div
              role="timer"
              className="text-3xl font-semibold leading-tight tabular-nums"
            >
              {formatRestTime(remaining)}
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              tone="chip"
              className="min-h-10"
              onClick={() => setEndsAt(endsAt + 30_000)}
            >
              +30s
            </Button>
            <Button
              tone="chip"
              className="min-h-10"
              onClick={() => setEndsAt(null)}
            >
              Stop
            </Button>
          </div>
        </div>
      ) : (
        <>
          <output className="block text-sm font-medium">
            {isFinished ? 'Rest over. Time for your next set.' : 'Rest timer'}
          </output>
          <div className="mt-2 grid grid-cols-4 gap-2 sm:flex">
            {REST_PRESETS.map((preset) => (
              <Button
                key={preset}
                tone={preset === seconds ? 'chip-blue' : 'chip'}
                className="min-h-10"
                aria-label={`Start ${formatRestTime(preset)} rest`}
                onClick={() => start(preset)}
              >
                {formatRestTime(preset)}
              </Button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
