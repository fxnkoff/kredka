// Children API: typed wrappers over the `child_*` IPC commands.
// Field names mirror the Rust payloads (snake_case) exactly.

import { asRecord, call, parseEmpty } from './ipc'

export interface Child {
    id: number
    group_id: number
    first_name: string
    last_name: string | null
    active: boolean
    note: string | null
    created_at: string
    updated_at: string
}

export interface ChildInput {
    group_id: number
    first_name: string
    last_name: string | null
    active: boolean
    note: string | null
}

export function parseChild(raw: unknown): Child {
    const c = asRecord(raw, 'child')
    if (
        typeof c.id !== 'number' ||
        typeof c.group_id !== 'number' ||
        typeof c.first_name !== 'string' ||
        (c.last_name !== null && typeof c.last_name !== 'string') ||
        typeof c.active !== 'boolean' ||
        (c.note !== null && typeof c.note !== 'string') ||
        typeof c.created_at !== 'string' ||
        typeof c.updated_at !== 'string'
    ) {
        throw new Error('child: unexpected payload')
    }
    return {
        id: c.id,
        group_id: c.group_id,
        first_name: c.first_name,
        last_name: c.last_name,
        active: c.active,
        note: c.note,
        created_at: c.created_at,
        updated_at: c.updated_at,
    }
}

function parseChildArray(raw: unknown): Child[] {
    if (!Array.isArray(raw)) {
        throw new Error('child_list: unexpected payload')
    }
    return raw.map(parseChild)
}

export function childList(groupId: number | null): Promise<Child[]> {
    return call('child_list', parseChildArray, { group_id: groupId })
}

export function childCreate(input: ChildInput): Promise<Child> {
    return call('child_create', parseChild, { input })
}

export function childUpdate(id: number, input: ChildInput): Promise<Child> {
    return call('child_update', parseChild, { id, input })
}

export function childDelete(id: number): Promise<void> {
    return call('child_delete', parseEmpty, { id })
}
