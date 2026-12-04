import {describe, expect, it} from 'vitest'
import {mount} from '@vue/test-utils'
import EventFormDialog from '../EventFormDialog.vue'
import UiConfirmDialog from '../../ui/UiConfirmDialog.vue'

const group = {
    id: 1,
    name: 'Kredki',
    is_english: true,
    is_own: true,
    note: null,
    created_at: '2026-12-02T10:00:00Z',
    updated_at: '2026-12-02T10:00:00Z',
}

const entry = {
    id: 7,
    group_id: 1,
    kind: 'lesson',
    title: 'Temat',
    date_start: '2026-12-07',
    time_start: '09:00',
    time_end: '10:15',
    is_english: true,
    note: null,
    created_at: '2026-12-03T10:00:00Z',
    updated_at: '2026-12-03T10:00:00Z',
}

function mountDialog(extra: Record<string, unknown> = {}) {
    return mount(EventFormDialog, {
        props: {
            open: true,
            initialDate: '2026-12-07',
            initialGroupId: 1,
            groups: [group],
            ...extra,
        },
    })
}

describe('EventFormDialog', () => {
    it('prefills create mode with the clicked day and group', () => {
        const wrapper = mountDialog()
        expect(wrapper.find('h2').text()).toBe('New entry')
        expect((wrapper.find('#entry-date').element as HTMLInputElement).value).toBe('2026-12-07')
        expect((wrapper.find('#entry-group').element as HTMLSelectElement).value).toBe('1')
    })

    it('prefills edit mode from the entry', () => {
        const wrapper = mountDialog({event: entry})
        expect(wrapper.find('h2').text()).toBe('Edit entry')
        expect((wrapper.find('#entry-date').element as HTMLInputElement).value).toBe('2026-12-07')
        expect((wrapper.find('#entry-time-start').element as HTMLInputElement).value).toBe('09:00')
        expect((wrapper.find('#entry-time-end').element as HTMLInputElement).value).toBe('10:15')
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

    it('asks for confirmation before emitting delete', async () => {
        const wrapper = mountDialog({event: entry})
        const confirm = wrapper.findComponent(UiConfirmDialog)
        expect(confirm.props('open')).toBe(false)

        // The first button in the DOM is the dialog's own Delete action.
        await wrapper.findAll('button')[0].trigger('click')
        expect(confirm.props('open')).toBe(true)

        // The confirm dialog's danger button is the last one rendered.
        const buttons = wrapper.findAll('button')
        await buttons[buttons.length - 1].trigger('click')
        expect(wrapper.emitted('delete')).toEqual([[entry]])
    })
})
