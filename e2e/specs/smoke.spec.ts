/**
 * IPC contract shapes as returned by the Rust side.
 * The Tauri execute bridge is untyped, so specs assert the expected shape.
 */
interface DbVersionInfo {
    schema_version: number;
    sqlite_version: string;
}

interface Group {
    id: number;
    name: string;
    is_english: boolean;
    is_own: boolean;
    note: string | null;
}

describe('smoke', () => {
    it('opens the window and mounts the Vue app', async () => {
        const app = await browser.$('#app');
        await app.waitForExist({ timeout: 10_000 });
    });

    it('answers db_version over IPC', async () => {
        const info = (await browser.tauri.execute(({ core }) =>
            core.invoke('db_version'),
        )) as DbVersionInfo;
        expect(Number(info.schema_version)).toBeGreaterThanOrEqual(1);
        expect(typeof info.sqlite_version).toBe('string');
    });

    it('creates and lists a group over IPC', async () => {
        const created = (await browser.tauri.execute(({ core }) =>
            core.invoke('group_create', {
                input: { name: 'E2E Smoke Group', is_english: true, is_own: false },
            }),
        )) as Group;
        expect(Number(created.id)).toBeGreaterThan(0);
        expect(created.name).toBe('E2E Smoke Group');

        const groups = (await browser.tauri.execute(({ core }) =>
            core.invoke('group_list'),
        )) as Group[];
        const names = groups.map((group) => group.name);
        expect(names).toContain('E2E Smoke Group');
    });
});
