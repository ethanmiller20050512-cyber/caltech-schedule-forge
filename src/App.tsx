import { useMemo, useState } from 'react'
import { courseCatalog, days } from './catalog'
import { generateSchedule, timeToMinutes } from './scheduler'
import type { PreferenceState, ScheduleEvent } from './types'
import './index.css'

const startHour = 8
const endHour = 18
const startMinutes = startHour * 60
const endMinutes = endHour * 60
const totalMinutes = endMinutes - startMinutes

const presets = [
  {
    label: 'Core CS load',
    text: 'I need CS 1, Ma 1a, and Ph 1a. Avoid 9am if possible and keep Friday afternoon free.',
  },
  {
    label: 'AI curious',
    text: 'Build me a programming and machine learning schedule with math support and reasonable walking distance.',
  },
  {
    label: 'Balanced STEM',
    text: 'I want chemistry, biology, and economics without long walks between buildings.',
  },
]

const initialRequest =
  'I need CS 1, Ma 1a, and Ph 1a. Avoid 9am if possible and keep Friday afternoon free.'

const initialPreferences: PreferenceState = {
  avoidNine: true,
  noFridayAfternoon: true,
  compactDays: false,
  optimizeWalking: true,
}

function getEventPosition(event: ScheduleEvent) {
  const start = timeToMinutes(event.start)
  const end = timeToMinutes(event.end)
  const top = ((start - startMinutes) / totalMinutes) * 100
  const height = ((end - start) / totalMinutes) * 100

  return {
    top: `${Math.max(0, top)}%`,
    height: `${Math.max(8, height)}%`,
  }
}

function App() {
  const [request, setRequest] = useState(initialRequest)
  const [preferences, setPreferences] = useState(initialPreferences)
  const [copied, setCopied] = useState(false)

  const result = useMemo(
    () => generateSchedule(request, preferences),
    [request, preferences],
  )

  const scheduleJson = useMemo(
    () => JSON.stringify(result.jsonSchedule, null, 2),
    [result.jsonSchedule],
  )

  const updatePreference = (key: keyof PreferenceState) => {
    setPreferences((current) => ({ ...current, [key]: !current[key] }))
  }

  const copySchedule = async () => {
    await navigator.clipboard.writeText(scheduleJson)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <main className="app-shell">
      <section className="hero-band">
        <div className="hero-copy">
          <p className="eyebrow">OpenAI Build Week submission</p>
          <h1>Caltech course requests into clean schedule arrays.</h1>
          <p className="hero-text">
            A tiny scheduler that turns plain English into course selections,
            lecture and recitation blocks, conflict checks, walking notes, and a
            calendar view judges can understand in one pass.
          </p>
        </div>
        <div className="hero-metrics" aria-label="Schedule summary">
          <div>
            <span>{result.selectedCourses.length}</span>
            courses
          </div>
          <div>
            <span>{result.totalUnits}</span>
            units
          </div>
          <div>
            <span>{result.score}</span>
            score
          </div>
        </div>
      </section>

      <section className="workspace-grid">
        <aside className="control-panel" aria-label="Schedule controls">
          <div className="panel-header">
            <p className="eyebrow">Prompt</p>
            <h2>Request</h2>
          </div>

          <textarea
            value={request}
            onChange={(event) => setRequest(event.target.value)}
            aria-label="Plain text course request"
            spellCheck={false}
          />

          <div className="preset-row" aria-label="Preset requests">
            {presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setRequest(preset.text)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="toggle-list">
            <label>
              <input
                type="checkbox"
                checked={preferences.avoidNine}
                onChange={() => updatePreference('avoidNine')}
              />
              Avoid 9am starts
            </label>
            <label>
              <input
                type="checkbox"
                checked={preferences.noFridayAfternoon}
                onChange={() => updatePreference('noFridayAfternoon')}
              />
              Keep Friday afternoon open
            </label>
            <label>
              <input
                type="checkbox"
                checked={preferences.optimizeWalking}
                onChange={() => updatePreference('optimizeWalking')}
              />
              Flag long walks
            </label>
            <label>
              <input
                type="checkbox"
                checked={preferences.compactDays}
                onChange={() => updatePreference('compactDays')}
              />
              Prefer compact weeks
            </label>
          </div>

          <div className="notes-list">
            {result.notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </div>
        </aside>

        <section className="calendar-panel" aria-label="Calendar preview">
          <div className="panel-header split">
            <div>
              <p className="eyebrow">Calendar</p>
              <h2>Generated week</h2>
            </div>
            <p className={result.conflicts.length > 0 ? 'status warn' : 'status ok'}>
              {result.conflicts.length > 0
                ? `${result.conflicts.length} conflict`
                : 'No conflicts'}
            </p>
          </div>

          <div className="calendar-scroll">
            <div className="calendar">
              <div className="time-axis" aria-hidden="true">
                {Array.from({ length: endHour - startHour + 1 }, (_, index) => (
                  <span key={index}>{`${startHour + index}:00`}</span>
                ))}
              </div>

              {days.map((day) => (
                <div className="day-column" key={day}>
                  <div className="day-label">{day}</div>
                  <div className="day-track">
                    {Array.from({ length: endHour - startHour + 1 }, (_, index) => (
                      <span className="hour-line" key={index} />
                    ))}
                    {result.events
                      .filter((event) => event.day === day)
                      .map((event) => (
                        <article
                          key={event.id}
                          className={[
                            'event-card',
                            event.conflict ? 'has-conflict' : '',
                            event.violation ? 'has-warning' : '',
                          ].join(' ')}
                          style={{
                            ...getEventPosition(event),
                            borderColor: event.color,
                            background: `${event.color}18`,
                          }}
                        >
                          <strong>{event.code}</strong>
                          <span>{event.kind}</span>
                          <small>
                            {event.start}-{event.end} · {event.room}
                          </small>
                          {event.walkMinutes ? (
                            <em>{event.walkMinutes} min walk</em>
                          ) : null}
                        </article>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <aside className="output-panel" aria-label="Schedule output">
          <div className="panel-header split">
            <div>
              <p className="eyebrow">Output</p>
              <h2>Schedule arrays</h2>
            </div>
            <button type="button" className="copy-button" onClick={copySchedule}>
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>

          <pre>{scheduleJson}</pre>

          <div className="course-list">
            {result.selectedCourses.map((course) => (
              <article key={course.code} className="course-row">
                <span style={{ background: course.color }} />
                <div>
                  <strong>{course.code}</strong>
                  <p>{course.title}</p>
                </div>
              </article>
            ))}
          </div>
        </aside>
      </section>

      <section className="catalog-strip" aria-label="Course catalog">
        <div>
          <p className="eyebrow">Catalog</p>
          <h2>Strict course data, no made-up classes</h2>
        </div>
        <div className="catalog-grid">
          {courseCatalog.map((course) => (
            <article key={course.code} className="catalog-card">
              <span style={{ background: course.color }} />
              <strong>{course.code}</strong>
              <p>{course.summary}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}

export default App
