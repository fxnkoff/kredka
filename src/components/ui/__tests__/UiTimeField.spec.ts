import {describe, expect, it} from 'vitest'
import {mount} from '@vue/test-utils'
import UiTimeField from '../UiTimeField.vue'

function mountField(
    overrides: {
      modelValue?: string
      error?: string
      invalid?: boolean
      describedBy?: string
      required?: boolean
    } = {},
) {
    return mount(UiTimeField, {
        props: {
            id: 'entry-time-start',
            modelValue: overrides.modelValue ?? '',
            label: 'From (HH:MM, 24-hour)',
            error: overrides.error ?? '',
            invalid: overrides.invalid ?? false,
            describedBy: overrides.describedBy ?? '',
            required: overrides.required ?? false,
        },
    })
}

describe('UiTimeField', () => {
    it('renders a locale-independent text input with a visible format', () => {
        const wrapper = mountField({required: true})
        const input = wrapper.find('input')

        expect(wrapper.find('label').text()).toBe('From (HH:MM, 24-hour)')
        expect(input.attributes('type')).toBe('text')
        expect(input.attributes('inputmode')).toBe('numeric')
        expect(input.attributes('maxlength')).toBe('5')
        expect(input.attributes('placeholder')).toBe('09:30')
        expect(input.attributes('required')).toBeDefined()
    })

    it('normalizes a valid short time on blur', async () => {
        const wrapper = mountField({modelValue: '9:05'})
        await wrapper.find('input').trigger('blur')
        expect(wrapper.emitted('update:modelValue')).toEqual([['09:05']])
    })

    it('does not replace an invalid value on blur', async () => {
        const wrapper = mountField({modelValue: '24:00'})
        await wrapper.find('input').trigger('blur')
        expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })

    it('links field and external errors to the input', () => {
        const wrapper = mountField({
            error: 'Time is required.',
            invalid: true,
            describedBy: 'entry-time-range-error',
        })
        const input = wrapper.find('input')

        expect(input.attributes('aria-invalid')).toBe('true')
        expect(input.attributes('aria-describedby')).toBe(
            'entry-time-range-error entry-time-start-error',
        )
        expect(wrapper.find('[role="alert"]').text()).toBe('Time is required.')
        expect(wrapper.find('#entry-time-start-error').exists()).toBe(true)
    })
})
