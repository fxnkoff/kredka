import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import WeekView from '../WeekView.vue'

describe('WeekView', () => {
    it('renders seven day columns', () => {
        const wrapper = mount(WeekView)
        expect(wrapper.findAll('.week__day')).toHaveLength(7)
    })
})