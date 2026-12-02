import {beforeEach, describe, expect, it, vi} from 'vitest'
import {flushPromises, mount} from '@vue/test-utils'
import ChildrenPanel from '../ChildrenPanel.vue'

const childListMock = vi.hoisted(() => vi.fn())
const groupListMock = vi.hoisted(() => vi.fn())
vi.mock('../../../api/children', () => ({
    childList: childListMock,
    childCreate: vi.fn(),
    childUpdate: vi.fn(),
    childDelete: vi.fn(),
}))
vi.mock('../../../api/groups', () => ({
    groupList: groupListMock,
}))

function child(id: number, firstName: string, active = true) {
    return {
        id,
        group_id: 1,
        first_name: firstName,
        last_name: null,
        active,
        note: null,
        created_at: '2026-12-02T10:00:00Z',
        updated_at: '2026-12-02T10:00:00Z',
    }
}

beforeEach(() => {
    childListMock.mockReset()
    groupListMock.mockResolvedValue([
        {
            id: 1,
            name: 'Kredki',
            is_english: true,
            is_own: true,
            note: null,
            created_at: '2026-12-02T10:00:00Z',
            updated_at: '2026-12-02T10:00:00Z',
        },
    ])
})

describe('ChildrenPanel', () => {
    it('shows only active children by default and counts them', async () => {
        childListMock.mockResolvedValue([child(1, 'Jan'), child(2, 'Ola'), child(3, 'Ewa', false)])

        const wrapper = mount(ChildrenPanel, {props: {selectedGroupId: 1}})
        await flushPromises()

        const names = wrapper.findAll('.row__name').map((row) => row.text())
        expect(names).toEqual(['Jan', 'Ola'])
        expect(wrapper.text()).toContain('2 children')
        expect(wrapper.text()).toContain('Show inactive (1)')
    })

    it('reveals inactive children with a badge when the filter is toggled', async () => {
        childListMock.mockResolvedValue([child(1, 'Jan'), child(3, 'Ewa', false)])

        const wrapper = mount(ChildrenPanel, {props: {selectedGroupId: 1}})
        await flushPromises()

        await wrapper.find('.panel__header input[type="checkbox"]').setValue(true)

        const names = wrapper.findAll('.row__name').map((row) => row.text())
        expect(names).toEqual(['Ewa', 'Jan'])
        expect(wrapper.text()).toContain('Inactive')
    })

    it('shows the placeholder when no group is selected', async () => {
        const wrapper = mount(ChildrenPanel, {props: {selectedGroupId: null}})
        await flushPromises()

        expect(wrapper.text()).toContain('No group selected')
        expect(childListMock).not.toHaveBeenCalled()
    })

    it('shows a hint when the group has only inactive children', async () => {
        childListMock.mockResolvedValue([child(1, 'Ewa', false)])

        const wrapper = mount(ChildrenPanel, {props: {selectedGroupId: 1}})
        await flushPromises()

        expect(wrapper.text()).toContain('No active children')
        expect(wrapper.text()).toContain('Show inactive')
    })
})
