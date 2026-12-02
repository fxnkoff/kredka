import {describe, expect, it} from 'vitest'
import {mount} from '@vue/test-utils'
import GroupForm from '../GroupForm.vue'

describe('GroupForm', () => {
    it('renders create mode with English checked by default', () => {
        const wrapper = mount(GroupForm)
        expect(wrapper.find('h3').text()).toBe('New group')

        const checkboxes = wrapper.findAll('input[type="checkbox"]')
        expect((checkboxes[0].element as HTMLInputElement).checked).toBe(true)
        expect((checkboxes[1].element as HTMLInputElement).checked).toBe(false)
    })

    it('renders edit mode prefilled from the group', () => {
        const wrapper = mount(GroupForm, {
            props: {
                group: {
                    id: 1,
                    name: 'Kredki',
                    is_english: false,
                    is_own: true,
                    note: 'Morning group',
                    created_at: '2026-12-02T10:00:00Z',
                    updated_at: '2026-12-02T10:00:00Z',
                },
            },
        })
        expect(wrapper.find('h3').text()).toBe('Edit group')
        expect((wrapper.find('#group-name').element as HTMLInputElement).value).toBe('Kredki')
    })

    it('blocks save and shows an inline error when name is empty', async () => {
        const wrapper = mount(GroupForm)
        await wrapper.find('form').trigger('submit.prevent')
        expect(wrapper.emitted('save')).toBeUndefined()
        expect(wrapper.find('[role="alert"]').text()).toBe('Name is required.')
    })

    it('emits save with a trimmed payload', async () => {
        const wrapper = mount(GroupForm)
        await wrapper.find('#group-name').setValue('  Kredki  ')
        await wrapper.find('#group-note').setValue('  Morning group  ')
        await wrapper.find('form').trigger('submit.prevent')

        expect(wrapper.emitted('save')).toEqual([
            [{name: 'Kredki', is_english: true, is_own: false, note: 'Morning group'}],
        ])
    })
})
