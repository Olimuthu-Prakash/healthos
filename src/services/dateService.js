let activeDateLocale = 'en-IN'

export function setDateLocale(locale) { activeDateLocale = locale || 'en-IN' }
export function getDateLocale() { return activeDateLocale }

export function dateOnly(value = new Date()) {
  const date = value instanceof Date ? new Date(value) : new Date(value)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(value, amount) {
  const date = new Date(`${dateOnly(value)}T12:00:00`)
  date.setDate(date.getDate() + amount)
  return dateOnly(date)
}

export function nextWeekday(targetDay, from = new Date()) {
  const date = new Date(from)
  const delta = (targetDay - date.getDay() + 7) % 7 || 7
  date.setDate(date.getDate() + delta)
  return dateOnly(date)
}

export function parseRelativeDate(text, from = new Date()) {
  const value = String(text || '').toLowerCase()
  if (/\bday before yesterday\b/.test(value)) return addDays(from, -2)
  if (/\byesterday\b/.test(value)) return addDays(from, -1)
  if (/\btoday\b/.test(value)) return dateOnly(from)
  if (/\btomorrow\b/.test(value)) return addDays(from, 1)

  const numberWords = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }
  const interval = value.match(/\b(?:after|in|within)?\s*(a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)\s+(days?|weeks?|months?)\b/)
  if (interval) {
    const amount = numberWords[interval[1]] ?? Number(interval[1])
    if (Number.isFinite(amount) && amount > 0 && amount <= 365) {
      if (interval[2].startsWith('day')) return addDays(from, amount)
      if (interval[2].startsWith('week')) return addDays(from, amount * 7)
      const date = new Date(`${dateOnly(from)}T12:00:00`)
      const originalDay = date.getDate()
      date.setDate(1)
      date.setMonth(date.getMonth() + amount)
      const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
      date.setDate(Math.min(originalDay, lastDay))
      return dateOnly(date)
    }
  }

  const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
  const dayIndex = weekdays.findIndex(day => new RegExp(`\\b${day}\\b`).test(value))
  if (dayIndex >= 0) {
    const date = new Date(from)
    const delta = (dayIndex - date.getDay() + 7) % 7 || 7
    date.setDate(date.getDate() + delta)
    return dateOnly(date)
  }
  const numeric = value.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/)
  if (numeric) {
    const year = numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3]
    const candidate = new Date(Number(year), Number(numeric[2]) - 1, Number(numeric[1]), 12)
    if (candidate.getFullYear() === Number(year) && candidate.getMonth() === Number(numeric[2]) - 1 && candidate.getDate() === Number(numeric[1])) return dateOnly(candidate)
  }
  return ''
}

export function formatDate(value, options = {}) {
  if (!value) return 'Date not set'
  const date = new Date(`${value}T12:00:00`)
  return new Intl.DateTimeFormat(activeDateLocale, {
    day: 'numeric', month: 'long', year: 'numeric', ...options,
  }).format(date)
}

export function formatShortDate(value) {
  if (!value) return 'Not set'
  return new Intl.DateTimeFormat(activeDateLocale, { day: 'numeric', month: 'short' })
    .format(new Date(`${value}T12:00:00`))
}

export function daysUntil(value) {
  if (!value) return null
  const today = new Date(`${dateOnly()}T00:00:00`)
  const target = new Date(`${value}T00:00:00`)
  return Math.round((target - today) / 86400000)
}
