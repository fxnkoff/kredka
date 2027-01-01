// Planner API: typed wrappers over the `event_*` and `day_note_*` IPC
// commands. Field names mirror the Rust payloads (snake_case) exactly.

import {asRecord, call, parseEmpty} from './ipc'

export type EventKind = 'lesson' | 'meal' | 'nap' | 'walk' | 'break' | 'other'
export type DayNoteScope = 'theme' | 'english'

export interface Event {
    id: number
    group_id: number | null
    kind: EventKind
    title: string | null
    date_start: string
    time_start: string | null
    time_end: string | null
    is_english: boolean
    note: string | null
    created_at: string
    updated_at: string
}

export interface EventInput {
    group_id: number | null
    kind: EventKind
    title: string | null
    date_start: string
    time_start: string | null
    time_end: string | null
    is_english: boolean
    note: string | null
}

export interface DayNote {
    id: number
    group_id: number
    date: string
    scope: DayNoteScope
    content: string
    created_at: string
    updated_at: string
}

export interface DayNoteInput {
    group_id: number
    date: string
    scope: DayNoteScope
    content: string | null
}

const EVENT_KINDS: readonly EventKind[] = ['lesson', 'meal', 'nap', 'walk', 'break', 'other']
const DAY_NOTE_SCOPES: readonly DayNoteScope[] = ['theme', 'english']

function parseEventKind(raw: unknown): EventKind {
    if (typeof raw === 'string' && (EVENT_KINDS as readonly string[]).includes(raw)) {
        return raw as EventKind
    }
    throw new Error('event kind: unexpected payload')
}

function parseDayNoteScope(raw: unknown): DayNoteScope {
    if (typeof raw === 'string' && (DAY_NOTE_SCOPES as readonly string[]).includes(raw)) {
        return raw as DayNoteScope
    }
    throw new Error('day note scope: unexpected payload')
}

export function parseEvent(raw: unknown): Event {
    const e = asRecord(raw, 'event')
    if (
        typeof e.id !== 'number' ||
        (e.group_id !== null && typeof e.group_id !== 'number') ||
        typeof e.date_start !== 'string' ||
        (e.title !== null && typeof e.title !== 'string') ||
        (e.time_start !== null && typeof e.time_start !== 'string') ||
        (e.time_end !== null && typeof e.time_end !== 'string') ||
        typeof e.is_english !== 'boolean' ||
        (e.note !== null && typeof e.note !== 'string') ||
        typeof e.created_at !== 'string' ||
        typeof e.updated_at !== 'string'
    ) {
        throw new Error('event: unexpected payload')
    }
    return {
        id: e.id,
        group_id: e.group_id,
        kind: parseEventKind(e.kind),
        title: e.title,
        date_start: e.date_start,
        time_start: e.time_start,
        time_end: e.time_end,
        is_english: e.is_english,
        note: e.note,
        created_at: e.created_at,
        updated_at: e.updated_at,
    }
}

export function parseDayNote(raw: unknown): DayNote {
    const n = asRecord(raw, 'day note')
    if (
        typeof n.id !== 'number' ||
        typeof n.group_id !== 'number' ||
        typeof n.date !== 'string' ||
        typeof n.content !== 'string' ||
        typeof n.created_at !== 'string' ||
        typeof n.updated_at !== 'string'
    ) {
        throw new Error('day note: unexpected payload')
    }
    return {
        id: n.id,
        group_id: n.group_id,
        date: n.date,
        scope: parseDayNoteScope(n.scope),
        content: n.content,
        created_at: n.created_at,
        updated_at: n.updated_at,
    }
}

function parseEventArray(raw: unknown): Event[] {
    if (!Array.isArray(raw)) {
        throw new Error('event_list: unexpected payload')
    }
    return raw.map(parseEvent)
}

function parseDayNoteArray(raw: unknown): DayNote[] {
    if (!Array.isArray(raw)) {
        throw new Error('day_note_list: unexpected payload')
    }
    return raw.map(parseDayNote)
}

export function eventList(groupId: number | null, from: string, to: string): Promise<Event[]> {
    return call('event_list', parseEventArray, {group_id: groupId, from, to})
}

export function eventCreate(input: EventInput): Promise<Event> {
    return call('event_create', parseEvent, {input})
}

export function eventUpdate(id: number, input: EventInput): Promise<Event> {
    return call('event_update', parseEvent, {id, input})
}

export function eventDelete(id: number): Promise<void> {
    return call('event_delete', parseEmpty, {id})
}

export function dayNoteSet(input: DayNoteInput): Promise<void> {
    return call('day_note_set', parseEmpty, {input})
}

export function dayNoteList(groupId: number | null, from: string, to: string): Promise<DayNote[]> {
    return call('day_note_list', parseDayNoteArray, {group_id: groupId, from, to})
}
