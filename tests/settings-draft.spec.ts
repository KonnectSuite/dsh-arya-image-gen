import { describe, expect, it } from 'vitest'
import { reconcileHostDraft, reconcileHostRecord } from '../src/client/settings-draft.js'

describe('settings drafts survive host snapshots', () => {
  it('lets a clean draft follow the host value', () => {
    expect(reconcileHostDraft('http://127.0.0.1:8188', 'http://127.0.0.1:8188', 'http://192.168.1.20:8188'))
      .toEqual({ value: 'http://192.168.1.20:8188', baseline: 'http://192.168.1.20:8188' })
  })

  it('keeps what the user typed when a host snapshot from an earlier save lands', () => {
    // The user has typed a new header value; the host still reports the old one
    // because the previous write is only now being acknowledged.
    const before = reconcileHostDraft('{"X-Test":"draft"}', '', '')
    expect(before).toEqual({ value: '{"X-Test":"draft"}', baseline: '' })
  })

  it('keeps a dirty draft when the host reports a different value, then follows the host again once caught up', () => {
    const typed = reconcileHostDraft('process', 'auto', 'scheduled-task')
    expect(typed).toEqual({ value: 'process', baseline: 'scheduled-task' })
    // The host accepts the draft's value: the draft is clean again.
    const caughtUp = reconcileHostDraft(typed.value, typed.baseline, 'process')
    expect(caughtUp).toEqual({ value: 'process', baseline: 'process' })
    // A later host change is followed because nothing is pending any more.
    expect(reconcileHostDraft(caughtUp.value, caughtUp.baseline, 'auto'))
      .toEqual({ value: 'auto', baseline: 'auto' })
  })

  it('keeps the typed value visible when the host stays on the old value (refused write)', () => {
    const first = reconcileHostDraft('http://legacy.example:8188', 'http://127.0.0.1:8188', 'http://127.0.0.1:8188')
    expect(first).toEqual({ value: 'http://legacy.example:8188', baseline: 'http://127.0.0.1:8188' })
    // A second snapshot with the same old value (for example after a recovery read) still changes nothing.
    expect(reconcileHostDraft(first.value, first.baseline, 'http://127.0.0.1:8188')).toEqual(first)
  })

  it('reports no change when the host value equals the baseline', () => {
    const draft = { prompt: 'unsaved' }
    const result = reconcileHostDraft(draft, 'auto', 'auto')
    expect(result.value).toBe(draft)
    expect(result.baseline).toBe('auto')
  })

  it('accepts a content equality for lists the host rebuilds on every render', () => {
    const equal = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((item, index) => item === b[index])
    const saved = ['first', 'second']
    const clean = reconcileHostDraft(['first'], ['first'], saved, equal)
    expect(clean.value).toEqual(saved)
    const dirty = reconcileHostDraft(['first', 'mine'], ['first'], saved, equal)
    expect(dirty.value).toEqual(['first', 'mine'])
  })
})

describe('workflow preset drafts survive host snapshots', () => {
  it('adopts clean presets, keeps a dirty one, adds new workflows and drops removed ones', () => {
    const baseline = { A: '', B: 'old preset', Gone: 'x' }
    const current = { A: '', B: 'typed while saving', Gone: 'x' }
    const host = { A: 'from host', B: 'old preset', C: 'new workflow' }
    expect(reconcileHostRecord(current, baseline, host)).toEqual({
      A: 'from host',
      B: 'typed while saving',
      C: 'new workflow',
    })
  })

  it('follows the host once it holds the typed preset', () => {
    const baseline = { A: '' }
    const current = { A: 'cinematic, 35mm' }
    const caughtUp = reconcileHostRecord(current, baseline, { A: 'cinematic, 35mm' })
    expect(caughtUp).toEqual({ A: 'cinematic, 35mm' })
    // Once the host and the draft agree, a later host change is followed.
    expect(reconcileHostRecord(caughtUp, { A: 'cinematic, 35mm' }, { A: 'cleared' })).toEqual({ A: 'cleared' })
  })
})
