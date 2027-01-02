import {describe, expect, it, vi} from 'vitest'

const invokeMock = vi.hoisted(() => vi.fn())
vi.mock('@tauri-apps/api/core', () => ({invoke: invokeMock}))

import {call, IpcError, parseEmpty} from '../ipc'
import {eventList, parseDayNote, parseEvent} from '../planner'

const validEvent = {
    id: 1,
    group_id: 1,
    kind: 'lesson',
    title: 'Temat',
    date_start: '2026-12-07',
    time_start: '09:00',
    time_end: '10:15',
    is_english: false,
    note: null,
    created_at: '2026-12-03T10:00:00Z',
    updated_at: '2026-12-03T10:00:00Z',
}

const validDayNote = {
    id: 1,
    group_id: 1,
    date: '2026-12-07',
    scope: 'theme',
    content: 'Zima w przedszkolu',
    created_at: '2026-12-03T10:00:00Z',
    updated_at: '2026-12-03T10:00:00Z',
}

describe('planner payload validation', () => {
    it('parses a valid event', () => {
        expect(parseEvent(validEvent).kind).toBe('lesson')
    })

    it('parses a shared event with a null group id', () => {
        expect(parseEvent({...validEvent, group_id: null}).group_id).toBeNull()
    })

    it('rejects an event with a missing group id', () => {
        const broken = {...validEvent} as Record<string, unknown>
        delete broken.group_id
        expect(() => parseEvent(broken)).toThrow('unexpected payload')
    })

    it('parses an event with a null title', () => {
        expect(parseEvent({...validEvent, title: null}).title).toBeNull()
    })

    it('rejects an event with null times', () => {
        expect(() => parseEvent({...validEvent, time_start: null, time_end: null})).toThrow(
            'unexpected payload',
        )
    })

    it('rejects an event with an unknown or removed kind', () => {
        expect(() => parseEvent({...validEvent, kind: 'trip'})).toThrow('unexpected payload')
        expect(() => parseEvent({...validEvent, kind: 'walk'})).toThrow('unexpected payload')
    })

    it('rejects an event with a non-boolean english flag', () => {
        expect(() => parseEvent({...validEvent, is_english: 'yes'})).toThrow('unexpected payload')
    })

    it('parses a valid day note', () => {
        expect(parseDayNote(validDayNote).scope).toBe('theme')
    })

    it('rejects a day note with an unknown scope', () => {
        expect(() => parseDayNote({...validDayNote, scope: 'holiday'})).toThrow('unexpected payload')
    })

    it('rejects a day note missing content', () => {
        const broken = {...validDayNote} as Record<string, unknown>
        delete broken.content
        expect(() => parseDayNote(broken)).toThrow('unexpected payload')
    })
})

describe('planner commands', () => {
    it('sends list ranges with snake_case arguments', async () => {
        invokeMock.mockResolvedValueOnce([])
        await eventList(null, '2026-12-07', '2026-12-11')
        expect(invokeMock).toHaveBeenCalledWith('event_list', {
            group_id: null,
            from: '2026-12-07',
            to: '2026-12-11',
        })
    })

    it('maps planner core errors to their new codes', async () => {
        invokeMock.mockRejectedValueOnce({
            code: 'invalid_time_range',
            message: 'time_end must be later than time_start',
        })
        const error = await call('event_delete', parseEmpty, {id: 1}).catch((e) => e)
        expect(error).toBeInstanceOf(IpcError)
        expect(error.code).toBe('invalid_time_range')
    })
})
