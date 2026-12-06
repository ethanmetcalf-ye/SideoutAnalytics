import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: RouteComponent,
})

function RouteComponent() {
  return (<div>
            <p className="bg-surface text-ink font-display text-3xl p-4">Sideout</p>
            <p className="label text-muted">Tonight's calls</p>
        </div>
    )
}
