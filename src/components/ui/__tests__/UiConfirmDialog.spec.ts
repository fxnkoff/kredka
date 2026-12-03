import {describe, expect, it} from 'vitest'
import {mount} from '@vue/test-utils'
import UiConfirmDialog from '../UiConfirmDialog.vue'

describe('UiConfirmDialog', () => {
    it('renders the title and message', () => {
        const wrapper = mount(UiConfirmDialog, {
            props: {open: false, title: 'Delete group', message: 'Delete "Kredki"?'},
        })
        expect(wrapper.find('#dialog-title').text()).toBe('Delete group')
        expect(wrapper.find('#dialog-message').text()).toBe('Delete "Kredki"?')
    })

    it('emits cancel and confirm from the buttons', async () => {
        const wrapper = mount(UiConfirmDialog, {
            props: {open: true, title: 'Delete group', message: 'Sure?'},
        })
        await wrapper.findAll('button')[0].trigger('click')
        await wrapper.findAll('button')[1].trigger('click')
        expect(wrapper.emitted('cancel')).toHaveLength(1)
        expect(wrapper.emitted('confirm')).toHaveLength(1)
    })

    it('disables both buttons while busy', () => {
        const wrapper = mount(UiConfirmDialog, {
            props: {open: true, title: 'Delete group', message: 'Sure?', busy: true},
        })
        const buttons = wrapper.findAll('button')
        expect((buttons[0].element as HTMLButtonElement).disabled).toBe(true)
        expect((buttons[1].element as HTMLButtonElement).disabled).toBe(true)
    })
})
