import {
  budget,
  days,
  families,
  lodging,
  locations,
  meals,
  routes,
  tasks,
  timelineEvents,
  tripMeta,
} from './jejuTrip'

export const sampleScenario = {
  budget,
  days,
  families,
  lodging,
  locations,
  meals,
  routes,
  tasks,
  timelineEvents,
  tripMeta,
}

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value))
}

function pickArray(value, fallback) {
  return Array.isArray(value) ? value : cloneValue(fallback)
}

export function cloneScenario(value = sampleScenario) {
  return cloneValue(value)
}

export function hydrateScenario(value) {
  const base = cloneScenario(sampleScenario)

  if (!value || typeof value !== 'object') {
    return base
  }

  return {
    ...base,
    ...value,
    tripMeta: {
      ...base.tripMeta,
      ...(value.tripMeta ?? {}),
    },
    budget: {
      ...base.budget,
      ...(value.budget ?? {}),
      lines: pickArray(value.budget?.lines, base.budget.lines),
    },
    lodging: {
      ...base.lodging,
      ...(value.lodging ?? {}),
      rooms: pickArray(value.lodging?.rooms, base.lodging.rooms),
      notes: pickArray(value.lodging?.notes, base.lodging.notes),
    },
    days: pickArray(value.days, base.days),
    families: pickArray(value.families, base.families),
    locations: pickArray(value.locations, base.locations),
    meals: pickArray(value.meals, base.meals),
    routes: pickArray(value.routes, base.routes),
    tasks: pickArray(value.tasks, base.tasks),
    timelineEvents: pickArray(value.timelineEvents, base.timelineEvents),
  }
}
