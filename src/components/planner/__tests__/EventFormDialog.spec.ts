import {afterEach, describe, expect, it, vi} from 'vitest'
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

async function setValidTimes(wrapper: ReturnType<typeof mountDialog>): Promise<void> {
    await wrapper.find('#entry-time-start').setValue('09:00')
    await wrapper.find('#entry-time-end').setValue('10:15')
}

afterEach(() => {
    vi.restoreAllMocks()
})

describe('EventFormDialog', () => {
    it('prefills create mode with the clicked day and group', () => {
        const wrapper = mountDialog()
        expect(wrapper.find('h2').text()).toBe('New block')
        expect((wrapper.find('#entry-date').element as HTMLInputElement).value).toBe('2026-12-07')
        expect((wrapper.find('#entry-group').element as HTMLSelectElement).value).toBe('1')
        expect((wrapper.find('#entry-time-start').element as HTMLInputElement).value).toBe('')
        expect((wrapper.find('#entry-time-end').element as HTMLInputElement).value).toBe('')
    })

    it('prefills edit mode from the entry', () => {
        const wrapper = mountDialog({event: entry})
        expect(wrapper.find('h2').text()).toBe('Edit block')
        expect((wrapper.find('#entry-date').element as HTMLInputElement).value).toBe('2026-12-07')
        expect((wrapper.find('#entry-time-start').element as HTMLInputElement).value).toBe('09:00')
        expect((wrapper.find('#entry-time-end').element as HTMLInputElement).value).toBe('10:15')
    })

    it('offers every supported kind except the removed walk kind', () => {
        const wrapper = mountDialog()
        const values = wrapper.findAll('#entry-kind option').map((option) => option.attributes('value'))
        expect(values).toEqual(['lesson', 'meal', 'nap', 'break', 'other'])
    })

    it('marks title and note as optional in their labels', () => {
        const wrapper = mountDialog()
        expect(wrapper.find('label[for="entry-title"]').text()).toBe('Title (optional)')
        expect(wrapper.find('label[for="entry-note"]').text()).toBe('Note (optional)')
    })

    it('keeps a shared entry shared in edit mode', async () => {
        const wrapper = mountDialog({event: sharedEntry})
        const select = wrapper.find('#entry-group').element as HTMLSelectElement
        expect(select.selectedOptions[0].textContent).toBe('All groups')

        await wrapper.find('form').trigger('submit.prevent')
        expect(wrapper.emitted('save')?.[0]?.[0]).toMatchObject({group_id: null})
    })

    it('blocks save, shows an inline error and focuses an empty date', async () => {
        const focusSpy = vi.spyOn(HTMLInputElement.prototype, 'focus').mockImplementation(() => {})
        const wrapper = mountDialog()
        await setValidTimes(wrapper)
        await wrapper.find('#entry-date').setValue('')
        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toBeUndefined()
        expect(wrapper.find('#entry-date-error').text()).toBe('Pick a date.')
        expect(wrapper.find('#entry-date').attributes('aria-invalid')).toBe('true')
        expect(focusSpy.mock.instances[0]).toBe(wrapper.find('#entry-date').element)
    })

    it('requires both times and focuses the start field first', async () => {
        const focusSpy = vi.spyOn(HTMLInputElement.prototype, 'focus').mockImplementation(() => {})
        const wrapper = mountDialog()
        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toBeUndefined()
        expect(wrapper.find('#entry-time-start-error').text()).toBe('Time is required.')
        expect(wrapper.find('#entry-time-end-error').text()).toBe('Time is required.')
        expect(wrapper.find('#entry-time-start').attributes('aria-invalid')).toBe('true')
        expect(wrapper.find('#entry-time-end').attributes('aria-invalid')).toBe('true')
        expect(focusSpy.mock.instances[0]).toBe(wrapper.find('#entry-time-start').element)
    })

    it('focuses the end field when only the end time is missing', async () => {
        const focusSpy = vi.spyOn(HTMLInputElement.prototype, 'focus').mockImplementation(() => {})
        const wrapper = mountDialog()
        await wrapper.find('#entry-time-start').setValue('09:00')
        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toBeUndefined()
        expect(wrapper.find('#entry-time-start-error').exists()).toBe(false)
        expect(wrapper.find('#entry-time-end-error').text()).toBe('Time is required.')
        expect(focusSpy.mock.instances[0]).toBe(wrapper.find('#entry-time-end').element)
    })

    it('rejects AM/PM input with an inline error', async () => {
        const wrapper = mountDialog()
        await wrapper.find('#entry-time-start').setValue('2:30 PM')
        await wrapper.find('#entry-time-end').setValue('10:15')
        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toBeUndefined()
        expect(wrapper.find('#entry-time-start-error').text()).toBe(
            'This time is invalid. Use the HH:MM format.',
        )
    })

    it('links a range error to both fields and focuses the start field', async () => {
        const focusSpy = vi.spyOn(HTMLInputElement.prototype, 'focus').mockImplementation(() => {})
        const wrapper = mountDialog()
        await wrapper.find('#entry-time-start').setValue('10:15')
        await wrapper.find('#entry-time-end').setValue('09:00')
        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toBeUndefined()
        expect(wrapper.find('#entry-time-range-error').text()).toBe(
            'The end time must be later than the start time.',
        )
        for (const id of ['#entry-time-start', '#entry-time-end']) {
            expect(wrapper.find(id).attributes('aria-invalid')).toBe('true')
            expect(wrapper.find(id).attributes('aria-describedby')).toBe('entry-time-range-error')
        }
        expect(focusSpy.mock.instances[0]).toBe(wrapper.find('#entry-time-start').element)
    })

    it('normalizes short times and emits optional fields as nulls', async () => {
        const wrapper = mountDialog()
        await wrapper.find('#entry-time-start').setValue('9:05')
        await wrapper.find('#entry-time-end').setValue('10:15')
        await wrapper.find('#entry-title').setValue('  Zajęcia  ')
        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toEqual([
            [
                {
                    group_id: 1,
                    kind: 'lesson',
                    title: 'Zajęcia',
                    date_start: '2026-12-07',
                    time_start: '09:05',
                    time_end: '10:15',
                    is_english: false,
                    note: null,
                },
            ],
        ])
    })

    it('emits a null group id when all groups is selected', async () => {
        const wrapper = mountDialog()
        await wrapper.find('#entry-group').setValue('all-groups')
        await setValidTimes(wrapper)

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
