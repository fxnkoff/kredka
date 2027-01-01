import {describe, expect, it} from 'vitest'
import {mount} from '@vue/test-utils'

import type {Event} from '../../../api/planner'
import EventFormDialog from '../EventFormDialog.vue'
import UiConfirmDialog from '../../ui/UiConfirmDialog.vue'

const groups = [
    {
        id: 1,
        name: 'Biedronki',
        is_own: true,
        is_english: false,
        note: null,
        created_at: '2026-09-01T08:00:00Z',
        updated_at: '2026-09-01T08:00:00Z',
    },
]

const entry: Event = {
    id: 7,
    group_id: 1,
    kind: 'lesson',
    title: 'Temat ryb',
    date_start: '2026-12-07',
    time_start: '09:00',
    time_end: '10:15',
    is_english: true,
    note: 'Vocabulary: fish',
    created_at: '2026-12-01T08:00:00Z',
    updated_at: '2026-12-01T08:00:00Z',
}

const sharedEntry: Event = {...entry, group_id: null}

function mountDialog(overrides: { event?: Event | null; initialDate?: string; initialGroupId?: number | null } = {}) {
    return mount(EventFormDialog, {
        props: {
            open: true,
            event: overrides.event ?? null,
            initialDate: overrides.initialDate ?? '2026-12-07',
            initialGroupId: overrides.initialGroupId ?? groups[0].id,
            groups,
            busy: false,
            error: '',
        },
    })
}

describe('EventFormDialog', () => {
    it('prefills create mode with the clicked day and group', () => {
        const wrapper = mountDialog()
        expect(wrapper.find('h2').text()).toBe('New block')
        expect((wrapper.find('#entry-date').element as HTMLInputElement).value).toBe('2026-12-07')
        expect((wrapper.find('#entry-group').element as HTMLSelectElement).value).toBe('1')
    })

    it('prefills edit mode from the entry', () => {
        const wrapper = mountDialog({event: entry})
        expect(wrapper.find('h2').text()).toBe('Edit block')
        expect((wrapper.find('#entry-date').element as HTMLInputElement).value).toBe('2026-12-07')
        expect((wrapper.find('#entry-time-start').element as HTMLInputElement).value).toBe('09:00')
        expect((wrapper.find('#entry-time-end').element as HTMLInputElement).value).toBe('10:15')
    })

    it('keeps a shared entry shared in edit mode', async () => {
        const wrapper = mountDialog({event: sharedEntry})
        const select = wrapper.find('#entry-group').element as HTMLSelectElement
        expect(select.selectedOptions[0].textContent).toBe('All groups')

        await wrapper.find('form').trigger('submit.prevent')
        expect(wrapper.emitted('save')?.[0]?.[0]).toMatchObject({group_id: null})
    })

    it('blocks save and shows an inline error when the date is empty', async () => {
        const wrapper = mountDialog()
        await wrapper.find('#entry-date').setValue('')
        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toBeUndefined()
        expect(wrapper.find('[role="alert"]').text()).toBe('Pick a date.')
    })

    it('emits save with optional fields as nulls', async () => {
        const wrapper = mountDialog()
        await wrapper.find('#entry-title').setValue('  Zajęcia  ')
        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toEqual([
            [
                {
                    group_id: 1,
                    kind: 'lesson',
                    title: 'Zajęcia',
                    date_start: '2026-12-07',
                    time_start: null,
                    time_end: null,
                    is_english: false,
                    note: null,
                },
            ],
        ])
    })

    it('emits a null group id when all groups is selected', async () => {
        const wrapper = mountDialog()
        await wrapper.find('#entry-group').setValue('all-groups')

        await wrapper.find('form').trigger('submit.prevent')
        expect(wrapper.emitted('save')?.[0]?.[0]).toMatchObject({group_id: null})
    })

    it('asks for confirmation before emitting delete', async () => {
        const wrapper = mountDialog({event: entry})
        expect(wrapper.emitted('delete')).toBeUndefined()

        await wrapper.findAll('button')[0].trigger('click')
        expect(wrapper.emitted('delete')).toBeUndefined()

        const confirm = wrapper.findComponent(UiConfirmDialog)
        expect(confirm.exists()).toBe(true)

        const buttons = wrapper.findAll('button')
        await buttons[buttons.length - 1].trigger('click')
        expect(wrapper.emitted('delete')).toEqual([[entry]])
    })
})
