// Typed IPC bridge. The core serializes errors as `{ code, message }`
// (see src-tauri/src/error.rs) and every payload is validated at the
// boundary, because `invoke` is `unknown` end to end.

import {invoke} from '@tauri-apps/api/core'

export type IpcErrorCode =
    | 'not_found'
    | 'group_has_children'
    | 'own_group_already_exists'
    | 'invalid_group_id'
    | 'invalid_date'
    | 'invalid_time'
    | 'incomplete_time'
    | 'invalid_time_range'
    | 'invalid_kind'
    | 'invalid_scope'
    | 'empty_name'
    | 'invalid_school_year_range'
    | 'database'
    | 'poisoned'
    | 'group_has_events'
    | 'group_has_day_notes'
    | 'unknown'

export class IpcError extends Error {
    readonly code: IpcErrorCode

    constructor(code: IpcErrorCode, message: string) {
        super(message)
        this.name = 'IpcError'
        this.code = code
    }
}

function toIpcError(raw: unknown): IpcError {
    if (typeof raw === 'object' && raw !== null) {
        const {code, message} = raw as Record<string, unknown>
        if (typeof code === 'string' && typeof message === 'string') {
            return new IpcError(code as IpcErrorCode, message)
        }
    }
    return new IpcError('unknown', raw instanceof Error ? raw.message : String(raw))
}

export async function call<T>(
    command: string,
    parse: (raw: unknown) => T,
    args?: Record<string, unknown>,
): Promise<T> {
    let raw: unknown
    try {
        raw = await invoke(command, args)
    } catch (error) {
        throw toIpcError(error)
    }
    return parse(raw)
}

export function asRecord(raw: unknown, context: string): Record<string, unknown> {
    if (typeof raw !== 'object' || raw === null) {
        throw new Error(`${context}: unexpected payload`)
    }
    return raw as Record<string, unknown>
}

export function parseEmpty(raw: unknown): void {
    if (raw !== null) {
        throw new Error('command result: expected null')
    }
}
