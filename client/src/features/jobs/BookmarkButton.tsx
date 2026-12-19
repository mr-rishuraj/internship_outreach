import { Icon } from '../../components/icons/Icon'
import { Button } from '../../components/ui'
import { useToggleBookmark } from './api'

export interface BookmarkButtonProps {
  jobId: string
  bookmarked: boolean
}

/** Save or unsave a job. Uses aria-pressed so screen readers announce the state. */
export function BookmarkButton({ jobId, bookmarked }: BookmarkButtonProps) {
  const toggle = useToggleBookmark()

  return (
    <Button
      variant="ghost"
      size="sm"
      aria-pressed={bookmarked}
      aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark job'}
      title={bookmarked ? 'Remove bookmark' : 'Bookmark job'}
      className={bookmarked ? 'text-accent' : undefined}
      onClick={() => toggle.mutate({ id: jobId, bookmarked: !bookmarked })}
    >
      <Icon name="bookmark" className={bookmarked ? 'fill-current' : undefined} />
    </Button>
  )
}
