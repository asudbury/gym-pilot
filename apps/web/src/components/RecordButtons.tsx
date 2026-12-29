import ActionButton from './ui/ActionButton'

type RecordButtonsProps = {
  showClassSessionAction?: boolean
  showPTSessionAction?: boolean
  recordText?: string
}

/**
 * Buttons that start recording a class, PT or solo session. The solo button
 * always shows.
 */
function RecordButtons({
  showClassSessionAction = true,
  showPTSessionAction = true,
  recordText = 'Record a',
}: Readonly<RecordButtonsProps>) {
  return (
    <>
      {showClassSessionAction ? (
        <ActionButton
          icon="calendar"
          label={`${recordText} Class session`.trim()}
          mobileLabel={`${recordText} Class`.trim()}
          tone="emerald"
          to="/timetable?prefill=class"
        />
      ) : null}

      {showPTSessionAction ? (
        <ActionButton
          icon="users"
          label={`${recordText} PT session`.trim()}
          mobileLabel={`${recordText} PT`.trim()}
          tone="emerald"
          to="/record-session?type=personal_training"
        />
      ) : null}

      <ActionButton
        icon="dumbbell"
        label={`${recordText} Solo session`.trim()}
        mobileLabel={`${recordText} Solo`.trim()}
        tone="emerald"
        to="/record-session?type=solo"
      />
    </>
  )
}

export default RecordButtons
