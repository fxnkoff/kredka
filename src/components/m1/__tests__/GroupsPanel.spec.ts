import {beforeEach, describe, expect, it, vi} from 'vitest'
import {flushPromises, mount} from '@vue/test-utils'
import GroupsPanel from '../GroupsPanel.vue'

const groupListMock = vi.hoisted(() => vi.fn())
const groupDeleteMock = vi.hoisted(() => vi.fn())
vi.mock('../../../api/groups', () => ({
    groupList: groupListMock,
    groupCreate: vi.fn(),
    groupUpdate: vi.fn(),
    groupDelete: groupDeleteMock,
    groupMarkOwn: vi.fn(),
}))

function group(id: number, name: string, isOwn = false) {
    return {
        id,
        name,
        is_english: false,
        is_own: isOwn,
        note: null,
        created_at: '2026-12-02T10:00:00Z',
        updated_at: '2026-12-02T10:00:00Z',
    }
}

beforeEach(() => {
    groupListMock.mockReset()
    groupDeleteMock.mockReset()
})

describe('GroupsPanel', () => {
    it('loads groups, puts the own group first and auto-selects it', async () => {
        groupListMock.mockResolvedValue([group(2, 'Pastele'), group(1, 'Kredki', true)])

        const wrapper = mount(GroupsPanel, {
            props: {
                selectedId: null,
                'onUpdate:selectedId': (value: number | null) => wrapper.setProps({selectedId: value}),
            },
        })
        await flushPromises()

        const names = wrapper.findAll('.row__name').map((row) => row.text())
        expect(names).toEqual(['Kredki', 'Pastele'])
        expect(wrapper.props('selectedId')).toBe(1)
    })

    it('shows the empty state when there are no groups', async () => {
        groupListMock.mockResolvedValue([])
        const wrapper = mount(GroupsPanel, {props: {selectedId: null}})
        await flushPromises()

        expect(wrapper.text()).toContain('No groups yet')
    })

    it('shows a human-readable error when loading fails', async () => {
        groupListMock.mockRejectedValue({code: 'database', message: 'boom'})
        const wrapper = mount(GroupsPanel, {props: {selectedId: null}})
        await flushPromises()

        expect(wrapper.find('[role="alert"]').text()).toContain('Could not load groups')
    })

    it('opens the create form from the add button', async () => {
        groupListMock.mockResolvedValue([group(1, 'Kredki', true)])
        const wrapper = mount(GroupsPanel, {props: {selectedId: null}})
        await flushPromises()

        await wrapper.find('header button').trigger('click')
        expect(wrapper.find('h3').text()).toBe('New group')
    })

    it('deletes a group after confirming in the dialog', async () => {
        groupListMock.mockResolvedValue([group(1, 'Kredki', true), group(2, 'Pastele')])
        const wrapper = mount(GroupsPanel, {
            props: {
                selectedId: null,
                'onUpdate:selectedId': (value: number | null) => wrapper.setProps({selectedId: value}),
            },
        })
        await flushPromises()

        await wrapper.find('[aria-label="Delete group"]').trigger('click')
        expect(wrapper.find('#dialog-message').text()).toContain('Kredki')

        await wrapper.findAll('button').find((button) => button.text() === 'Delete')!.trigger('click')
        await flushPromises()

        expect(groupDeleteMock).toHaveBeenCalledWith(1)
        expect(groupListMock).toHaveBeenCalledTimes(2)
    })
})
