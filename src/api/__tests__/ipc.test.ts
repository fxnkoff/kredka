import { describe, expect, it, vi } from 'vitest'

const invokeMock = vi.hoisted(() => vi.fn())
vi.mock('@tauri-apps/api/core', () => ({ invoke: invokeMock }))

import { asRecord, call, parseEmpty, IpcError } from '../ipc'
import { parseGroup } from '../groups'
import { parseChild } from '../children'

const validGroup = {
    id: 1,
    name: 'Kredki',
    is_english: true,
    is_own: true,
    note: null,
    created_at: '2026-12-02T10:00:00Z',
    updated_at: '2026-12-02T10:00:00Z',
}

const validChild = {
    id: 1,
    group_id: 1,
    first_name: 'Jan',
    last_name: 'Nowak',
    active: true,
    note: null,
    created_at: '2026-12-02T10:00:00Z',
    updated_at: '2026-12-02T10:00:00Z',
}

describe('payload validation', () => {
    it('parses a valid group', () => {
        expect(parseGroup(validGroup).name).toBe('Kredki')
    })

    it('rejects a group with a missing field', () => {
        const broken = { ...validGroup } as Record<string, unknown>
        delete broken.is_own
        expect(() => parseGroup(broken)).toThrow('unexpected payload')
    })

    it('parses a valid child with null last name', () => {
        expect(parseChild({ ...validChild, last_name: null }).last_name).toBeNull()
    })

    it('rejects a child with a non-boolean active flag', () => {
        expect(() => parseChild({ ...validChild, active: 'yes' })).toThrow('unexpected payload')
    })

    it('rejects non-object payloads', () => {
        expect(() => asRecord('nope', 'ctx')).toThrow('ctx: unexpected payload')
    })

    it('rejects non-empty results where null is expected', () => {
        expect(() => parseEmpty(42)).toThrow('expected null')
    })
})

describe('error normalization', () => {
    it('maps structured core errors to IpcError', async () => {
        invokeMock.mockRejectedValueOnce({
            code: 'group_has_children',
            message: 'group 7 still has children',
        })
        await expect(call('group_delete', parseEmpty, { id: 7 })).rejects.toBeInstanceOf(IpcError)
    })

    it('maps unexpected rejection shapes to the unknown code', async () => {
        invokeMock.mockRejectedValueOnce('crash')
        const error = await call('x', parseEmpty).catch((e) => e)
        expect(error).toBeInstanceOf(IpcError)
        expect(error.code).toBe('unknown')
    })
})
