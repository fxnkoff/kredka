import {describe, expect, it} from 'vitest'
import {mount} from '@vue/test-utils'
import ChildForm from '../ChildForm.vue'
import type {Child} from '../../../api/children'
import type {Group} from '../../../api/groups'

const groups: Group[] = [
    {
        id: 1,
        name: 'Kredki',
        is_english: true,
        is_own: true,
        note: null,
        created_at: '2026-12-02T10:00:00Z',
        updated_at: '2026-12-02T10:00:00Z',
    },
    {
        id: 2,
        name: 'Pastele',
        is_english: false,
        is_own: false,
        note: null,
        created_at: '2026-12-02T10:00:00Z',
        updated_at: '2026-12-02T10:00:00Z',
    },
]

const child: Child = {
    id: 5,
    group_id: 1,
    first_name: 'Ola',
    last_name: null,
    active: true,
    note: null,
    created_at: '2026-12-02T10:00:00Z',
    updated_at: '2026-12-02T10:00:00Z',
}

describe('ChildForm', () => {
    it('renders create mode with the active checkbox checked by default', () => {
        const wrapper = mount(ChildForm, {props: {groups}})
        expect(wrapper.find('h3').text()).toBe('New child')
        expect((wrapper.find('input[type="checkbox"]').element as HTMLInputElement).checked).toBe(true)
    })

    it('blocks save with inline errors when first name and group are missing', async () => {
        const wrapper = mount(ChildForm, {props: {groups}})
        await wrapper.find('form').trigger('submit.prevent')

        const alerts = wrapper.findAll('[role="alert"]').map((alert) => alert.text())
        expect(alerts).toContain('First name is required.')
        expect(alerts).toContain('Group is required.')
        expect(wrapper.emitted('save')).toBeUndefined()
    })

    it('shows the context group as read-only text instead of a select in create mode', async () => {
        const wrapper = mount(ChildForm, {props: {groups, initialGroupId: 2}})

        expect(wrapper.find('#child-group').exists()).toBe(false)
        expect(wrapper.text()).toContain('Pastele')

        await wrapper.find('#child-first-name').setValue('  Jan  ')
        await wrapper.find('#child-last-name').setValue('   ')
        await wrapper.find('#child-note').setValue('   ')
        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toEqual([
            [{group_id: 2, first_name: 'Jan', last_name: null, active: true, note: null}],
        ])
    })

    it('prefills edit mode from the child and keeps the group selectable', async () => {
        const wrapper = mount(ChildForm, {props: {groups, child}})

        expect(wrapper.find('h3').text()).toBe('Edit child')
        expect((wrapper.find('#child-first-name').element as HTMLInputElement).value).toBe('Ola')
        expect((wrapper.find('#child-group').element as HTMLSelectElement).value).toBe('1')

        await wrapper.find('#child-last-name').setValue('  Kowalska  ')
        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toEqual([
            [{group_id: 1, first_name: 'Ola', last_name: 'Kowalska', active: true, note: null}],
        ])
    })
})
