import { invoke } from '@tauri-apps/api/core'

export interface DbVersionInfo {
    schema_version: number
    sqlite_version: string
}

function parseDbVersionInfo(raw: unknown): DbVersionInfo {
    if (typeof raw !== 'object' || raw === null) {
        throw new Error('db_version: unexpected payload')
    }
    const { schema_version, sqlite_version } = raw as Record<string, unknown>
    if (typeof schema_version !== 'number' || typeof sqlite_version !== 'string') {
        throw new Error('db_version: unexpected payload')
    }
    return { schema_version, sqlite_version }
}

export async function dbVersion(): Promise<DbVersionInfo> {
    const raw: unknown = await invoke('db_version')
    return parseDbVersionInfo(raw)
}