import {describe, expect, it} from 'vitest'
import {parseTimeInput} from '../time'

describe('parseTimeInput', () => {
    it.each([
        ['0:00', '00:00', 0],
        ['9:05', '09:05', 545],
        ['09:05', '09:05', 545],
        ['23:59', '23:59', 1439],
    ])('normalizes %s to canonical 24-hour time', (value, canonical, minutes) => {
        expect(parseTimeInput(value)).toEqual({canonical, minutes})
    })

    it.each([
        '',
        '24:00',
        '23:60',
        '9:60',
        '09:0',
        '09:000',
        '2:30 PM',
        '09:00 ',
        ' 09:00',
        'ab:cd',
    ])('rejects invalid input %s', (value) => {
        expect(parseTimeInput(value)).toBeNull()
    })
})
