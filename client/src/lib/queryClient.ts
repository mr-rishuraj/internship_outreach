import { QueryClient } from '@tanstack/react-query'

/**
 * One shared cache for the whole app.
 * staleTime: data is considered fresh for 30 s, so moving between pages does not refetch every time.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})
