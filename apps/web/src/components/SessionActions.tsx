import RecordButtons from './RecordButtons'
import ActionButton from './ui/ActionButton'

type SessionActionsProps = {
  showViewSessionsButton?: boolean
  showViewWorkoutsTemplateButton?: boolean
  showPersonalBestsButton?: boolean
  showActions?: boolean
  showClassSessionAction?: boolean
  showPTSessionAction?: boolean
  recordText?: string
}

/** Shortcuts for recording sessions and opening the pages about them. */
function SessionActions({
  showViewSessionsButton = true,
  showViewWorkoutsTemplateButton = true,
  showPersonalBestsButton = false,
  showActions = true,
  showClassSessionAction = true,
  showPTSessionAction = true,
  recordText,
}: Readonly<SessionActionsProps>) {
  if (!showActions) {
    return null
  }

  return (
    <div className="flex flex-col gap-3 px-4 sm:flex-row sm:flex-wrap">
      <ActionButton
        icon="apple"
        label="Apple Fitness"
        mobileLabel="Apple Fitness"
        tone="default"
        to="/apple-fitness"
      />

      <RecordButtons
        showClassSessionAction={showClassSessionAction}
        showPTSessionAction={showPTSessionAction}
        recordText={recordText}
      />

      {showViewSessionsButton ? (
        <ActionButton
          icon="tasks"
          label="View sessions"
          mobileLabel="View sessions"
          tone="default"
          to="/sessions"
        />
      ) : null}

      {showPersonalBestsButton ? (
        <ActionButton
          icon="chart"
          label="Personal bests"
          mobileLabel="Personal bests"
          tone="default"
          to="/personal-bests"
        />
      ) : null}

      {showViewWorkoutsTemplateButton ? (
        <ActionButton
          icon="clipboard"
          label="Workout templates"
          mobileLabel="Workout templates"
          tone="default"
          to="/workout-templates"
        />
      ) : null}
    </div>
  )
}

export default SessionActions
