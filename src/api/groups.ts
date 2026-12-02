// Groups API: typed wrappers over the `group_*` IPC commands.
// Field names mirror the Rust payloads (snake_case) exactly.

import { asRecord, call, parseEmpty } from './ipc'

export interface Group {
    id: number
    name: string
    is_english: boolean
    is_own: boolean
    note: string | null
    created_at: string
    updated_at: string
}

export interface GroupInput {
    name: string
    is_english: boolean
    is_own: boolean
    note: string | null
}

export function parseGroup(raw: unknown): Group {
    const g = asRecord(raw, 'group')
    if (
        typeof g.id !== 'number' ||
        typeof g.name !== 'string' ||
        typeof g.is_english !== 'boolean' ||
        typeof g.is_own !== 'boolean' ||
        (g.note !== null && typeof g.note !== 'string') ||
        typeof g.created_at !== 'string' ||
        typeof g.updated_at !== 'string'
    ) {
        throw new Error('group: unexpected payload')
    }
    return {
        id: g.id,
        name: g.name,
        is_english: g.is_english,
        is_own: g.is_own,
        note: g.note,
        created_at: g.created_at,
        updated_at: g.updated_at,
    }
}

function parseGroupArray(raw: unknown): Group[] {
    if (!Array.isArray(raw)) {
        throw new Error('group_list: unexpected payload')
    }
    return raw.map(parseGroup)
}

export function groupList(): Promise<Group[]> {
    return call('group_list', parseGroupArray)
}

export function groupCreate(input: GroupInput): Promise<Group> {
    return call('group_create', parseGroup, { input })
}

export function groupUpdate(id: number, input: GroupInput): Promise<Group> {
    return call('group_update', parseGroup, { id, input })
}

export function groupDelete(id: number): Promise<void> {
    return call('group_delete', parseEmpty, { id })
}

export function groupMarkOwn(id: number): Promise<void> {
    return call('group_mark_own', parseEmpty, { id })
}
