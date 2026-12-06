import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'


const queryClient = new QueryClient()

export default function App() {
    return (
        <QueryClientProvider client = {queryClient}>
            <div>
                <p className="bg-surface text-ink font-display text-3xl p-4">Sideout</p>
                <p className="label text-muted">Tonight's calls</p>
            </div>
        </QueryClientProvider>
        )
    }
