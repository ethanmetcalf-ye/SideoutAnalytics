import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { gamesQuery } from '../api/games'
import { useState, type ReactNode } from 'react'
import { EmptyDay } from '../components/schedule/EmptyDay'
import { LoadError } from '../components/schedule/LoadError'
import { ScheduleSkeleton } from '../components/schedule/ScheduleSkeleton'
import { DayStrip } from '../components/schedule/DayStrip'
import { WeekNav } from '../components/schedule/WeekNav'
import { addDays, easternDate, formatDay, weekStartOf } from '../lib/dates'
import { MatchRow } from '../components/schedule/MatchRow'
import { FilterBar } from '../components/schedule/FilterBar'
import { filtersActive, isConference, passesFilters, type ScheduleFilters } from '../lib/filters'
import { RankedShowdowns } from '../components/schedule/RankedShowdowns'
import { WeekByConference } from '../components/schedule/WeekByConference'

type ScheduleSearch = ScheduleFilters & {
  week?: string
  day?: string
}


// A real calendar day, not just the right shape: 2026-13-01 and 2026-02-31 fail the round trip.
const isDay = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
}

export const Route = createFileRoute('/schedule')({
   validateSearch: (search: Record<string, unknown>): ScheduleSearch => ({
    week: isDay(search.week) ? weekStartOf(search.week) : undefined,
    day: isDay(search.day) ? search.day : undefined,
    conf: isConference(search.conf) ? search.conf : undefined,
    ranked: search.ranked === true ? true : undefined,
  }),
  component: SchedulePage,
})

function SchedulePage() {
  const search = Route.useSearch()
  const [today] = useState(() => easternDate(new Date()))
  const week = search.week ?? weekStartOf(today)
  const thisWeek = weekStartOf(today)
  const day =
    search.day && weekStartOf(search.day) === week ? search.day : thisWeek === week ? today : week

  const games = useQuery(gamesQuery(week, addDays(week, 7)))

    let content: ReactNode
  if (games.isPending) {
    content = <ScheduleSkeleton />
  } else if (games.isError) {
    content = <LoadError onRetry={() => void games.refetch()} />
  } else {
    const weekGames = games.data.filter((game) => passesFilters(game, search))
    const dayGames = weekGames
      .filter((game) => easternDate(game.start_time) === day)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))

    content = (
      <>
        <DayStrip week={week} day={day} games={weekGames} />
        <FilterBar filters={search} />
                <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="min-w-0">
            <h2 className="mb-3 font-display text-2xl font-bold uppercase">
              {formatDay(day, { month: 'long', day: 'numeric' })}
            </h2>
            {dayGames.length > 0 ? (
              <div className="rounded-[3px] border border-line bg-surface">
                {dayGames.map((game) => (
                  <MatchRow key={game.id} game={game} />
                ))}
              </div>
            ) : (
              <EmptyDay filtered={filtersActive(search)} />
            )}
          </section>
          <aside className="min-w-0 space-y-10">
            <RankedShowdowns games={games.data} />
            <WeekByConference games={games.data} active={search.conf} />
          </aside>
        </div>
      </>
    )
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <WeekNav
        week={week}
        thisWeek={thisWeek}
        hasTournament={games.data?.some((game) => game.bracket_round !== null) ?? false}
      />
      {content}
    </main>
  )
}
