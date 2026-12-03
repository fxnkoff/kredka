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

interface Event {
    id: number;
    group_id: number;
    kind: string;
    title: string | null;
    date_start: string;
    time_start: string | null;
    time_end: string | null;
    is_english: boolean;
    note: string | null;
}

interface DayNote {
    id: number;
    group_id: number;
    date: string;
    scope: string;
    content: string;
    created_at: string;
    updated_at: string;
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

    it('round-trips planner events and day notes over IPC', async () => {
        // browser.tauri.execute serializes this callback and runs it in the
        // page context, so the whole round-trip must be self-contained:
        // spec-scope variables do not survive the transport. Deliberately
        // a .then chain, not async/await: the serialized callback must not
        // depend on transpilation helpers that do not exist in the page.
        const round = (await browser.tauri.execute(({ core }) =>
            core
                .invoke('group_create', {
                    input: { name: 'E2E Planner Group', is_english: true, is_own: false },
                })
                .then((group) => {
                    const groupId = (group as Group).id;
                    return core
                        .invoke('event_create', {
                            input: {
                                group_id: groupId,
                                kind: 'lesson',
                                title: '  Sensoryka  ',
                                date_start: '2026-12-07',
                                time_start: '09:00',
                                time_end: '10:15',
                                is_english: false,
                            },
                        })
                        .then((created) => {
                            const event = created as Event;
                            return Promise.all([
                                core.invoke('event_list', {
                                    group_id: groupId,
                                    from: '2026-12-01',
                                    to: '2026-12-31',
                                }),
                                core
                                    .invoke('day_note_set', {
                                        input: {
                                            group_id: groupId,
                                            date: '2026-12-07',
                                            scope: 'theme',
                                            content: 'Zima w przedszkolu',
                                        },
                                    })
                                    .then(() =>
                                        core.invoke('day_note_list', {
                                            group_id: groupId,
                                            from: '2026-12-01',
                                            to: '2026-12-31',
                                        }),
                                    ),
                            ]).then(([events, notes]) => ({
                                created: event,
                                events: events as Event[],
                                notes: notes as DayNote[],
                            }));
                        });
                }),
        )) as { created: Event; events: Event[]; notes: DayNote[] };

        expect(round.created.title).toBe('Sensoryka');
        expect(round.events).toHaveLength(1);
        expect(round.events[0].kind).toBe('lesson');
        expect(round.events[0].time_start).toBe('09:00');
        expect(round.notes).toHaveLength(1);
        expect(round.notes[0].scope).toBe('theme');
        expect(round.notes[0].content).toBe('Zima w przedszkolu');
    });
});
