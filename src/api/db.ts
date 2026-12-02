import { asRecord, call } from './ipc'

export interface DbVersionInfo {
    schema_version: number
    sqlite_version: string
}

function parseDbVersionInfo(raw: unknown): DbVersionInfo {
    const v = asRecord(raw, 'db_version')
    if (typeof v.schema_version !== 'number' || typeof v.sqlite_version !== 'string') {
        throw new Error('db_version: unexpected payload')
    }
    return { schema_version: v.schema_version, sqlite_version: v.sqlite_version }
}

export async function dbVersion(): Promise<DbVersionInfo> {
    return call('db_version', parseDbVersionInfo)
}
