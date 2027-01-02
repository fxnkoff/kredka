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
    time_start: string;
    time_end: string;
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
    // Remount the view so onMounted reloads groups created by each UI scenario.
    const openPlanner = async () => {
        const railButtons = await browser.$$('.rail__button');
        await railButtons[0].click();
        await railButtons[1].click();
    };

    it('opens the window and mounts the Vue app', async () => {
        const app = await browser.$('#app');
        await app.waitForExist({ timeout: 10_000 });
    });

    it('answers db_version over IPC', async () => {
        const info = (await browser.tauri.execute(({ core }) =>
            core.invoke('db_version'),
        )) as DbVersionInfo;
        expect(Number(info.schema_version)).toBe(4);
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

    it('requires times and normalizes short input through the planner UI', async () => {
        const created = (await browser.tauri.execute(({ core }) =>
            core.invoke('group_create', {
                input: { name: 'E2E Time Field UI', is_english: true, is_own: false },
            }),
        )) as Group;

        await openPlanner();
        const addButton = await browser.$('.planner__day:first-child .planner__day-add');
        await addButton.waitForExist({ timeout: 10_000 });
        await addButton.click();

        const dialog = await browser.$('#entry-form-dialog');
        await dialog.waitForDisplayed({ timeout: 5_000 });
        const groupSelect = await browser.$('#entry-group');
        await groupSelect.selectByAttribute('value', String(created.id));

        await (await browser.$('#entry-save')).click();
        const startError = await browser.$('#entry-time-start-error');
        await startError.waitForDisplayed({ timeout: 5_000 });
        expect(await (await browser.$('#entry-time-start')).getAttribute('aria-invalid')).toBe('true');
        expect(await (await browser.$('#entry-time-end')).getAttribute('aria-invalid')).toBe('true');

        await (await browser.$('#entry-time-start')).setValue('9:05');
        await (await browser.$('#entry-time-end')).setValue('10:15');
        await (await browser.$('#entry-title')).setValue('E2E normalized time');
        await (await browser.$('#entry-save')).click();
        await browser.waitUntil(
            async () => !(await browser.$('#entry-form-dialog').isDisplayed()),
            { timeout: 10_000, timeoutMsg: 'Event dialog did not close after a valid save' },
        );

        const events = (await browser.tauri.execute(({ core }) =>
            core.invoke('group_list').then((groups) => {
                const group = (groups as Group[]).find((item) => item.name === 'E2E Time Field UI');
                if (!group) throw new Error('E2E time field group not found');
                return core.invoke('event_list', {
                    group_id: group.id,
                    from: '2000-01-01',
                    to: '2999-12-31',
                });
            }),
        )) as Event[];
        const event = events.find((item) => item.title === 'E2E normalized time');
        expect(event).toBeDefined();
        expect(event?.time_start).toBe('09:05');
        expect(event?.time_end).toBe('10:15');
    });

    it('saves, reopens and clears Sunday day notes through the planner UI', async () => {
        const created = (await browser.tauri.execute(({ core }) =>
            core.invoke('group_create', {
                input: { name: 'E2E Day Notes UI', is_english: true, is_own: false },
            }),
        )) as Group;

        await openPlanner();
        const sundayNotesButton = await browser.$('.planner__day:last-child .planner__day-notes');
        await sundayNotesButton.waitForExist({ timeout: 10_000 });
        expect(await browser.$$('.planner__day-notes')).toHaveLength(7);
        const date = await sundayNotesButton.getAttribute('data-date');
        if (!date) throw new Error('Day notes button has no data-date');

        const openNotes = async () => {
            const button = await browser.$(`.planner__day-notes[data-date="${date}"]`);
            await button.waitForExist({ timeout: 10_000 });
            await button.click();
            const dialog = await browser.$('#day-notes-dialog');
            await dialog.waitForDisplayed({ timeout: 5_000 });
            const select = await browser.$('#day-notes-group');
            await select.selectByAttribute('value', String(created.id));
            await browser.waitUntil(
                async () => (await browser.$('#day-notes-save').isEnabled()),
                { timeout: 5_000, timeoutMsg: 'Day notes save button stayed disabled' },
            );
        };
        const waitForClosed = async () => {
            await browser.waitUntil(
                async () => !(await browser.$('#day-notes-dialog').isDisplayed()),
                { timeout: 10_000, timeoutMsg: 'Day notes dialog did not close' },
            );
        };

        await openNotes();
        await (await browser.$('#day-notes-theme')).setValue('  Zima UI  ');
        await (await browser.$('#day-notes-english')).setValue('Winter UI');
        await (await browser.$('#day-notes-save')).click();
        await waitForClosed();

        await openNotes();
        await browser.waitUntil(
            async () => (await browser.$('#day-notes-theme').getValue()) === 'Zima UI',
            { timeout: 5_000, timeoutMsg: 'Saved theme was not loaded into the dialog' },
        );
        expect(await (await browser.$('#day-notes-english')).getValue()).toBe('Winter UI');

        await (await browser.$('#day-notes-theme')).setValue('   ');
        await (await browser.$('#day-notes-english')).setValue('   ');
        await (await browser.$('#day-notes-save')).click();
        await waitForClosed();

        const remaining = (await browser.tauri.execute(({ core }) =>
            core.invoke('group_list').then((groups) => {
                const group = (groups as Group[]).find((item) => item.name === 'E2E Day Notes UI');
                if (!group) throw new Error('E2E day notes group not found');
                return core.invoke('day_note_list', {
                    group_id: group.id,
                    from: '2000-01-01',
                    to: '2999-12-31',
                });
            }),
        )) as DayNote[];
        expect(remaining).toHaveLength(0);

        await openNotes();
        expect(await (await browser.$('#day-notes-theme')).getValue()).toBe('');
        expect(await (await browser.$('#day-notes-english')).getValue()).toBe('');
    });
});
