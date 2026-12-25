import { useWatched } from '../shared/useWatched.ts'
import { watchDebts, watchPeople } from './store.ts'

export const usePeople = (userId: string) => useWatched(watchPeople, userId)
export const useDebts = (userId: string) => useWatched(watchDebts, userId)
