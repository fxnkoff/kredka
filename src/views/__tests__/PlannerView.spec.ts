import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {flushPromises, mount} from '@vue/test-utils'

const groupListMock = vi.hoisted(() => vi.fn())
const eventListMock = vi.hoisted(() => vi.fn())
const dayNoteListMock = vi.hoisted(() => vi.fn())
const dayNoteSetMock = vi.hoisted(() => vi.fn())

vi.mock('../../api/groups', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api/groups')>()
    return {...actual, groupList: groupListMock}
})

vi.mock('../../api/planner', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api/planner')>()
    return {...actual, eventList: eventListMock, dayNoteList: dayNoteListMock, dayNoteSet: dayNoteSetMock}
})

import type {DayNote, DayNoteInput} from '../../api/planner'
import DayNotesDialog from '../../components/planner/DayNotesDialog.vue'
import EventFormDialog from '../../components/planner/EventFormDialog.vue'
import PlannerView from '../PlannerView.vue'

const groups = [
    {id: 1, name: 'Biedronki', is_own: false, is_english: false},
    {id: 2, name: 'Kredki', is_own: true, is_english: false},
]

const entries = [
    {
        id: 7,
        group_id: 2,
        kind: 'lesson',
        title: 'Temat',
        // Sunday entry verifies that weekend blocks remain visible.
        date_start: '2026-12-13',
        time_start: '09:00',
        time_end: '10:15',
        is_english: false,
        note: null,
        created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z',
    },
]

const sharedEntry = {
    ...entries[0],
    id: 8,
    group_id: null,
    kind: 'break',
    title: 'Wspólna przerwa',
}

const dayNotes: DayNote[] = [
    {
        id: 1,
        group_id: 2,
        date: '2026-12-07',
        scope: 'theme',
        content: 'Zima',
        created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z',
    },
]

const dayNoteInputs: DayNoteInput[] = [
    {group_id: 2, date: '2026-12-07', scope: 'theme', content: 'Wiosna'},
    {group_id: 2, date: '2026-12-07', scope: 'english', content: null},
]

function mountView() {
    return mount(PlannerView)
}

describe('PlannerView', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        // Wednesday, 9 December 2026: the week runs 7 to 13 December.
        vi.setSystemTime(new Date(2026, 11, 9, 10, 0, 0))
        groupListMock.mockResolvedValue(groups)
        eventListMock.mockResolvedValue(entries)
        dayNoteListMock.mockResolvedValue(dayNotes)
        dayNoteSetMock.mockResolvedValue(undefined)
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.clearAllMocks()
    })

    it('loads blocks of every group and shows the group name on cards', async () => {
        const wrapper = mountView()
        await flushPromises()

        expect(eventListMock).toHaveBeenCalledWith(null, '2026-12-07', '2026-12-13')
        expect(dayNoteListMock).toHaveBeenCalledWith(null, '2026-12-07', '2026-12-13')
        expect(wrapper.find('.planner__day-notes--filled').attributes('data-date')).toBe('2026-12-07')
        expect(wrapper.text()).toContain('Temat')
        expect(wrapper.text()).toContain('Kredki')
    })

    it('labels shared blocks as all groups', async () => {
        eventListMock.mockResolvedValue([sharedEntry])
        const wrapper = mountView()
        await flushPromises()

        expect(wrapper.find('.planner__entry-group').text()).toBe('All groups')
        expect(wrapper.text()).toContain('Wspólna przerwa')
    })

    it('renders seven day columns from Monday through Sunday', async () => {
        const wrapper = mountView()
        await flushPromises()

        expect(wrapper.findAll('.planner__day')).toHaveLength(7)
        expect(wrapper.findAll('.planner__day-notes').map((button) => button.attributes('data-date'))).toEqual([
            '2026-12-07',
            '2026-12-08',
            '2026-12-09',
            '2026-12-10',
            '2026-12-11',
            '2026-12-12',
            '2026-12-13',
        ])
    })

    it('opens the edit dialog with the block when a card is clicked', async () => {
        const wrapper = mountView()
        await flushPromises()

        await wrapper.find('.planner__entry').trigger('click')

        const dialog = wrapper.findComponent(EventFormDialog)
        expect(dialog.props('open')).toBe(true)
        expect(dialog.props('event')).toEqual(entries[0])
    })

    it('opens the create dialog with the clicked day and the own group', async () => {
        const wrapper = mountView()
        await flushPromises()

        await wrapper.find('.planner__day-add').trigger('click')

        const dialog = wrapper.findComponent(EventFormDialog)
        expect(dialog.props('open')).toBe(true)
        expect(dialog.props('event')).toBe(null)
        expect(dialog.props('initialDate')).toBe('2026-12-07')
        expect(dialog.props('initialGroupId')).toBe(2)
    })

    it('opens day notes for the clicked day with every group available', async () => {
        const wrapper = mountView()
        await flushPromises()

        await wrapper.find('.planner__day-notes[data-date="2026-12-07"]').trigger('click')

        const dialog = wrapper.findComponent(DayNotesDialog)
        expect(dialog.props('open')).toBe(true)
        expect(dialog.props('date')).toBe('2026-12-07')
        expect(dialog.props('initialGroupId')).toBe(2)
        expect(dialog.props('groups')).toEqual(groups)
        expect(dialog.props('notes')).toEqual(dayNotes)
    })

    it('saves both day note scopes, reloads and closes on success', async () => {
        const wrapper = mountView()
        await flushPromises()
        await wrapper.find('.planner__day-notes').trigger('click')
        const dialog = wrapper.findComponent(DayNotesDialog)

        dialog.vm.$emit('save', dayNoteInputs)
        await flushPromises()

        expect(dayNoteSetMock).toHaveBeenNthCalledWith(1, dayNoteInputs[0])
        expect(dayNoteSetMock).toHaveBeenNthCalledWith(2, dayNoteInputs[1])
        expect(dayNoteListMock).toHaveBeenCalledTimes(2)
        expect(dialog.props('open')).toBe(false)
    })

    it('keeps day notes open and reloads after a save error', async () => {
        dayNoteSetMock.mockRejectedValueOnce(new Error('IPC unavailable'))
        const wrapper = mountView()
        await flushPromises()
        await wrapper.find('.planner__day-notes').trigger('click')
        const dialog = wrapper.findComponent(DayNotesDialog)

        dialog.vm.$emit('save', dayNoteInputs)
        await flushPromises()

        expect(dialog.props('open')).toBe(true)
        expect(dialog.props('error')).not.toBe('')
        expect(dayNoteListMock).toHaveBeenCalledTimes(2)
    })
})
