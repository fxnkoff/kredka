import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {flushPromises, mount} from '@vue/test-utils'

const groupListMock = vi.hoisted(() => vi.fn())
const eventListMock = vi.hoisted(() => vi.fn())

vi.mock('../../api/groups', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api/groups')>()
    return {...actual, groupList: groupListMock}
})

vi.mock('../../api/planner', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api/planner')>()
    return {...actual, eventList: eventListMock}
})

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
        date_start: '2026-12-07',
        time_start: '09:00',
        time_end: '10:15',
        is_english: false,
        note: null,
        created_at: '2026-12-01T08:00:00Z',
        updated_at: '2026-12-01T08:00:00Z',
    },
]

function mountView() {
    return mount(PlannerView)
}

describe('PlannerView', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        // Wednesday, 9 December 2026: the week runs 7–11 December.
        vi.setSystemTime(new Date(2026, 11, 9, 10, 0, 0))
        groupListMock.mockResolvedValue(groups)
        eventListMock.mockResolvedValue(entries)
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.clearAllMocks()
    })

    it('loads blocks of every group and shows the group name on cards', async () => {
        const wrapper = mountView()
        await flushPromises()

        expect(eventListMock).toHaveBeenCalledWith(null, '2026-12-07', '2026-12-11')
        expect(wrapper.text()).toContain('Temat')
        expect(wrapper.text()).toContain('Kredki')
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
})
