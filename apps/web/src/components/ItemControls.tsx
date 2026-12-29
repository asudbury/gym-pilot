import { useState } from 'react'
import clsx from 'clsx'
import { Button } from './ui/Button'
import { DecorativeIcon } from './ui/DecorativeIcon'

const spacerClassName =
  'inline-flex min-h-10 min-w-10 items-center justify-center px-3 py-2'

interface ItemControlsProps {
  itemName: string
  onReorder: (direction: 'up' | 'down') => void
  onRemove: () => void
  isFirst: boolean
  isLast: boolean
  removeText: boolean
  className?: string
}

/**
 * Move up, move down and remove buttons for a list item. Removing asks for
 * confirmation first.
 */
export const ItemControls = ({
  itemName,
  onReorder,
  onRemove,
  isFirst,
  isLast,
  removeText,
  className,
}: ItemControlsProps) => {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)

  return (
    <div className={clsx('flex flex-wrap gap-2', className)}>
      {isConfirmingDelete ? (
        <>
          <Button
            onClick={() => setIsConfirmingDelete(false)}
            tone="default"
            className="min-h-10 px-3 py-2"
          >
            <DecorativeIcon icon="close" className="h-4 w-4" />
            <span>Cancel</span>
          </Button>
          <Button
            onClick={() => {
              onRemove()
              setIsConfirmingDelete(false)
            }}
            tone="destructive"
            className="min-h-10 px-3 py-2"
          >
            <DecorativeIcon icon="check" className="h-4 w-4" />
            <span>Confirm</span>
          </Button>
        </>
      ) : (
        <>
          {isFirst ? (
            <span aria-hidden="true" className={spacerClassName} />
          ) : (
            <Button
              tone="default"
              onClick={() => onReorder('up')}
              disabled={isFirst}
              aria-label={`Move ${itemName} up`}
              className="min-h-10 px-3 py-2"
            >
              <DecorativeIcon icon="arrowUp" className="h-4 w-4" />
            </Button>
          )}

          {isLast ? (
            <span aria-hidden="true" className={spacerClassName} />
          ) : (
            <Button
              tone="default"
              onClick={() => onReorder('down')}
              disabled={isLast}
              aria-label={`Move ${itemName} down`}
              className="min-h-10 px-3 py-2"
            >
              <DecorativeIcon icon="arrowDown" className="h-4 w-4" />
            </Button>
          )}
          <Button
            tone="destructive"
            onClick={() => setIsConfirmingDelete(true)}
            className="min-h-10 px-3 py-2"
          >
            <DecorativeIcon icon="trash" className="h-4 w-4" />
            {removeText && 'Remove'}
          </Button>
        </>
      )}
    </div>
  )
}
