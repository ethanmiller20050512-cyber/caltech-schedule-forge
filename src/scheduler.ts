import { buildingCoordinates, courseCatalog, days } from './catalog'
import type {
  Conflict,
  Course,
  JsonSchedule,
  PreferenceState,
  ScheduleEvent,
  ScheduleResult,
} from './types'

const codePattern = /[a-z]{1,4}\s*\/?\s*[a-z]{0,3}\s*\d{1,3}[a-z]?/gi

export function timeToMinutes(time: string) {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function compact(value: string) {
  return normalize(value).replace(/\s+/g, '')
}

function tokensFor(value: string) {
  return new Set(normalize(value).split(' ').filter(Boolean))
}

function includesPhrase(text: string, tokens: Set<string>, phrase: string) {
  const normalizedPhrase = normalize(phrase)

  if (normalizedPhrase.includes(' ')) {
    return text.includes(normalizedPhrase)
  }

  return tokens.has(normalizedPhrase)
}

function inferPreferences(request: string, preferences: PreferenceState) {
  const normalized = normalize(request)

  return {
    avoidNine:
      preferences.avoidNine ||
      normalized.includes('avoid 9') ||
      normalized.includes('late morning') ||
      normalized.includes('sleep'),
    noFridayAfternoon:
      preferences.noFridayAfternoon ||
      normalized.includes('no friday') ||
      normalized.includes('friday afternoon') ||
      normalized.includes('free friday'),
    compactDays:
      preferences.compactDays ||
      normalized.includes('compact') ||
      normalized.includes('fewer days'),
    optimizeWalking:
      preferences.optimizeWalking ||
      normalized.includes('walk') ||
      normalized.includes('distance') ||
      normalized.includes('near'),
  }
}

function scoreCourse(course: Course, request: string) {
  const normalized = normalize(request)
  const tokens = tokensFor(request)
  const compactRequest = compact(request)
  const requestedCodes = request.match(codePattern)?.map(compact) ?? []
  const compactCode = compact(course.code)

  let score = requestedCodes.includes(compactCode) ? 16 : 0

  if (compactRequest.includes(compactCode)) {
    score += 12
  }

  for (const tag of course.tags) {
    if (includesPhrase(normalized, tokens, tag)) {
      score += 3
    }
  }

  for (const word of normalize(course.title).split(' ')) {
    if (word.length > 4 && tokens.has(word)) {
      score += 1
    }
  }

  return score
}

function selectCourses(request: string, preferences: PreferenceState) {
  const explicitScores = courseCatalog
    .map((course) => ({ course, score: scoreCourse(course, request) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)

  if (explicitScores.length > 0) {
    return explicitScores.slice(0, 4).map((entry) => entry.course)
  }

  if (preferences.optimizeWalking) {
    return courseCatalog
      .filter((course) => ['CS 1', 'ACM 95a', 'Ma 1a'].includes(course.code))
      .slice(0, 3)
  }

  return courseCatalog
    .filter((course) => ['CS 1', 'Ma 1a', 'Ph 1a'].includes(course.code))
    .slice(0, 3)
}

function distanceMinutes(from: string, to: string) {
  const a = buildingCoordinates[from]
  const b = buildingCoordinates[to]

  if (!a || !b || from === to) {
    return 0
  }

  const meters = Math.hypot(a.x - b.x, a.y - b.y)
  return Math.max(1, Math.round(meters / 75))
}

function buildEvents(courses: Course[], preferences: PreferenceState) {
  const events = courses.flatMap((course) =>
    course.meetings.map<ScheduleEvent>((meeting, index) => {
      const startsAt = timeToMinutes(meeting.start)
      const violation =
        preferences.avoidNine && startsAt < 10 * 60
          ? 'Early start'
          : preferences.noFridayAfternoon &&
              meeting.day === 'Fri' &&
              startsAt >= 12 * 60
            ? 'Friday afternoon'
            : undefined

      return {
        ...meeting,
        id: `${course.code}-${meeting.day}-${meeting.start}-${index}`,
        code: course.code,
        title: course.title,
        color: course.color,
        durationMinutes: timeToMinutes(meeting.end) - startsAt,
        violation,
      }
    }),
  )

  if (!preferences.optimizeWalking) {
    return events
  }

  return days.flatMap((day) => {
    const dayEvents = events
      .filter((event) => event.day === day)
      .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start))

    return dayEvents.map((event, index) => {
      const previous = dayEvents[index - 1]
      const walkMinutes = previous
        ? distanceMinutes(previous.building, event.building)
        : undefined

      return {
        ...event,
        walkMinutes,
        violation:
          walkMinutes && walkMinutes >= 6
            ? event.violation ?? 'Long walk'
            : event.violation,
      }
    })
  })
}

function detectConflicts(events: ScheduleEvent[]) {
  const conflicts: Conflict[] = []
  const markedEvents = events.map((event) => ({ ...event }))

  for (const day of days) {
    const dayEvents = markedEvents
      .filter((event) => event.day === day)
      .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start))

    for (let index = 0; index < dayEvents.length - 1; index += 1) {
      const current = dayEvents[index]
      const next = dayEvents[index + 1]

      if (timeToMinutes(current.end) > timeToMinutes(next.start)) {
        current.conflict = true
        next.conflict = true
        conflicts.push({
          day,
          start: next.start,
          end: current.end < next.end ? current.end : next.end,
          courses: [current.code, next.code],
        })
      }
    }
  }

  return { conflicts, events: markedEvents }
}

function toJsonSchedule(events: ScheduleEvent[]): JsonSchedule {
  const schedule: JsonSchedule = {
    Mon: [],
    Tue: [],
    Wed: [],
    Thu: [],
    Fri: [],
  }

  for (const event of events) {
    schedule[event.day].push({
      code: event.code,
      kind: event.kind,
      start: event.start,
      end: event.end,
      room: event.room,
      building: event.building,
    })
  }

  for (const day of days) {
    schedule[day].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start))
  }

  return schedule
}

function buildNotes(
  selectedCourses: Course[],
  events: ScheduleEvent[],
  conflicts: Conflict[],
  preferences: PreferenceState,
) {
  const notes = [
    `Selected ${selectedCourses.length} catalog-backed courses from strict local data.`,
  ]

  if (preferences.avoidNine) {
    notes.push('Early starts are flagged so the model cannot hide schedule violations.')
  }

  if (preferences.noFridayAfternoon) {
    notes.push('Friday afternoon meetings are visible in the output instead of being dropped.')
  }

  if (preferences.optimizeWalking) {
    const walks = events
      .map((event) => event.walkMinutes)
      .filter((walk): walk is number => typeof walk === 'number')
    const average =
      walks.length > 0
        ? Math.round(walks.reduce((sum, walk) => sum + walk, 0) / walks.length)
        : 0

    notes.push(`Walking estimate is ${average} minutes between adjacent blocks on average.`)
  }

  if (conflicts.length > 0) {
    notes.push(`${conflicts.length} overlap was detected and marked in the calendar.`)
  } else {
    notes.push('No overlapping lecture, recitation, or lab blocks were detected.')
  }

  return notes
}

export function generateSchedule(
  request: string,
  rawPreferences: PreferenceState,
): ScheduleResult {
  const preferences = inferPreferences(request, rawPreferences)
  const selectedCourses = selectCourses(request, preferences)
  const rawEvents = buildEvents(selectedCourses, preferences)
  const { events, conflicts } = detectConflicts(rawEvents)
  const violations = events.filter((event) => event.violation).length
  const longWalks = events.filter((event) => (event.walkMinutes ?? 0) >= 6).length
  const uniqueDays = new Set(events.map((event) => event.day)).size
  const compactPenalty = preferences.compactDays ? Math.max(0, uniqueDays - 3) * 4 : 0
  const score = Math.max(
    0,
    100 - conflicts.length * 18 - violations * 5 - longWalks * 2 - compactPenalty,
  )

  return {
    selectedCourses,
    events,
    conflicts,
    notes: buildNotes(selectedCourses, events, conflicts, preferences),
    score,
    totalUnits: selectedCourses.reduce((sum, course) => sum + course.units, 0),
    jsonSchedule: toJsonSchedule(events),
  }
}
