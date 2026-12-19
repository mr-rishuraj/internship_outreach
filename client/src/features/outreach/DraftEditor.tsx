import { useState } from 'react'
import { Badge, Button, Dialog, Field, Input, Select, Textarea } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import type { OutreachDraft, OutreachStyle } from '../../types/domain'
import { useMarkDraftSent, useSaveDraft } from './api'
import { CHANNEL_LABELS, DRAFT_STATUS_LABELS, DRAFT_STATUS_VARIANTS, STYLE_OPTIONS } from './labels'

export interface DraftEditorProps {
  draft: OutreachDraft
}

/**
 * Edit one draft. Mount it with key={draft.id} so local edits reset when another
 * draft is selected. Regenerate is shown but disabled until AI generation (Stage 3.2).
 */
export function DraftEditor({ draft }: DraftEditorProps) {
  const [style, setStyle] = useState<OutreachStyle>(draft.style)
  const [subject, setSubject] = useState(draft.subject)
  const [body, setBody] = useState(draft.body)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const save = useSaveDraft()
  const markSent = useMarkDraftSent()

  const isEmail = draft.channel === 'EMAIL'
  const locked = draft.status === 'SENT' || draft.status === 'DISCARDED' || draft.status === 'SENDING'
  const dirty = style !== draft.style || subject !== draft.subject || body !== draft.body
  const recipient = draft.contactName ? `${draft.contactName} at ${draft.company.name}` : draft.company.name

  async function copyBody() {
    await navigator.clipboard.writeText(body)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  function confirmSend() {
    markSent.mutate(draft.id, { onSuccess: () => setConfirmOpen(false) })
  }

  return (
    <section aria-labelledby="draft-title" className="flex flex-col gap-5 rounded-card border border-border bg-surface p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="draft-title" className="text-base font-semibold">
            {recipient}
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
            <Badge variant="accent">{CHANNEL_LABELS[draft.channel]}</Badge>
            <Badge variant={DRAFT_STATUS_VARIANTS[draft.status]}>{DRAFT_STATUS_LABELS[draft.status]}</Badge>
          </div>
        </div>
        <Button variant="secondary" size="sm" disabled title="AI generation arrives in Stage 3.2">
          <Icon name="plus" size={14} /> Regenerate
        </Button>
      </header>

      {draft.status === 'SEND_FAILED' ? (
        <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          The last send may or may not have gone through. Check your Gmail Sent folder before trying again.
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-[1fr_200px]">
        {isEmail ? (
          <Field id="draft-subject" label="Subject">
            <Input id="draft-subject" value={subject} disabled={locked} onChange={(e) => setSubject(e.target.value)} />
          </Field>
        ) : (
          <div />
        )}
        <Field id="draft-style" label="Style">
          <Select id="draft-style" value={style} disabled={locked} onChange={(e) => setStyle(e.target.value as OutreachStyle)}>
            {STYLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field id="draft-body" label={isEmail ? 'Message' : 'Direct message'} hint="Read it through before sending. Nothing is sent until you confirm.">
        <Textarea id="draft-body" className="min-h-64" value={body} disabled={locked} onChange={(e) => setBody(e.target.value)} />
      </Field>

      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        <Button variant="ghost" disabled={!dirty || locked || save.isPending} onClick={() => save.mutate({ id: draft.id, edits: { subject, body, style } })}>
          {save.isPending ? 'Saving…' : 'Save changes'}
        </Button>
        {isEmail ? (
          <Button variant="primary" disabled={locked || dirty} title={dirty ? 'Save your changes before sending' : undefined} onClick={() => setConfirmOpen(true)}>
            Send email
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={() => void copyBody()}>
              {copied ? 'Copied' : 'Copy message'}
            </Button>
            <Button variant="primary" disabled={locked} onClick={() => markSent.mutate(draft.id)}>
              Mark as sent
            </Button>
          </>
        )}
      </footer>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Send this email?"
        description={`It will go to ${recipient} from your Gmail account. This cannot be undone.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" disabled={markSent.isPending} onClick={confirmSend}>
              {markSent.isPending ? 'Sending…' : 'Send email'}
            </Button>
          </>
        }
      >
        <p className="text-sm font-medium">{subject}</p>
        <p className="mt-2 line-clamp-4 whitespace-pre-line text-sm text-text-muted">{body}</p>
      </Dialog>
    </section>
  )
}
