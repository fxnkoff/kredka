import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {flushPromises, mount} from '@vue/test-utils'

const groupListMock = vi.hoisted(() => vi.fn())
const eventListMock = vi.hoisted(() => vi.fn())
const dayNoteListMock = vi.hoisted(() => vi.fn())

vi.mock('../../api/groups', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api/groups')>()
    return {...actual, groupList: groupListMock}
})

vi.mock('../../api/planner', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api/planner')>()
    return {...actual, eventList: eventListMock, dayNoteList: dayNoteListMock}
})

import EventFormDialog from '../../components/planner/EventFormDialog.vue'
import PlannerView from '../PlannerView.vue'

const groups = [
    {
        id: 1,
        name: 'Biedronki',
        is_english: true,
        is_own: false,
        note: null,
        created_at: '2026-12-02T10:00:00Z',
        updated_at: '2026-12-02T10:00:00Z',
    },
    {
        id: 2,
        name: 'Kredki',
        is_english: true,
        is_own: true,
        note: null,
        created_at: '2026-12-02T10:00:00Z',
        updated_at: '2026-12-02T10:00:00Z',
    },
]

const entries = [
    {
        id: 7,
        group_id: 2,
        kind: 'lesson',
        title: 'Temat',
        date_start: '2026-12-07',
        time_start: '09:00',
        time_end: '10:15',
        is_english: true,
        note: null,
        created_at: '2026-12-03T10:00:00Z',
        updated_at: '2026-12-03T10:00:00Z',
    },
]

describe('PlannerView', () => {
    beforeEach(() => {
        // A Wednesday: the visible week always starts on Monday 2026-12-07.
        vi.useFakeTimers()
        vi.setSystemTime(new Date(2026, 11, 9, 10, 0, 0))
        groupListMock.mockResolvedValue(groups)
        eventListMock.mockResolvedValue(entries)
        dayNoteListMock.mockResolvedValue([])
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.clearAllMocks()
    })

    it('defaults to the own group and renders its entries', async () => {
        const wrapper = mount(PlannerView)
        await flushPromises()

        expect(eventListMock).toHaveBeenCalledWith(2, '2026-12-07', '2026-12-11')
        expect(wrapper.text()).toContain('Temat')
    })

    it('opens the edit dialog when an entry is clicked', async () => {
        const wrapper = mount(PlannerView)
        await flushPromises()

        const dialog = wrapper.findComponent(EventFormDialog)
        expect(dialog.props('open')).toBe(false)
        await wrapper.find('.planner__entry').trigger('click')
        expect(dialog.props('open')).toBe(true)
        expect(dialog.props('event')).toEqual(entries[0])
    })

    it('opens the create dialog with the clicked day prefilled', async () => {
        const wrapper = mount(PlannerView)
        await flushPromises()

        await wrapper.find('.planner__day-add').trigger('click')
        const dialog = wrapper.findComponent(EventFormDialog)
        expect(dialog.props('open')).toBe(true)
        expect(dialog.props('event')).toBe(null)
        expect(dialog.props('initialDate')).toBe('2026-12-07')
    })
})
