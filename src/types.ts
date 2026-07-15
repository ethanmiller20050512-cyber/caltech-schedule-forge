export type Day = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri'

export type MeetingKind = 'lecture' | 'recitation' | 'lab'

export interface Meeting {
  day: Day
  start: string
  end: string
  kind: MeetingKind
  building: string
  room: string
}

export interface Course {
  code: string
  title: string
  subject: string
  units: number
  color: string
  tags: string[]
  summary: string
  meetings: Meeting[]
}

export interface PreferenceState {
  avoidNine: boolean
  noFridayAfternoon: boolean
  compactDays: boolean
  optimizeWalking: boolean
}

export interface ScheduleEvent extends Meeting {
  id: string
  code: string
  title: string
  color: string
  durationMinutes: number
  walkMinutes?: number
  violation?: string
  conflict?: boolean
}

export interface Conflict {
  day: Day
  start: string
  end: string
  courses: string[]
}

export type JsonSchedule = Record<
  Day,
  Array<{
    code: string
    kind: MeetingKind
    start: string
    end: string
    room: string
    building: string
  }>
>

export interface ScheduleResult {
  selectedCourses: Course[]
  events: ScheduleEvent[]
  conflicts: Conflict[]
  notes: string[]
  score: number
  totalUnits: number
  jsonSchedule: JsonSchedule
}
