import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MOCK_DRAFTS, MOCK_MESSAGES } from '../../mock/pipeline'
import { delay } from '../../mock/delay'
import type { OutreachDraft, OutreachMessage, OutreachStyle } from '../../types/domain'

// PLACEHOLDER API (docs/API.md §10). Stage 3 replaces these with real requests
// and adds AI generation. Nothing here sends real email.

export const outreachKeys = {
  drafts: ['outreach', 'drafts'] as const,
  messages: ['outreach', 'messages'] as const,
}

export async function fetchDrafts(): Promise<OutreachDraft[]> {
  await delay()
  return MOCK_DRAFTS.map((draft) => ({ ...draft }))
}

export async function fetchMessages(): Promise<OutreachMessage[]> {
  await delay(200)
  return MOCK_MESSAGES.map((message) => ({ ...message }))
}

export interface DraftEdits {
  subject: string
  body: string
  style: OutreachStyle
}

export async function saveDraft(id: string, edits: DraftEdits): Promise<void> {
  await delay(200)
  const draft = MOCK_DRAFTS.find((item) => item.id === id)
  if (!draft) throw new Error(`Draft ${id} not found`)
  Object.assign(draft, edits, { updatedAt: new Date().toISOString() })
}

/** Marks a draft as sent. For email this is the step that calls Gmail (Stage 3.3). */
export async function markDraftSent(id: string): Promise<void> {
  await delay(500)
  const draft = MOCK_DRAFTS.find((item) => item.id === id)
  if (!draft) throw new Error(`Draft ${id} not found`)
  draft.status = 'SENT'
  draft.updatedAt = new Date().toISOString()
  MOCK_MESSAGES.unshift({
    id: `msg-${Date.now()}`,
    company: draft.company,
    direction: 'OUTBOUND',
    channel: draft.channel,
    subject: draft.subject,
    occurredAt: new Date().toISOString(),
  })
}

export function useDrafts() {
  return useQuery({ queryKey: outreachKeys.drafts, queryFn: fetchDrafts })
}

export function useMessages() {
  return useQuery({ queryKey: outreachKeys.messages, queryFn: fetchMessages })
}

export function useSaveDraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, edits }: { id: string; edits: DraftEdits }) => saveDraft(id, edits),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: outreachKeys.drafts })
    },
  })
}

export function useMarkDraftSent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => markDraftSent(id),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: outreachKeys.drafts })
      void queryClient.invalidateQueries({ queryKey: outreachKeys.messages })
      void queryClient.invalidateQueries({ queryKey: ['pipeline'] })
    },
  })
}
