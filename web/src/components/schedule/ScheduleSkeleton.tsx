// Grey placeholders in the shape of the day strip and match rows, shown on first load.
export function ScheduleSkeleton() {
  const block = 'rounded-[2px] bg-sunk motion-safe:animate-pulse'

  return (
    <div aria-busy="true" aria-label="Loading matches">
      <div className="mb-3 grid grid-cols-7 overflow-hidden rounded-[3px] border border-line-strong bg-surface">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="flex min-h-24 flex-col items-center gap-2 border-r border-line py-3 last:border-r-0">
            <span className={`${block} h-3 w-8`} />
            <span className={`${block} h-7 w-7`} />
          </div>
        ))}
      </div>
      <div className={`${block} mt-8 mb-3 h-7 w-40`} />
      <div className="rounded-[3px] border border-line bg-surface">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="grid grid-cols-[72px_minmax(0,1fr)] gap-3 border-b border-line px-3 py-4 last:border-b-0 sm:px-5"
          >
            <span className={`${block} h-3 w-14`} />
            <div className="space-y-2.5">
              <span className={`${block} block h-4 w-3/5`} />
              <span className={`${block} block h-4 w-1/2`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
