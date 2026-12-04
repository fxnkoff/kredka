import {describe, expect, it} from 'vitest'
import {addDays, startOfWeek, toIsoDate} from '../dates'

// Dates are constructed from local components (new Date(year, month,
// day)), so the suite stays valid in any timezone it runs in.
describe('planner dates', () => {
    it('starts the week on Monday for mid-week dates', () => {
        // 2026-12-09 is a Wednesday; its Monday is 2026-12-07.
        expect(toIsoDate(startOfWeek(new Date(2026, 11, 9)))).toBe('2026-12-07')
    })

    it('keeps Sundays in the week that started six days earlier', () => {
        // 2026-12-13 is a Sunday; its Monday is 2026-12-07.
        expect(toIsoDate(startOfWeek(new Date(2026, 11, 13)))).toBe('2026-12-07')
    })

    it('adds days across month, year and leap-year boundaries', () => {
        expect(toIsoDate(addDays(new Date(2026, 11, 31), 1))).toBe('2027-01-01')
        expect(toIsoDate(addDays(new Date(2028, 1, 28), 1))).toBe('2028-02-29')
    })

    it('formats ISO dates with zero padding', () => {
        expect(toIsoDate(new Date(2026, 2, 7))).toBe('2026-03-07')
    })
})
