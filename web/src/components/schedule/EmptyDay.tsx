import { Link } from '@tanstack/react-router'

export function EmptyDay({ filtered }: { filtered: boolean }) {
  return (
    <div className="rounded-[3px] border border-dashed border-line-strong bg-surface p-12 text-center">
      <p className="font-display text-3xl font-bold uppercase">No matches</p>
      <p className="mt-2 text-sm text-muted">
        {filtered ? 'Nothing on this day matches your filters.' : 'No matches are scheduled on this day.'}
      </p>
      {filtered && (
        <Link
          from="/schedule"
          search={(prev) => ({ ...prev, conf: undefined, ranked: undefined })}
          className="mt-5 inline-flex min-h-11 items-center rounded-[2px] bg-inverse px-4 text-sm font-semibold text-[#ffffff] hover:bg-inverse-hover"
        >
          Clear filters
        </Link>
      )}
    </div>
  )
}
