import { createFileRoute, redirect } from '@tanstack/react-router'

// The schedule is the only page so far, so it is the home page.
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: '/schedule' })
  },
})
