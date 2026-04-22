import {
  startTransition,
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
} from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  CarFront,
  ChevronRight,
  CircleGauge,
  Edit3,
  MapPinned,
  Play,
  Pause,
  RefreshCcw,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react'
import CommandMap from './components/CommandMap'
import ScenarioEditor from './components/ScenarioEditor'
import { cloneScenario, hydrateScenario, sampleScenario } from './data/sampleScenario'
import { useLocalStorageState } from './hooks/useLocalStorageState'

const STATUS_CLASS = {
  LANDED: 'success',
  BAGGAGE: 'warning',
  INBOUND: 'info',
  Assigned: 'info',
  Open: 'warning',
  Watch: 'danger',
}

const TIMELINE_CLASS = {
  info: 'info',
  warning: 'warning',
  success: 'success',
  critical: 'danger',
}

const STORAGE_PREFIX = 'jeju-command-center-v2'

function Card({ className = '', title, eyebrow, children, headerExtra }) {
  return (
    <motion.section
      className={`panel ${className}`.trim()}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    >
      <header className="panel__header">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h2 className="panel__title">{title}</h2>
        </div>
        {headerExtra}
      </header>
      {children}
    </motion.section>
  )
}

function Pill({ children, tone = 'default' }) {
  return <span className={`pill is-${tone}`}>{children}</span>
}

function Metric({ label, value, subtext, icon: Icon }) {
  return (
    <div className="metric">
      <div className="metric__label">
        {Icon ? <Icon size={15} /> : null}
        <span>{label}</span>
      </div>
      <strong className="metric__value">{value}</strong>
      {subtext ? <span className="metric__subtext">{subtext}</span> : null}
    </div>
  )
}

function BudgetBar({ line }) {
  return (
    <div className="budget-line">
      <div className="budget-line__header">
        <span>{line.label}</span>
        <strong>{line.amount}</strong>
      </div>
      <div className="budget-line__track">
        <div
          className={`budget-line__fill is-${line.tone}`}
          style={{ width: `${line.utilization}%` }}
        />
      </div>
    </div>
  )
}

export default function App() {
  const [scenarioState, setScenarioState] = useLocalStorageState(
    `${STORAGE_PREFIX}-scenario`,
    () => cloneScenario(sampleScenario),
  )
  const [activeDayId, setActiveDayId] = useLocalStorageState(
    `${STORAGE_PREFIX}-day`,
    sampleScenario.days[0].id,
  )
  const [selectedRouteId, setSelectedRouteId] = useLocalStorageState(
    `${STORAGE_PREFIX}-route`,
    sampleScenario.routes[0].id,
  )
  const [selectedLocationId, setSelectedLocationId] = useLocalStorageState(
    `${STORAGE_PREFIX}-location`,
    sampleScenario.tripMeta.basecampId,
  )
  const [playback, setPlayback] = useLocalStorageState(`${STORAGE_PREFIX}-playback`, {
    isPlaying: false,
    progress: 0.18,
  })
  const [isEditorOpen, setIsEditorOpen] = useState(false)

  const scenario = useMemo(() => hydrateScenario(scenarioState), [scenarioState])
  const { budget, days, families, lodging, locations, meals, routes, tasks, timelineEvents, tripMeta } =
    scenario

  const activeDay = useMemo(
    () => days.find((day) => day.id === activeDayId) ?? days[0],
    [activeDayId, days],
  )

  const activeDayRoutes = useMemo(
    () => routes.filter((route) => route.dayId === activeDay.id),
    [activeDay.id, routes],
  )

  useEffect(() => {
    if (!days.some((day) => day.id === activeDayId)) {
      setActiveDayId(days[0].id)
    }
  }, [activeDayId, days, setActiveDayId])

  useEffect(() => {
    const fallbackRouteId = activeDayRoutes[0]?.id ?? routes[0]?.id

    if (fallbackRouteId && !activeDayRoutes.some((route) => route.id === selectedRouteId)) {
      setSelectedRouteId(fallbackRouteId)
      setPlayback((current) => ({
        ...current,
        isPlaying: false,
        progress: 0.12,
      }))
    }
  }, [activeDayRoutes, routes, selectedRouteId, setPlayback, setSelectedRouteId])

  const deferredRouteId = useDeferredValue(selectedRouteId)
  const activeRoute = useMemo(
    () =>
      routes.find((route) => route.id === deferredRouteId) ??
      activeDayRoutes[0] ??
      routes[0],
    [activeDayRoutes, deferredRouteId, routes],
  )

  const selectedLocation = useMemo(
    () =>
      locations.find((location) => location.id === selectedLocationId) ??
      locations.find((location) => location.id === activeRoute.focusLocationId) ??
      locations[0],
    [activeRoute.focusLocationId, locations, selectedLocationId],
  )

  useEffect(() => {
    const locationIds = locations.map((location) => location.id)
    const fallbackLocationId =
      locations.find((location) => location.id === activeRoute.focusLocationId)?.id ??
      locations[0]?.id

    if (fallbackLocationId && !locationIds.includes(selectedLocationId)) {
      setSelectedLocationId(fallbackLocationId)
    }
  }, [activeRoute.focusLocationId, locations, selectedLocationId, setSelectedLocationId])

  const dayMeals = useMemo(
    () => meals.filter((meal) => meal.dayId === activeDay.id),
    [activeDay.id, meals],
  )

  const dayTasks = useMemo(
    () => tasks.filter((task) => task.dayId === activeDay.id),
    [activeDay.id, tasks],
  )

  const routeNodeIds = useMemo(
    () => Array.from(new Set(activeRoute.locationIds)),
    [activeRoute.locationIds],
  )

  const dayTimeline = useMemo(
    () => timelineEvents.filter((event) => event.dayId === activeDay.id),
    [activeDay.id, timelineEvents],
  )

  const readinessAverage = Math.round(
    families.reduce((accumulator, family) => accumulator + family.readiness, 0) /
      Math.max(1, families.length),
  )

  const updatePlayback = useEffectEvent(() => {
    setPlayback((current) => {
      if (!current.isPlaying) {
        return current
      }

      const nextProgress = current.progress + 0.008

      if (nextProgress >= 1) {
        return {
          isPlaying: false,
          progress: 1,
        }
      }

      return {
        ...current,
        progress: nextProgress,
      }
    })
  })

  useEffect(() => {
    if (!playback.isPlaying) {
      return
    }

    const intervalId = window.setInterval(() => {
      updatePlayback()
    }, 90)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [playback.isPlaying, updatePlayback])

  const missionPulse = useMemo(() => {
    if (activeDay.tone === 'red') {
      return 'High tempo'
    }
    if (activeDay.tone === 'green') {
      return 'Controlled exit'
    }
    if (activeDay.tone === 'amber') {
      return 'Assembly'
    }
    return 'Cruise'
  }, [activeDay.tone])

  function handleSaveScenario(nextScenario) {
    setScenarioState(cloneScenario(nextScenario))
  }

  function handleResetScenario() {
    setScenarioState(cloneScenario(sampleScenario))
    setActiveDayId(sampleScenario.days[0].id)
    setSelectedRouteId(sampleScenario.routes[0].id)
    setSelectedLocationId(sampleScenario.tripMeta.basecampId)
    setPlayback({
      isPlaying: false,
      progress: 0.18,
    })
  }

  const lodgingStayCount = lodging.stays?.length ?? 0

  return (
    <div className="app-shell">
      <div className="ambient-grid" />
      <header className="topbar">
        <div className="topbar__identity">
          <p className="eyebrow">NAVER GEOSPATIAL / FAMILY INTERNAL</p>
          <h1>{tripMeta.codename}</h1>
          <p className="topbar__summary">{tripMeta.objective}</p>
        </div>
        <div className="topbar__meta">
          <Metric
            label="Window"
            value={tripMeta.window}
            subtext={tripMeta.theater}
            icon={MapPinned}
          />
          <Metric
            label="Teams"
            value={`${tripMeta.teamCount} / ${tripMeta.peopleCount} pax`}
            subtext={`${tripMeta.vehicleCount} vehicles`}
            icon={Users}
          />
          <Metric
            label="Budget Burn"
            value={`${budget.burnRate}%`}
            subtext={`${budget.spent} / ${budget.total}`}
            icon={Wallet}
          />
          <Metric
            label="Readiness"
            value={`${readinessAverage}%`}
            subtext={missionPulse}
            icon={CircleGauge}
          />
        </div>
      </header>

      <section className="toolbar">
        <div className="day-switcher">
          {days.map((day) => (
            <button
              key={day.id}
              type="button"
              className={`day-switcher__button ${day.id === activeDay.id ? 'is-active' : ''}`}
              onClick={() => {
                startTransition(() => {
                  setActiveDayId(day.id)
                  setPlayback({
                    isPlaying: false,
                    progress: 0.12,
                  })
                })
              }}
            >
              <span>{day.label}</span>
              <strong>{day.title}</strong>
              <small>{day.date}</small>
            </button>
          ))}
        </div>
        <div className="toolbar__side">
          <div className="toolbar__pills">
            <Pill tone="default">
              <ShieldCheck size={14} />
              {tripMeta.security}
            </Pill>
            <Pill tone={activeDay.tone}>{activeDay.weather}</Pill>
            <Pill tone="cyan">Next Route {activeRoute.departure}</Pill>
          </div>
          <button
            type="button"
            className="control-button is-secondary toolbar__editor-button"
            onClick={() => setIsEditorOpen(true)}
          >
            <Edit3 size={16} />
            Edit Scenario
          </button>
        </div>
      </section>

      <main className="dashboard-grid">
        <Card className="panel--brief" eyebrow="Daily Brief" title={activeDay.title}>
          <p className="panel__copy">{activeDay.summary}</p>
          <div className="stats-row">
            <div className="stats-chip">
              <span>Route</span>
              <strong>{activeRoute.name}</strong>
            </div>
            <div className="stats-chip">
              <span>Duration</span>
              <strong>{activeRoute.duration}</strong>
            </div>
            <div className="stats-chip">
              <span>Risk</span>
              <strong>{activeRoute.risk}</strong>
            </div>
          </div>

          <div className="signal-block">
            <h3>Primary Objectives</h3>
            {activeDay.goals.length ? (
              <ul className="signal-list">
                {activeDay.goals.map((goal) => (
                  <li key={goal}>{goal}</li>
                ))}
              </ul>
            ) : (
              <p className="empty-state">No objectives yet. Add them in Edit Scenario.</p>
            )}
          </div>

          <div className="signal-block">
            <h3>Threat Matrix</h3>
            {activeDay.threats.length ? (
              <ul className="signal-list is-warning">
                {activeDay.threats.map((threat) => (
                  <li key={threat}>{threat}</li>
                ))}
              </ul>
            ) : (
              <p className="empty-state">No threats listed yet.</p>
            )}
          </div>

          <div className="signal-block">
            <h3>Mission Nodes</h3>
            {routeNodeIds.length ? (
              <div className="node-list">
                {routeNodeIds.map((locationId, index) => {
                  const location = locations.find((item) => item.id === locationId)

                  if (!location) {
                    return null
                  }

                  return (
                    <button
                      key={`${location.id}-${index}`}
                      type="button"
                      className={`node-list__item ${
                        selectedLocation.id === location.id ? 'is-active' : ''
                      }`}
                      onClick={() => setSelectedLocationId(location.id)}
                    >
                      <span>{location.label}</span>
                      <strong>{location.name}</strong>
                      <small>{location.window}</small>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="empty-state">No mission nodes for this route yet.</p>
            )}
          </div>
        </Card>

        <Card
          className="panel--map"
          eyebrow="Geospatial Surface"
          title={activeRoute.name}
          headerExtra={<Pill tone={activeDay.tone}>{activeRoute.convoy}</Pill>}
        >
          <CommandMap
            locations={locations}
            selectedLocationId={selectedLocation.id}
            selectedRoute={activeRoute}
            playbackProgress={playback.progress}
            onLocationSelect={setSelectedLocationId}
          />

          <div className="map-footer">
            <div className="map-footer__controls">
              <button
                type="button"
                className="control-button"
                onClick={() =>
                  setPlayback((current) => ({
                    ...current,
                    isPlaying: !current.isPlaying,
                  }))
                }
              >
                {playback.isPlaying ? <Pause size={16} /> : <Play size={16} />}
                {playback.isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                className="control-button is-secondary"
                onClick={() =>
                  setPlayback({
                    isPlaying: false,
                    progress: 0,
                  })
                }
              >
                <RefreshCcw size={16} />
                Reset
              </button>
              <input
                className="progress-slider"
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={playback.progress}
                onChange={(event) =>
                  setPlayback((current) => ({
                    ...current,
                    progress: Number(event.target.value),
                    isPlaying: false,
                  }))
                }
              />
              <span className="progress-label">{Math.round(playback.progress * 100)}%</span>
            </div>

            <div className="map-footer__intel">
              <div className="selected-node">
                <span className="eyebrow">Selected Node</span>
                <strong>{selectedLocation.name}</strong>
                <p>{selectedLocation.detail}</p>
              </div>
              <div className="route-notes">
                {activeRoute.notes.length ? (
                  activeRoute.notes.map((note) => (
                    <div key={note} className="route-notes__item">
                      <ChevronRight size={15} />
                      <span>{note}</span>
                    </div>
                  ))
                ) : (
                  <p className="empty-state">No route notes yet.</p>
                )}
              </div>
            </div>
          </div>
        </Card>

        <Card
          className="panel--timeline"
          eyebrow="Ops Feed"
          title={`${activeDay.label} Timeline`}
          headerExtra={<Pill tone="cyan">{activeRoute.distance}</Pill>}
        >
          {dayTimeline.length ? (
            <div className="timeline-list">
              {dayTimeline.map((event) => (
                <div key={event.id} className="timeline-item">
                  <div className={`timeline-item__dot is-${TIMELINE_CLASS[event.tone]}`} />
                  <div className="timeline-item__body">
                    <div className="timeline-item__header">
                      <strong>{event.title}</strong>
                      <span>{event.time}</span>
                    </div>
                    <p>{event.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="timeline-list">
              <p className="empty-state">No timeline entries yet. Add them in Edit Scenario.</p>
            </div>
          )}

          <div className="signal-block">
            <h3>Route Notes</h3>
            <AnimatePresence mode="wait">
              <motion.div
                key={activeRoute.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="intel-stack"
              >
                {activeRoute.notes.length ? (
                  activeRoute.notes.map((note) => (
                    <div key={note} className="intel-stack__item">
                      <AlertTriangle size={15} />
                      <span>{note}</span>
                    </div>
                  ))
                ) : (
                  <p className="empty-state">No route notes yet.</p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </Card>

        <Card className="panel--families" eyebrow="Family Matrix" title="Convoy Readiness">
          <div className="family-list">
            {families.map((family) => (
              <div key={family.id} className="family-card">
                <div className="family-card__top">
                  <div>
                    <p className="family-card__code">{family.codename}</p>
                    <h3>{family.name}</h3>
                  </div>
                  <Pill tone={STATUS_CLASS[family.status]}>{family.status}</Pill>
                </div>
                <div className="family-card__meta">
                  <span>{family.inbound}</span>
                  <span>{family.vehicle}</span>
                  <span>{family.members}</span>
                </div>
                <div className="readiness-bar">
                  <div
                    className="readiness-bar__fill"
                    style={{ width: `${family.readiness}%` }}
                  />
                </div>
                <div className="family-card__footer">
                  <span>{family.origin}</span>
                  <strong>{family.readiness}% ready</strong>
                </div>
                <p className="family-card__note">
                  {family.lead} / {family.channel} / {family.note}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="panel--logistics" eyebrow="Meals + Tasks" title="Daily Logistics">
          <div className="logistics-grid">
            <div>
              <h3 className="section-title">Meal Windows</h3>
              {dayMeals.length ? (
                <div className="meal-list">
                  {dayMeals.map((meal) => (
                    <div key={meal.id} className="meal-item">
                      <span>{meal.time}</span>
                      <div>
                        <strong>{meal.title}</strong>
                        <p>{meal.owner}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty-state">No meal windows yet.</p>
              )}
            </div>
            <div>
              <h3 className="section-title">Task Board</h3>
              {dayTasks.length ? (
                <div className="task-list">
                  {dayTasks.map((task) => (
                    <div key={task.id} className="task-item">
                      <Pill tone={STATUS_CLASS[task.status]}>{task.status}</Pill>
                      <div>
                        <strong>{task.title}</strong>
                        <p>{task.owner}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty-state">No task board items yet.</p>
              )}
            </div>
          </div>
        </Card>

        <Card
          className="panel--budget"
          eyebrow="Budget + Stay"
          title="Resource Allocation"
          headerExtra={<Pill tone="green">{budget.spent}</Pill>}
        >
          <div className="budget-summary">
            <div>
              <span>Total Budget</span>
              <strong>{budget.total}</strong>
            </div>
            <div>
              <span>Spent</span>
              <strong>{budget.spent}</strong>
            </div>
            <div>
              <span>Burn</span>
              <strong>{budget.burnRate}%</strong>
            </div>
          </div>
          <div className="budget-list">
            {budget.lines.map((line) => (
              <BudgetBar key={line.id} line={line} />
            ))}
          </div>

          <div className="lodging-card">
            <div className="lodging-card__header">
              <div>
                <p className="eyebrow">Basecamp</p>
                <h3>{lodging.name}</h3>
              </div>
              <Pill tone="cyan">
                {lodgingStayCount ? `${lodgingStayCount} stays` : lodging.checkIn}
              </Pill>
            </div>
            <div className="lodging-card__meta">
              <span>Check-in {lodging.checkIn}</span>
              <span>Check-out {lodging.checkOut}</span>
              <span>Stay phases {lodgingStayCount || 1}</span>
              <span>Rooms {lodging.rooms.length}</span>
            </div>
            {lodging.stays?.length ? (
              <div className="lodging-stays">
                {lodging.stays.map((stay) => (
                  <div key={stay.id} className="lodging-stay">
                    <div className="lodging-stay__header">
                      <strong>{stay.name}</strong>
                      <span>{stay.window}</span>
                    </div>
                    <div className="lodging-stay__meta">
                      <span>{stay.area}</span>
                      <span>
                        {stay.checkIn} / {stay.checkOut}
                      </span>
                    </div>
                    <p>{stay.highlight}</p>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="lodging-card__rooms">
              {lodging.rooms.map((room) => (
                <span key={room}>{room}</span>
              ))}
            </div>
            <div className="lodging-card__notes">
              {lodging.notes.map((note) => (
                <div key={note} className="lodging-card__note">
                  <CarFront size={14} />
                  <span>{note}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </main>
      <ScenarioEditor
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        scenario={scenario}
        activeDayId={activeDay.id}
        onDaySelect={setActiveDayId}
        onSaveScenario={handleSaveScenario}
        onResetScenario={handleResetScenario}
      />
    </div>
  )
}
