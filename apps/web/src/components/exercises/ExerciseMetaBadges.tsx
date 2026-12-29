import type { ReactNode } from 'react'
import { keysForLabels } from '../../utils/arrayUtils'
import { getToneClass, type ToneName } from '../toneClasses'

type BadgeTone = ToneName

type InfoPillProps = {
  children: ReactNode
  tone?: BadgeTone
  className?: string
}

/** A small coloured pill holding one detail. */
function InfoPill({
  children,
  tone = 'default',
  className,
}: Readonly<InfoPillProps>) {
  const toneClassName = getToneClass(tone, className)
  return (
    <span className={toneClassName.replace('cursor-pointer ', '')}>
      {children}
    </span>
  )
}

type ExerciseMetaBadgesProps = {
  values: string[]
  tones?: BadgeTone[]
  className?: string
  pillClassName?: string
}

/** Pills for an exercise's details, such as body part and equipment. */
export function ExerciseMetaBadges({
  values,
  tones,
  className,
  pillClassName,
}: Readonly<ExerciseMetaBadgesProps>) {
  const keys = keysForLabels(values)

  return (
    <div
      className={['flex flex-wrap gap-2', className].filter(Boolean).join(' ')}
    >
      {values.map((value, index) => (
        <InfoPill
          key={keys[index]}
          tone={tones?.[index] ?? 'default'}
          className={pillClassName}
        >
          {value}
        </InfoPill>
      ))}
    </div>
  )
}
