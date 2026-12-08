type LoadErrorProps = {
  onRetry: () => void
}

export function LoadError({ onRetry }: LoadErrorProps) {
  return (
    <div role="alert" className="rounded-[3px] border border-line-strong bg-surface p-12 text-center">
      <p className="font-display text-3xl font-bold uppercase">Couldn't load matches</p>
      <p className="mt-2 text-sm text-muted">Something went wrong on our end. Try again in a moment.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex min-h-11 items-center rounded-[2px] bg-inverse px-4 text-sm font-semibold text-[#ffffff] hover:bg-inverse-hover"
      >
        Try again
      </button>
    </div>
  )
}
