import { useEffect, useMemo, useState } from 'react'
import {
  CalendarRange,
  MapPinned,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react'

const TIMELINE_TONES = ['info', 'warning', 'success', 'critical']
const TASK_STATUSES = ['Assigned', 'Open', 'Watch']
const FAMILY_STATUSES = ['LANDED', 'BAGGAGE', 'INBOUND']
const LOCATION_TYPES = ['airport', 'stay', 'mission', 'food']
const BUDGET_TONES = ['cyan', 'green', 'amber', 'red']
const DAY_TONES = ['amber', 'cyan', 'red', 'green']

function toLineText(items = []) {
  return items.join('\n')
}

function idsToText(items = []) {
  return items.join('\n')
}

function pointsToText(items = []) {
  return items.map((item) => `${item.lat}, ${item.lng}`).join('\n')
}

function timelineToText(items = []) {
  return items
    .map((item) => `${item.time} | ${item.title} | ${item.detail} | ${item.tone}`)
    .join('\n')
}

function mealsToText(items = []) {
  return items.map((item) => `${item.time} | ${item.title} | ${item.owner}`).join('\n')
}

function tasksToText(items = []) {
  return items.map((item) => `${item.title} | ${item.owner} | ${item.status}`).join('\n')
}

function familiesToText(items = []) {
  return items
    .map(
      (item) =>
        `${item.id} | ${item.codename} | ${item.name} | ${item.origin} | ${item.inbound} | ${item.members} | ${item.vehicle} | ${item.readiness} | ${item.status} | ${item.lead} | ${item.channel} | ${item.note}`,
    )
    .join('\n')
}

function locationsToText(items = []) {
  return items
    .map(
      (item) =>
        `${item.id} | ${item.label} | ${item.name} | ${item.type} | ${item.lat} | ${item.lng} | ${item.detail} | ${item.window}`,
    )
    .join('\n')
}

function budgetLinesToText(items = []) {
  return items
    .map((item) => `${item.label} | ${item.amount} | ${item.utilization} | ${item.tone}`)
    .join('\n')
}

function splitNonEmptyLines(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function toSlug(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function safeNumber(value, fallback) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function ensureNonEmpty(items, message) {
  if (items.length === 0) {
    throw new Error(message)
  }

  return items
}

function makeUniqueId(prefix, existingIds) {
  const knownIds = new Set(existingIds)
  let index = knownIds.size + 1
  let candidate = `${prefix}-${index}`

  while (knownIds.has(candidate)) {
    index += 1
    candidate = `${prefix}-${index}`
  }

  return candidate
}

function findRouteForDay(scenario, dayId) {
  return scenario.routes.find((route) => route.dayId === dayId) ?? null
}

function parseTimelineText(dayId, text) {
  return splitNonEmptyLines(text).map((line, index) => {
    const [time, title, detail, tone = 'info'] = line.split('|').map((part) => part.trim())

    if (!time || !title || !detail) {
      throw new Error(`Timeline line ${index + 1} must use "time | title | detail | tone".`)
    }

    return {
      id: `${dayId}-custom-event-${index + 1}`,
      dayId,
      time,
      title,
      detail,
      tone: TIMELINE_TONES.includes(tone) ? tone : 'info',
    }
  })
}

function parseMealsText(dayId, text) {
  return splitNonEmptyLines(text).map((line, index) => {
    const [time, title, owner] = line.split('|').map((part) => part.trim())

    if (!time || !title || !owner) {
      throw new Error(`Meal line ${index + 1} must use "time | title | owner".`)
    }

    return {
      id: `${dayId}-custom-meal-${index + 1}`,
      dayId,
      time,
      title,
      owner,
    }
  })
}

function parseTasksText(dayId, text) {
  return splitNonEmptyLines(text).map((line, index) => {
    const [title, owner, status = 'Open'] = line.split('|').map((part) => part.trim())

    if (!title || !owner) {
      throw new Error(`Task line ${index + 1} must use "title | owner | status".`)
    }

    return {
      id: `${dayId}-custom-task-${index + 1}`,
      dayId,
      title,
      owner,
      status: TASK_STATUSES.includes(status) ? status : 'Open',
    }
  })
}

function parseFamiliesText(text) {
  const families = splitNonEmptyLines(text).map((line, index) => {
    const parts = line.split('|').map((part) => part.trim())

    if (parts.length < 12) {
      throw new Error(
        `Family line ${index + 1} must use "id | codename | name | origin | inbound | members | vehicle | readiness | status | lead | channel | note".`,
      )
    }

    const [id, codename, name, origin, inbound, members, vehicle, readiness, status, lead, channel, note] =
      parts

    return {
      id,
      codename,
      name,
      origin,
      inbound,
      members,
      vehicle,
      readiness: safeNumber(readiness, 75),
      status: FAMILY_STATUSES.includes(status) ? status : 'INBOUND',
      lead,
      channel,
      note,
    }
  })

  return ensureNonEmpty(families, 'At least one family row is required.')
}

function parseLocationsText(text) {
  const locations = splitNonEmptyLines(text).map((line, index) => {
    const parts = line.split('|').map((part) => part.trim())

    if (parts.length < 8) {
      throw new Error(
        `Location line ${index + 1} must use "id | label | name | type | lat | lng | detail | window".`,
      )
    }

    const [id, label, name, type, lat, lng, detail, window] = parts
    const parsedLat = Number(lat)
    const parsedLng = Number(lng)

    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
      throw new Error(`Location line ${index + 1} must contain numeric lat/lng values.`)
    }

    return {
      id,
      label,
      name,
      type: LOCATION_TYPES.includes(type) ? type : 'mission',
      lat: parsedLat,
      lng: parsedLng,
      detail,
      window,
    }
  })

  return ensureNonEmpty(locations, 'At least one location row is required.')
}

function parseBudgetLinesText(text) {
  return splitNonEmptyLines(text).map((line, index) => {
    const parts = line.split('|').map((part) => part.trim())

    if (parts.length < 4) {
      throw new Error(`Budget line ${index + 1} must use "label | amount | utilization | tone".`)
    }

    const [label, amount, utilization, tone] = parts

    return {
      id: toSlug(label) || `budget-${index + 1}`,
      label,
      amount,
      utilization: safeNumber(utilization, 0),
      tone: BUDGET_TONES.includes(tone) ? tone : 'cyan',
    }
  })
}

function parseRoutePathText(text) {
  const points = splitNonEmptyLines(text).map((line, index) => {
    const [lat, lng] = line.split(',').map((part) => part.trim())
    const parsedLat = Number(lat)
    const parsedLng = Number(lng)

    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
      throw new Error(`Route point ${index + 1} must use "lat, lng".`)
    }

    return {
      lat: parsedLat,
      lng: parsedLng,
    }
  })

  if (points.length < 2) {
    throw new Error('Route path needs at least two coordinate lines.')
  }

  return points
}

function applyDraftToScenario(scenario, draft) {
  const nextScenario = JSON.parse(JSON.stringify(scenario))
  const parsedTimeline = parseTimelineText(draft.dayId, draft.timeline)
  const parsedMeals = parseMealsText(draft.dayId, draft.meals)
  const parsedTasks = parseTasksText(draft.dayId, draft.tasks)
  const parsedFamilies = parseFamiliesText(draft.families)
  const parsedLocations = parseLocationsText(draft.locations)
  const parsedBudgetLines = parseBudgetLinesText(draft.budgetLines)
  const parsedRouteLocationIds = ensureNonEmpty(
    splitNonEmptyLines(draft.routeLocationIds),
    'Route Location Ids needs at least one line.',
  )
  const parsedRoutePath = parseRoutePathText(draft.routePath)
  const locationIdSet = new Set(parsedLocations.map((location) => location.id))
  const basecampId = draft.basecampId.trim()
  const focusLocationId = draft.routeFocusLocationId.trim()
  const activeRoute = findRouteForDay(nextScenario, draft.dayId)
  const routeId = activeRoute?.id ?? makeUniqueId('route', nextScenario.routes.map((route) => route.id))

  if (!basecampId || !locationIdSet.has(basecampId)) {
    throw new Error('Basecamp Location Id must match one of the location rows.')
  }

  if (!focusLocationId || !locationIdSet.has(focusLocationId)) {
    throw new Error('Focus Location Id must match one of the location rows.')
  }

  if (!parsedRouteLocationIds.every((locationId) => locationIdSet.has(locationId))) {
    throw new Error('Every Route Location Id must match one of the location rows.')
  }

  nextScenario.tripMeta = {
    ...nextScenario.tripMeta,
    codename: draft.codename.trim(),
    title: draft.title.trim(),
    window: draft.window.trim(),
    objective: draft.objective.trim(),
    security: draft.security.trim(),
    basecampId,
    teamCount: safeNumber(draft.teamCount, nextScenario.tripMeta.teamCount),
    peopleCount: safeNumber(draft.peopleCount, nextScenario.tripMeta.peopleCount),
    vehicleCount: safeNumber(draft.vehicleCount, nextScenario.tripMeta.vehicleCount),
  }

  nextScenario.days = nextScenario.days.map((day) =>
    day.id === draft.dayId
      ? {
          ...day,
          label: draft.dayLabel.trim(),
          title: draft.dayTitle.trim(),
          date: draft.dayDate.trim(),
          tone: DAY_TONES.includes(draft.dayTone) ? draft.dayTone : 'cyan',
          weather: draft.dayWeather.trim(),
          summary: draft.daySummary.trim(),
          goals: splitNonEmptyLines(draft.dayGoals),
          threats: splitNonEmptyLines(draft.dayThreats),
          routeIds: [routeId],
          mealIds: parsedMeals.map((meal) => meal.id),
          taskIds: parsedTasks.map((task) => task.id),
        }
      : day,
  )

  const nextRoute = {
    ...(activeRoute ?? {}),
    id: routeId,
    dayId: draft.dayId,
    name: draft.routeName.trim(),
    departure: draft.routeDeparture.trim(),
    arrival: draft.routeArrival.trim(),
    duration: draft.routeDuration.trim(),
    distance: draft.routeDistance.trim(),
    risk: draft.routeRisk.trim(),
    convoy: draft.routeConvoy.trim(),
    focusLocationId,
    locationIds: parsedRouteLocationIds,
    notes: splitNonEmptyLines(draft.routeNotes),
    path: parsedRoutePath,
  }

  nextScenario.routes = activeRoute
    ? nextScenario.routes.map((route) => (route.id === routeId ? nextRoute : route))
    : [...nextScenario.routes, nextRoute]

  nextScenario.timelineEvents = [
    ...nextScenario.timelineEvents.filter((event) => event.dayId !== draft.dayId),
    ...parsedTimeline,
  ]

  nextScenario.meals = [
    ...nextScenario.meals.filter((meal) => meal.dayId !== draft.dayId),
    ...parsedMeals,
  ]

  nextScenario.tasks = [
    ...nextScenario.tasks.filter((task) => task.dayId !== draft.dayId),
    ...parsedTasks,
  ]

  nextScenario.families = parsedFamilies
  nextScenario.locations = parsedLocations
  nextScenario.budget = {
    ...nextScenario.budget,
    total: draft.budgetTotal.trim(),
    spent: draft.budgetSpent.trim(),
    burnRate: safeNumber(draft.budgetBurnRate, nextScenario.budget.burnRate),
    lines: parsedBudgetLines,
  }
  nextScenario.lodging = {
    ...nextScenario.lodging,
    name: draft.lodgingName.trim(),
    checkIn: draft.lodgingCheckIn.trim(),
    checkOut: draft.lodgingCheckOut.trim(),
    rooms: splitNonEmptyLines(draft.lodgingRooms),
    notes: splitNonEmptyLines(draft.lodgingNotes),
  }

  return nextScenario
}

function createDayBlueprint(scenario) {
  const dayId = makeUniqueId('day', scenario.days.map((day) => day.id))
  const routeId = makeUniqueId('route', scenario.routes.map((route) => route.id))
  const basecamp =
    scenario.locations.find((location) => location.id === scenario.tripMeta.basecampId) ??
    scenario.locations[0]
  const secondaryLocation =
    scenario.locations.find((location) => location.id !== basecamp.id) ?? basecamp
  const locationIds = [basecamp.id]

  if (secondaryLocation.id !== basecamp.id) {
    locationIds.push(secondaryLocation.id)
  }

  return {
    day: {
      id: dayId,
      label: `D${scenario.days.length + 1}`,
      title: 'New Mission Day',
      date: 'TBD',
      tone: 'cyan',
      weather: 'Set local weather window',
      summary: 'Define the mission brief for this new day.',
      goals: ['Outline the primary objective'],
      threats: ['Track timing and logistics risk'],
      routeIds: [routeId],
      mealIds: [],
      taskIds: [],
    },
    route: {
      id: routeId,
      dayId,
      name: 'New Route',
      departure: '09:00',
      arrival: '12:00',
      distance: '0 km',
      duration: '0h 00m',
      risk: 'Low',
      convoy: `${scenario.tripMeta.vehicleCount} vehicles`,
      focusLocationId: secondaryLocation.id,
      locationIds,
      notes: ['Add route notes for this day'],
      path: [
        { lat: basecamp.lat, lng: basecamp.lng },
        { lat: secondaryLocation.lat, lng: secondaryLocation.lng },
      ],
    },
  }
}

function buildDraft(scenario, activeDayId) {
  const activeDay = scenario.days.find((day) => day.id === activeDayId) ?? scenario.days[0]
  const activeRoute = findRouteForDay(scenario, activeDay.id) ?? scenario.routes[0]

  return {
    codename: scenario.tripMeta.codename,
    title: scenario.tripMeta.title,
    window: scenario.tripMeta.window,
    objective: scenario.tripMeta.objective,
    security: scenario.tripMeta.security,
    basecampId: scenario.tripMeta.basecampId,
    teamCount: String(scenario.tripMeta.teamCount),
    peopleCount: String(scenario.tripMeta.peopleCount),
    vehicleCount: String(scenario.tripMeta.vehicleCount),
    dayId: activeDay.id,
    dayLabel: activeDay.label,
    dayTitle: activeDay.title,
    dayDate: activeDay.date,
    dayTone: activeDay.tone,
    dayWeather: activeDay.weather,
    daySummary: activeDay.summary,
    dayGoals: toLineText(activeDay.goals),
    dayThreats: toLineText(activeDay.threats),
    routeName: activeRoute?.name ?? '',
    routeDeparture: activeRoute?.departure ?? '',
    routeArrival: activeRoute?.arrival ?? '',
    routeDuration: activeRoute?.duration ?? '',
    routeDistance: activeRoute?.distance ?? '',
    routeRisk: activeRoute?.risk ?? '',
    routeConvoy: activeRoute?.convoy ?? '',
    routeFocusLocationId: activeRoute?.focusLocationId ?? '',
    routeLocationIds: idsToText(activeRoute?.locationIds ?? []),
    routeNotes: toLineText(activeRoute?.notes ?? []),
    routePath: pointsToText(activeRoute?.path ?? []),
    timeline: timelineToText(
      scenario.timelineEvents.filter((event) => event.dayId === activeDay.id),
    ),
    meals: mealsToText(scenario.meals.filter((meal) => meal.dayId === activeDay.id)),
    tasks: tasksToText(scenario.tasks.filter((task) => task.dayId === activeDay.id)),
    families: familiesToText(scenario.families),
    locations: locationsToText(scenario.locations),
    budgetTotal: scenario.budget.total,
    budgetSpent: scenario.budget.spent,
    budgetBurnRate: String(scenario.budget.burnRate),
    budgetLines: budgetLinesToText(scenario.budget.lines),
    lodgingName: scenario.lodging.name,
    lodgingCheckIn: scenario.lodging.checkIn,
    lodgingCheckOut: scenario.lodging.checkOut,
    lodgingRooms: toLineText(scenario.lodging.rooms),
    lodgingNotes: toLineText(scenario.lodging.notes),
  }
}

function Field({ label, hint, children, fullWidth = false }) {
  return (
    <label className={`editor-field ${fullWidth ? 'is-full' : ''}`.trim()}>
      <span className="editor-field__label">{label}</span>
      {children}
      {hint ? <span className="editor-field__hint">{hint}</span> : null}
    </label>
  )
}

export default function ScenarioEditor({
  isOpen,
  onClose,
  scenario,
  activeDayId,
  onDaySelect,
  onSaveScenario,
  onResetScenario,
}) {
  const [draft, setDraft] = useState(() => buildDraft(scenario, activeDayId))
  const [error, setError] = useState('')

  const dayTabs = useMemo(() => scenario.days, [scenario.days])

  useEffect(() => {
    setDraft(buildDraft(scenario, activeDayId))
    setError('')
  }, [scenario, activeDayId, isOpen])

  const activeDay = useMemo(
    () => scenario.days.find((day) => day.id === draft.dayId) ?? scenario.days[0],
    [draft.dayId, scenario.days],
  )

  function updateField(field, value) {
    setDraft((current) => ({
      ...current,
      [field]: value,
    }))
  }

  function handleDayChange(dayId) {
    onDaySelect(dayId)
    setDraft(buildDraft(scenario, dayId))
    setError('')
  }

  function handleSave() {
    try {
      const nextScenario = applyDraftToScenario(scenario, draft)
      onSaveScenario(nextScenario)
      setError('')
    } catch (nextError) {
      setError(nextError.message)
    }
  }

  function handleAddDay() {
    try {
      const scenarioWithDraft = applyDraftToScenario(scenario, draft)
      const blueprint = createDayBlueprint(scenarioWithDraft)
      const nextScenario = {
        ...scenarioWithDraft,
        days: [...scenarioWithDraft.days, blueprint.day],
        routes: [...scenarioWithDraft.routes, blueprint.route],
      }

      onSaveScenario(nextScenario)
      onDaySelect(blueprint.day.id)
      setDraft(buildDraft(nextScenario, blueprint.day.id))
      setError('')
    } catch (nextError) {
      setError(nextError.message)
    }
  }

  function handleDeleteDay() {
    try {
      const scenarioWithDraft = applyDraftToScenario(scenario, draft)

      if (scenarioWithDraft.days.length <= 1) {
        throw new Error('At least one day must remain in the itinerary.')
      }

      const currentIndex = scenarioWithDraft.days.findIndex((day) => day.id === activeDay.id)
      const remainingDays = scenarioWithDraft.days.filter((day) => day.id !== activeDay.id)
      const nextDay = remainingDays[Math.min(currentIndex, remainingDays.length - 1)]
      const nextScenario = {
        ...scenarioWithDraft,
        days: remainingDays,
        routes: scenarioWithDraft.routes.filter((route) => route.dayId !== activeDay.id),
        timelineEvents: scenarioWithDraft.timelineEvents.filter(
          (event) => event.dayId !== activeDay.id,
        ),
        meals: scenarioWithDraft.meals.filter((meal) => meal.dayId !== activeDay.id),
        tasks: scenarioWithDraft.tasks.filter((task) => task.dayId !== activeDay.id),
      }

      onSaveScenario(nextScenario)
      onDaySelect(nextDay.id)
      setDraft(buildDraft(nextScenario, nextDay.id))
      setError('')
    } catch (nextError) {
      setError(nextError.message)
    }
  }

  if (!isOpen) {
    return null
  }

  return (
    <div className="editor-backdrop" role="presentation">
      <aside className="editor-drawer" aria-label="Scenario editor">
        <header className="editor-drawer__header">
          <div>
            <p className="eyebrow">Scenario Editor</p>
            <h2>Trip Builder</h2>
            <p className="editor-drawer__copy">
              Sample data stays live by default. Use this panel to override the itinerary, route
              geometry, family roster, map nodes, budget, and lodging details locally.
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close editor">
            <X size={18} />
          </button>
        </header>

        <div className="editor-drawer__body">
          <div className="editor-section">
            <div className="editor-section__header">
              <SlidersHorizontal size={16} />
              <span>Global Brief</span>
            </div>
            <div className="editor-grid editor-grid--tight">
              <Field label="Codename">
                <input
                  value={draft.codename}
                  onChange={(event) => updateField('codename', event.target.value)}
                />
              </Field>
              <Field label="Travel Window">
                <input
                  value={draft.window}
                  onChange={(event) => updateField('window', event.target.value)}
                />
              </Field>
              <Field label="Security">
                <input
                  value={draft.security}
                  onChange={(event) => updateField('security', event.target.value)}
                />
              </Field>
              <Field label="App Title">
                <input
                  value={draft.title}
                  onChange={(event) => updateField('title', event.target.value)}
                />
              </Field>
              <Field label="Basecamp Location Id">
                <input
                  value={draft.basecampId}
                  onChange={(event) => updateField('basecampId', event.target.value)}
                />
              </Field>
              <Field label="People Count">
                <input
                  value={draft.peopleCount}
                  onChange={(event) => updateField('peopleCount', event.target.value)}
                />
              </Field>
              <Field label="Team Count">
                <input
                  value={draft.teamCount}
                  onChange={(event) => updateField('teamCount', event.target.value)}
                />
              </Field>
              <Field label="Vehicle Count">
                <input
                  value={draft.vehicleCount}
                  onChange={(event) => updateField('vehicleCount', event.target.value)}
                />
              </Field>
              <Field label="Objective" hint="Updates the top mission summary." fullWidth>
                <textarea
                  rows="3"
                  value={draft.objective}
                  onChange={(event) => updateField('objective', event.target.value)}
                />
              </Field>
            </div>
          </div>

          <div className="editor-section">
            <div className="editor-section__header editor-section__header--spread">
              <div className="editor-section__title">
                <CalendarRange size={16} />
                <span>Daily Plan</span>
              </div>
              <div className="editor-inline-actions">
                <button type="button" className="control-button is-secondary" onClick={handleAddDay}>
                  <Plus size={16} />
                  Add Day
                </button>
                <button
                  type="button"
                  className="control-button is-secondary"
                  onClick={handleDeleteDay}
                  disabled={scenario.days.length <= 1}
                >
                  <Trash2 size={16} />
                  Delete Day
                </button>
              </div>
            </div>
            <div className="editor-tabs">
              {dayTabs.map((day) => (
                <button
                  key={day.id}
                  type="button"
                  className={`editor-tabs__button ${day.id === activeDay.id ? 'is-active' : ''}`}
                  onClick={() => handleDayChange(day.id)}
                >
                  <span>{day.label}</span>
                  <strong>{day.title}</strong>
                  <small>{day.date}</small>
                </button>
              ))}
            </div>

            <div className="editor-grid">
              <Field label="Day Label">
                <input
                  value={draft.dayLabel}
                  onChange={(event) => updateField('dayLabel', event.target.value)}
                />
              </Field>
              <Field label="Day Title">
                <input
                  value={draft.dayTitle}
                  onChange={(event) => updateField('dayTitle', event.target.value)}
                />
              </Field>
              <Field label="Date">
                <input
                  value={draft.dayDate}
                  onChange={(event) => updateField('dayDate', event.target.value)}
                />
              </Field>
              <Field label="Tone">
                <select
                  value={draft.dayTone}
                  onChange={(event) => updateField('dayTone', event.target.value)}
                >
                  {DAY_TONES.map((tone) => (
                    <option key={tone} value={tone}>
                      {tone}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Weather">
                <input
                  value={draft.dayWeather}
                  onChange={(event) => updateField('dayWeather', event.target.value)}
                />
              </Field>
              <Field label="Summary" hint="One paragraph briefing for the active day." fullWidth>
                <textarea
                  rows="4"
                  value={draft.daySummary}
                  onChange={(event) => updateField('daySummary', event.target.value)}
                />
              </Field>
              <Field label="Goals" hint="One item per line." fullWidth>
                <textarea
                  rows="5"
                  value={draft.dayGoals}
                  onChange={(event) => updateField('dayGoals', event.target.value)}
                />
              </Field>
              <Field label="Threats" hint="One item per line." fullWidth>
                <textarea
                  rows="5"
                  value={draft.dayThreats}
                  onChange={(event) => updateField('dayThreats', event.target.value)}
                />
              </Field>
            </div>
          </div>

          <div className="editor-section">
            <div className="editor-section__header">
              <MapPinned size={16} />
              <span>Route + Map Data</span>
            </div>
            <div className="editor-grid editor-grid--tight">
              <Field label="Route Name">
                <input
                  value={draft.routeName}
                  onChange={(event) => updateField('routeName', event.target.value)}
                />
              </Field>
              <Field label="Departure">
                <input
                  value={draft.routeDeparture}
                  onChange={(event) => updateField('routeDeparture', event.target.value)}
                />
              </Field>
              <Field label="Arrival">
                <input
                  value={draft.routeArrival}
                  onChange={(event) => updateField('routeArrival', event.target.value)}
                />
              </Field>
              <Field label="Duration">
                <input
                  value={draft.routeDuration}
                  onChange={(event) => updateField('routeDuration', event.target.value)}
                />
              </Field>
              <Field label="Distance">
                <input
                  value={draft.routeDistance}
                  onChange={(event) => updateField('routeDistance', event.target.value)}
                />
              </Field>
              <Field label="Risk">
                <input
                  value={draft.routeRisk}
                  onChange={(event) => updateField('routeRisk', event.target.value)}
                />
              </Field>
              <Field label="Convoy Label">
                <input
                  value={draft.routeConvoy}
                  onChange={(event) => updateField('routeConvoy', event.target.value)}
                />
              </Field>
              <Field label="Focus Location Id">
                <input
                  value={draft.routeFocusLocationId}
                  onChange={(event) => updateField('routeFocusLocationId', event.target.value)}
                />
              </Field>
              <Field
                label="Route Location Ids"
                hint="One location id per line, in travel order."
                fullWidth
              >
                <textarea
                  rows="5"
                  value={draft.routeLocationIds}
                  onChange={(event) => updateField('routeLocationIds', event.target.value)}
                />
              </Field>
              <Field label="Route Notes" hint="One note per line." fullWidth>
                <textarea
                  rows="5"
                  value={draft.routeNotes}
                  onChange={(event) => updateField('routeNotes', event.target.value)}
                />
              </Field>
              <Field
                label="Route Path"
                hint='One coordinate per line, using "lat, lng".'
                fullWidth
              >
                <textarea
                  rows="8"
                  value={draft.routePath}
                  onChange={(event) => updateField('routePath', event.target.value)}
                />
              </Field>
            </div>
          </div>

          <div className="editor-section">
            <div className="editor-section__header">
              <CalendarRange size={16} />
              <span>Ops Feeds</span>
            </div>
            <div className="editor-grid">
              <Field
                label="Timeline"
                hint='Format: "12:35 | title | detail | info". Tone: info, warning, success, critical.'
                fullWidth
              >
                <textarea
                  rows="8"
                  value={draft.timeline}
                  onChange={(event) => updateField('timeline', event.target.value)}
                />
              </Field>
              <Field
                label="Meals"
                hint='Format: "18:40 | dinner title | owner".'
                fullWidth
              >
                <textarea
                  rows="6"
                  value={draft.meals}
                  onChange={(event) => updateField('meals', event.target.value)}
                />
              </Field>
              <Field
                label="Tasks"
                hint='Format: "task title | owner | Assigned". Status: Assigned, Open, Watch.'
                fullWidth
              >
                <textarea
                  rows="7"
                  value={draft.tasks}
                  onChange={(event) => updateField('tasks', event.target.value)}
                />
              </Field>
            </div>
          </div>

          <div className="editor-section">
            <div className="editor-section__header">
              <Users size={16} />
              <span>Roster + Nodes</span>
            </div>
            <div className="editor-grid">
              <Field
                label="Families"
                hint='Format: "id | codename | name | origin | inbound | members | vehicle | readiness | status | lead | channel | note".'
                fullWidth
              >
                <textarea
                  rows="8"
                  value={draft.families}
                  onChange={(event) => updateField('families', event.target.value)}
                />
              </Field>
              <Field
                label="Locations"
                hint='Format: "id | label | name | type | lat | lng | detail | window".'
                fullWidth
              >
                <textarea
                  rows="9"
                  value={draft.locations}
                  onChange={(event) => updateField('locations', event.target.value)}
                />
              </Field>
            </div>
          </div>

          <div className="editor-section">
            <div className="editor-section__header">
              <SlidersHorizontal size={16} />
              <span>Budget + Lodging</span>
            </div>
            <div className="editor-grid editor-grid--tight">
              <Field label="Budget Total">
                <input
                  value={draft.budgetTotal}
                  onChange={(event) => updateField('budgetTotal', event.target.value)}
                />
              </Field>
              <Field label="Budget Spent">
                <input
                  value={draft.budgetSpent}
                  onChange={(event) => updateField('budgetSpent', event.target.value)}
                />
              </Field>
              <Field label="Burn Rate">
                <input
                  value={draft.budgetBurnRate}
                  onChange={(event) => updateField('budgetBurnRate', event.target.value)}
                />
              </Field>
              <Field
                label="Budget Lines"
                hint='Format: "label | amount | utilization | tone". Tone: cyan, green, amber, red.'
                fullWidth
              >
                <textarea
                  rows="6"
                  value={draft.budgetLines}
                  onChange={(event) => updateField('budgetLines', event.target.value)}
                />
              </Field>
              <Field label="Lodging Name">
                <input
                  value={draft.lodgingName}
                  onChange={(event) => updateField('lodgingName', event.target.value)}
                />
              </Field>
              <Field label="Check-in">
                <input
                  value={draft.lodgingCheckIn}
                  onChange={(event) => updateField('lodgingCheckIn', event.target.value)}
                />
              </Field>
              <Field label="Check-out">
                <input
                  value={draft.lodgingCheckOut}
                  onChange={(event) => updateField('lodgingCheckOut', event.target.value)}
                />
              </Field>
              <Field label="Rooms" hint="One room label per line." fullWidth>
                <textarea
                  rows="4"
                  value={draft.lodgingRooms}
                  onChange={(event) => updateField('lodgingRooms', event.target.value)}
                />
              </Field>
              <Field label="Lodging Notes" hint="One note per line." fullWidth>
                <textarea
                  rows="5"
                  value={draft.lodgingNotes}
                  onChange={(event) => updateField('lodgingNotes', event.target.value)}
                />
              </Field>
            </div>
          </div>
        </div>

        <footer className="editor-drawer__footer">
          <div>
            {error ? <p className="editor-error">{error}</p> : null}
            <p className="editor-footnote">
              Saved edits stay in this browser only. You can always fall back to the original sample
              scenario.
            </p>
          </div>
          <div className="editor-actions">
            <button type="button" className="control-button is-secondary" onClick={onResetScenario}>
              <RotateCcw size={16} />
              Reset Sample
            </button>
            <button type="button" className="control-button" onClick={handleSave}>
              <Save size={16} />
              Save Builder Changes
            </button>
          </div>
        </footer>
      </aside>
    </div>
  )
}
