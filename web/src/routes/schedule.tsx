import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { gamesQuery, latestDayQuery } from '../api/games'
import { useState, type ReactNode } from 'react'
import { EmptyDay } from '../components/schedule/EmptyDay'
import { LoadError } from '../components/schedule/LoadError'
import { ScheduleSkeleton } from '../components/schedule/ScheduleSkeleton'
import { DayStrip } from '../components/schedule/DayStrip'
import { WeekNav } from '../components/schedule/WeekNav'
import { addDays, easternDate, formatDay, isDay, openingDay, weekStartOf } from '../lib/dates'
import { MatchRow } from '../components/schedule/MatchRow'
import { FilterBar } from '../components/schedule/FilterBar'
import { filtersActive, isConference, passesFilters, type ScheduleFilters } from '../lib/filters'
import { RankedShowdowns } from '../components/schedule/RankedShowdowns'
import { WeekByConference } from '../components/schedule/WeekByConference'

type ScheduleSearch = ScheduleFilters & {
  week?: string
  day?: string
}

export const Route = createFileRoute('/schedule')({
  validateSearch: (search: Record<string, unknown>): ScheduleSearch => ({
    // a link with only a day still opens that day's week
    week: isDay(search.week) ? weekStartOf(search.week) : isDay(search.day) ? weekStartOf(search.day) : undefined,
    day: isDay(search.day) ? search.day : undefined,
    conf: isConference(search.conf) ? search.conf : undefined,
    ranked: search.ranked === true ? true : undefined,
  }),
  component: SchedulePage,
})

function SchedulePage() {
  const search = Route.useSearch()
  const [today] = useState(() => easternDate(new Date()))
  const thisWeek = weekStartOf(today)

  // With no week in the URL, open on today, or on the last match day if none are left this week.
  // If this request fails, open on today.
  const latest = useQuery({ ...latestDayQuery(addDays(thisWeek, 7)), enabled: !search.week })
  const choosingWeek = !search.week && latest.isPending
  const opening = search.week ? today : openingDay(today, latest.data?.day)

  const week = search.week ?? weekStartOf(opening)
  const day =
    search.day && weekStartOf(search.day) === week ? search.day : weekStartOf(opening) === week ? opening : week

  const games = useQuery({ ...gamesQuery(week, addDays(week, 7)), enabled: !choosingWeek })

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
      {/* hidden, not removed, so the page doesn't jump when the week is known */}
      <div className={choosingWeek ? 'invisible' : undefined}>
        <WeekNav
          week={week}
          thisWeek={thisWeek}
          hasTournament={games.data?.some((game) => game.bracket_round !== null) ?? false}
        />
      </div>
      {content}
    </main>
  )
}
