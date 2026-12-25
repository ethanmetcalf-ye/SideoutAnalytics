import { Link, useNavigate } from '@tanstack/react-router'
import { CONFERENCE_NAMES, CONFERENCES, type ScheduleFilters } from '../../lib/filters'

export function FilterBar({ filters }: { filters: ScheduleFilters }) {
  const navigate = useNavigate({ from: '/schedule' })
  const tabs = [undefined, ...CONFERENCES]
  const ranked = filters.ranked === true

  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-line-strong">
      <nav aria-label="Conference" className="-mb-px flex max-w-full overflow-x-auto">
        {tabs.map((conf) => {
          const active = filters.conf === conf
          return (
            <Link
              key={conf ?? 'all'}
              from="/schedule"
              search={(prev) => ({ ...prev, conf })}
              aria-current={active ? 'true' : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 px-3 text-sm font-medium ${
                active ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {conf ? CONFERENCE_NAMES[conf] : 'All'}
            </Link>
          )
        })}
      </nav>
      <button
        type="button"
        role="switch"
        aria-checked={ranked}
        onClick={() => void navigate({ search: (prev) => ({ ...prev, ranked: ranked ? undefined : true }) })}
        className="mb-2 inline-flex min-h-9 items-center gap-2 text-xs uppercase text-ink"
      >
        <span
          aria-hidden="true"
          className={`relative h-5 w-9 shrink-0 rounded-full ${ranked ? 'bg-ink' : 'bg-line-strong'}`}
        >
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full bg-surface shadow-sm transition-all ${ranked ? 'left-[18px]' : 'left-0.5'}`}
          />
        </span>
        Ranked vs ranked
      </button>
    </div>
  )
}
