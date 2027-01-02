export interface ParsedTimeInput {
  canonical: string
  minutes: number
}

/** Parses the locale-independent 24-hour format accepted by planner forms. */
export function parseTimeInput(value: string): ParsedTimeInput | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value)
  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null

  return {
    canonical: `${match[1].padStart(2, '0')}:${match[2]}`,
    minutes: hours * 60 + minutes,
  }
}
