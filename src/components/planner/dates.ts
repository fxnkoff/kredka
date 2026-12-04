// Civil-date helpers for the planner. Planner data is plain civil
// dates (no timezones), so everything below works on local Date
// components and never calls toISOString (it would shift by UTC).

/** Adds whole days to a date, keeping the local time of day. */
export function addDays(date: Date, days: number): Date {
    const next = new Date(date)
    next.setDate(next.getDate() + days)
    return next
}

/** Monday of the week containing the given date (weeks start on Monday). */
export function startOfWeek(date: Date): Date {
    const monday = addDays(date, -((date.getDay() + 6) % 7))
    monday.setHours(0, 0, 0, 0)
    return monday
}

/** Formats a date as "YYYY-MM-DD" from local civil components. */
export function toIsoDate(date: Date): string {
    const year = String(date.getFullYear()).padStart(4, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}
