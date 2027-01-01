import {describe, expect, it} from 'vitest'
import {mount} from '@vue/test-utils'

import type {Group} from '../../../api/groups'
import type {DayNote} from '../../../api/planner'
import DayNotesDialog from '../DayNotesDialog.vue'

const groups: Group[] = [
    {
        id: 1,
        name: 'Biedronki',
        is_own: false,
        is_english: false,
        note: null,
        created_at: '2026-09-01T08:00:00Z',
        updated_at: '2026-09-01T08:00:00Z',
    },
    {
        id: 2,
        name: 'Kredki',
        is_own: true,
        is_english: false,
        note: null,
        created_at: '2026-09-01T08:00:00Z',
        updated_at: '2026-09-01T08:00:00Z',
    },
]

const notes: DayNote[] = [
    {
        id: 1,
        group_id: 2,
        date: '2026-12-07',
        scope: 'theme',
        content: 'Zima',
        created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z',
    },
    {
        id: 2,
        group_id: 2,
        date: '2026-12-07',
        scope: 'english',
        content: 'Winter',
        created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z',
    },
    {
        id: 3,
        group_id: 1,
        date: '2026-12-07',
        scope: 'theme',
        content: 'Jesień',
        created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z',
    },
    {
        id: 4,
        group_id: 2,
        date: '2026-12-08',
        scope: 'theme',
        content: 'Inny dzień',
        created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z',
    },
]

function mountDialog() {
    return mount(DayNotesDialog, {
        props: {
            open: true,
            date: '2026-12-07',
            initialGroupId: 2,
            groups,
            notes,
            busy: false,
            error: '',
        },
    })
}

describe('DayNotesDialog', () => {
    it('prefills the own group and only its notes for the clicked day', () => {
        const wrapper = mountDialog()

        expect(wrapper.find('h2').text()).toBe('Day notes')
        expect((wrapper.find('#day-notes-group').element as HTMLSelectElement).value).toBe('2')
        expect((wrapper.find('#day-notes-theme').element as HTMLTextAreaElement).value).toBe('Zima')
        expect((wrapper.find('#day-notes-english').element as HTMLTextAreaElement).value).toBe('Winter')
    })

    it('loads the selected group notes or blank fields', async () => {
        const wrapper = mountDialog()

        await wrapper.find('#day-notes-group').setValue('1')

        expect((wrapper.find('#day-notes-theme').element as HTMLTextAreaElement).value).toBe('Jesień')
        expect((wrapper.find('#day-notes-english').element as HTMLTextAreaElement).value).toBe('')
    })

    it('emits both scopes with trimmed content and null for removal', async () => {
        const wrapper = mountDialog()
        await wrapper.find('#day-notes-theme').setValue('  Wiosna  ')
        await wrapper.find('#day-notes-english').setValue('   ')

        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toEqual([
            [
                [
                    {group_id: 2, date: '2026-12-07', scope: 'theme', content: 'Wiosna'},
                    {group_id: 2, date: '2026-12-07', scope: 'english', content: null},
                ],
            ],
        ])
    })

    it('keeps drafts when notes refresh after a save attempt', async () => {
        const wrapper = mountDialog()
        await wrapper.find('#day-notes-theme').setValue('Niezapisany szkic')

        await wrapper.setProps({notes: [...notes]})

        expect((wrapper.find('#day-notes-theme').element as HTMLTextAreaElement).value).toBe(
            'Niezapisany szkic',
        )
    })
})
