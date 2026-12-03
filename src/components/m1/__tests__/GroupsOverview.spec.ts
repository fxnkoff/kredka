import {beforeEach, describe, expect, it, vi} from 'vitest'
import {flushPromises, mount} from '@vue/test-utils'
import GroupsOverview from '../GroupsOverview.vue'

const groupListMock = vi.hoisted(() => vi.fn())
const childListMock = vi.hoisted(() => vi.fn())
vi.mock('../../../api/groups', () => ({groupList: groupListMock}))
vi.mock('../../../api/children', () => ({childList: childListMock}))

function group(id: number, name: string, isOwn = false, isEnglish = false) {
    return {
        id,
        name,
        is_english: isEnglish,
        is_own: isOwn,
        note: null,
        created_at: '2026-12-02T10:00:00Z',
        updated_at: '2026-12-02T10:00:00Z',
    }
}

function child(id: number, groupId: number, active = true) {
    return {
        id,
        group_id: groupId,
        first_name: 'Jan',
        last_name: null,
        active,
        note: null,
        created_at: '2026-12-02T10:00:00Z',
        updated_at: '2026-12-02T10:00:00Z',
    }
}

beforeEach(() => {
    groupListMock.mockReset()
    childListMock.mockReset()
})

describe('GroupsOverview', () => {
    it('lists groups with the own group first and child counts', async () => {
        groupListMock.mockResolvedValue([group(1, 'Kredki'), group(2, 'Zerówka', true, true)])
        childListMock.mockResolvedValue([
            child(1, 1),
            child(2, 1, false),
            child(3, 1),
            child(4, 2),
        ])

        const wrapper = mount(GroupsOverview)
        await flushPromises()

        expect(wrapper.findAll('.overview__name').map((row) => row.text()))
            .toEqual(['Zerówka', 'Kredki'])
        expect(wrapper.findAll('.overview__count').map((row) => row.text()))
            .toEqual(['1 child', '2 of 3 children'])
    })

    it('shows the empty state with a way back to the list', async () => {
        groupListMock.mockResolvedValue([])
        childListMock.mockResolvedValue([])

        const wrapper = mount(GroupsOverview)
        await flushPromises()

        expect(wrapper.text()).toContain('No groups yet')
        await wrapper.find('.empty__action button').trigger('click')
        expect(wrapper.emitted('go-detail')).toHaveLength(1)
    })

    it('shows a readable error when loading fails', async () => {
        groupListMock.mockRejectedValue({code: 'database', message: 'boom'})
        childListMock.mockResolvedValue([])

        const wrapper = mount(GroupsOverview)
        await flushPromises()

        expect(wrapper.find('[role="alert"]').text()).toContain('Could not load the overview')
    })
})
