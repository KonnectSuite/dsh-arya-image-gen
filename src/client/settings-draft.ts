/**
 * Editable settings drafts that follow host snapshots without losing typing.
 *
 * The settings card keeps a local draft of every field so typing never waits
 * on the settings service. Snapshots arrive asynchronously — an earlier save
 * landing, another settings surface, a re-read after the host changed — and
 * must never overwrite a field the user is editing. A draft is "clean" while
 * it still equals the host value it was last seeded from; only a clean draft
 * follows a new host value. A dirty draft is kept as typed, and becomes clean
 * again once the host reports the value the draft holds.
 */
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'

export type DraftEqual<T> = (a: T, b: T) => boolean

/** What one draft shows, and the host baseline it is now measured against, when the host reports `host`. */
export function reconcileHostDraft<T>(
  draft: T,
  baseline: T,
  host: T,
  equal: DraftEqual<T> = Object.is,
): { value: T; baseline: T } {
  if (equal(host, baseline)) return { value: draft, baseline }
  if (equal(draft, baseline)) return { value: host, baseline: host }
  return { value: draft, baseline: host }
}

/** The same rule for a keyed record of string drafts, such as workflow presets by workflow name. */
export function reconcileHostRecord(
  current: Record<string, string>,
  baseline: Record<string, string>,
  host: Record<string, string>,
): Record<string, string> {
  const next: Record<string, string> = {}
  for (const [key, hostValue] of Object.entries(host)) {
    const previous = baseline[key] ?? ''
    const draft = current[key] ?? ''
    next[key] = draft === previous ? hostValue : draft
  }
  return next
}

/** Local draft of one host-backed value; see reconcileHostDraft. */
export function useHostDraft<T>(host: T, equal: DraftEqual<T> = Object.is): [T, Dispatch<SetStateAction<T>>] {
  const [draft, setDraft] = useState(host)
  const baseline = useRef(host)
  useEffect(() => {
    const previous = baseline.current
    if (equal(previous, host)) return
    baseline.current = host
    setDraft(current => reconcileHostDraft(current, previous, host, equal).value)
  }, [host, equal])
  return [draft, setDraft]
}

/** Local drafts of a keyed record; see reconcileHostRecord. */
export function useHostRecordDraft(host: Record<string, string>): [Record<string, string>, Dispatch<SetStateAction<Record<string, string>>>] {
  const [draft, setDraft] = useState(host)
  const baseline = useRef(host)
  const key = JSON.stringify(host)
  const baselineKey = useRef(key)
  useEffect(() => {
    if (key === baselineKey.current) return
    const previous = baseline.current
    baselineKey.current = key
    baseline.current = host
    setDraft(current => reconcileHostRecord(current, previous, host))
  }, [key])
  return [draft, setDraft]
}
