import { useWatched } from '../shared/useWatched.ts'
import { watchClosings } from './store.ts'

export const useClosings = (userId: string) => useWatched(watchClosings, userId)
