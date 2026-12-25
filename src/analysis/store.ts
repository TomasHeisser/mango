import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../firebase.ts'
import { trackSync } from '../shared/sync.ts'
import { defaultSettings, type SalarySettings } from './salary.ts'

const salaryOf = (userId: string) => doc(db, 'users', userId, 'settings', 'salary')

/** Sigue en vivo qué se toma como sueldo, para ver lo mismo en todos los dispositivos. */
export function watchSalary(
  userId: string,
  onChange: (settings: SalarySettings) => void,
  onError: () => void,
) {
  return onSnapshot(
    salaryOf(userId),
    (saved) => onChange({ ...defaultSettings, ...(saved.data() as SalarySettings | undefined) }),
    onError,
  )
}

export function saveSalary(userId: string, settings: SalarySettings): Promise<void> {
  trackSync()
  return setDoc(salaryOf(userId), settings)
}
