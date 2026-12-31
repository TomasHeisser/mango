import { IconArrowLeft } from '@tabler/icons-react'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router'
import { type Category, groups } from '../categories/category.ts'
import { updateCategory } from '../categories/store.ts'
import { useCategories } from '../categories/useCategories.ts'
import { BALANCE_PROBLEM, isBalance, startingPoint } from '../control/closing.ts'
import { saveClosing } from '../control/store.ts'
import chips from '../shared/chips.module.css'
import { addMonths, monthOf, today } from '../shared/dates.ts'
import { focusFirstProblem, MoneyField } from '../shared/fields.tsx'
import { parseMoney } from '../shared/money.ts'
import { warnRejected } from '../shared/notices.ts'
import styles from './FirstUse.module.css'

type Step = 'welcome' | 'balance' | 'categories' | 'recurring'
type FirstUseProps = { userId: string; onFinish: () => void }

/** Lo que ve quien entra por primera vez: qué se guarda, con cuánto empieza y en qué gasta. */
export function FirstUse({ userId, onFinish }: FirstUseProps) {
  const [step, setStep] = useState<Step>('welcome')
  // Al volver a ese paso se corrige, sin escribirlo otra vez.
  const [cash, setCash] = useState('')
  const [bank, setBank] = useState('')
  const navigate = useNavigate()

  function finish(to: string) {
    navigate(to, { replace: true })
    onFinish()
  }

  function start(cash: number, bank: number) {
    saveClosing(userId, addMonths(monthOf(today()), -1), startingPoint(cash, bank)).catch(
      warnRejected,
    )
    setStep('categories')
  }

  switch (step) {
    case 'welcome':
      return (
        <Welcome onStart={() => setStep('balance')} onImport={() => finish('/ajustes/datos')} />
      )
    case 'balance':
      return (
        <Balance
          cash={cash}
          onCash={setCash}
          bank={bank}
          onBank={setBank}
          onSave={start}
          onBack={() => setStep('welcome')}
        />
      )
    case 'categories':
      return (
        <Categories
          userId={userId}
          onNext={() => setStep('recurring')}
          onBack={() => setStep('balance')}
        />
      )
    case 'recurring':
      return (
        <Recurring
          onAdd={() => finish('/ajustes/fijos')}
          onSkip={() => finish('/')}
          onBack={() => setStep('categories')}
        />
      )
  }
}

type ScreenProps = { title: string; step?: number; onBack?: () => void; children: ReactNode }

function Screen({ title, step, onBack, children }: ScreenProps) {
  const heading = useRef<HTMLHeadingElement>(null)

  // Al pasar de paso, un lector de pantalla anuncia el nuevo y se ve desde arriba.
  useEffect(() => {
    document.title = `${title} · Mango`
    window.scrollTo(0, 0)
    if (step) heading.current?.focus({ preventScroll: true })
  }, [title, step])

  return (
    <main className={styles.main}>
      {step && (
        <div className={styles.step}>
          <button type="button" className={styles.back} aria-label="Volver" onClick={onBack}>
            <IconArrowLeft aria-hidden="true" />
          </button>
          <p className={styles.note}>Paso {step} de 3</p>
        </div>
      )}
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </main>
  )
}

function Welcome({ onStart, onImport }: { onStart: () => void; onImport: () => void }) {
  return (
    <Screen title="Te damos la bienvenida a Mango">
      <p>Anotás lo que gastás y lo que cobrás, y Mango te dice si te falta o te sobra plata.</p>
      <dl className={styles.facts}>
        <div>
          <dt>Qué se guarda</dt>
          <dd>Tu email y lo que vos cargues: movimientos, saldos, y los nombres que anotes.</dd>
        </div>
        <div>
          <dt>Dónde</dt>
          <dd>En servidores de Google en Santiago de Chile, y una copia en este dispositivo.</dd>
        </div>
        <div>
          <dt>Quién puede verlo</dt>
          <dd>
            En Mango, solo vos. Quien administra la app no ve tus datos desde ahí, pero técnicamente
            puede llegar a ellos desde la base.
          </dd>
        </div>
        <div>
          <dt>Si te querés ir</dt>
          <dd>Podés descargar todo y eliminar tu cuenta cuando quieras, desde Ajustes.</dd>
        </div>
      </dl>
      <div className={styles.buttons}>
        <button type="button" className={styles.next} onClick={onStart}>
          Empezar de cero
        </button>
        <button type="button" className={styles.other} onClick={onImport}>
          Tengo un archivo para importar
        </button>
      </div>
    </Screen>
  )
}

type BalanceProps = {
  cash: string
  onCash: (cash: string) => void
  bank: string
  onBank: (bank: string) => void
  onSave: (cash: number, bank: number) => void
  onBack: () => void
}

function Balance({ cash, onCash, bank, onBank, onSave, onBack }: BalanceProps) {
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const [cashCents, bankCents] = [parseMoney(cash), parseMoney(bank)]
  const problemOf = (cents: number | null) =>
    wasSubmitted && !isBalance(cents) ? BALANCE_PROBLEM : undefined

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (isBalance(cashCents) && isBalance(bankCents)) onSave(cashCents, bankCents)
    else focusFirstProblem(form)
  }

  return (
    <Screen title="¿Cuánta plata tenés hoy?" step={1} onBack={onBack}>
      <p>Es tu punto de partida. Desde ahora anotá lo que gastes y lo que cobres.</p>
      <form className={styles.form} onSubmit={submit} noValidate>
        <MoneyField
          label="Efectivo"
          value={cash}
          onChange={onCash}
          problem={problemOf(cashCents)}
        />
        <MoneyField
          label="Banco y billeteras"
          value={bank}
          onChange={onBank}
          problem={problemOf(bankCents)}
        />
        <p className={styles.note}>
          Lo que te deben o debés no va acá: después agregá a cada uno en Personas, con su saldo.
        </p>
        <div className={styles.buttons}>
          <button type="submit" className={styles.next}>
            Seguir
          </button>
        </div>
      </form>
    </Screen>
  )
}

type CategoriesProps = { userId: string; onNext: () => void; onBack: () => void }

function Categories({ userId, onNext, onBack }: CategoriesProps) {
  const categories = useCategories(userId)

  function toggle({ id, archived }: Category) {
    updateCategory(userId, id, { archived: !archived }).catch(warnRejected)
  }

  return (
    <Screen title="¿En qué gastás?" step={2} onBack={onBack}>
      <p>Apagá las que no uses, para elegir más rápido. Después las cambiás desde Ajustes.</p>
      <div className={styles.buttons}>
        <button type="button" className={styles.next} onClick={onNext}>
          Seguir
        </button>
      </div>
      {categories === 'error' && (
        <p>No pudimos leer las categorías. Seguí, y revisalas más tarde en Ajustes.</p>
      )}
      {Array.isArray(categories) &&
        groups.map(([group, title]) => (
          <section key={group} aria-label={title}>
            <h2>{title}</h2>
            <div className={chips.chips}>
              {categories
                .filter((category) => category.group === group)
                .sort((a, b) => a.order - b.order)
                .map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    className={chips.chip}
                    aria-pressed={!category.archived}
                    onClick={() => toggle(category)}
                  >
                    {category.name}
                  </button>
                ))}
            </div>
          </section>
        ))}
    </Screen>
  )
}

type RecurringProps = { onAdd: () => void; onSkip: () => void; onBack: () => void }

function Recurring({ onAdd, onSkip, onBack }: RecurringProps) {
  return (
    <Screen title="¿Qué pagás todos los meses?" step={3} onBack={onBack}>
      <p>
        Anotá una vez el alquiler, internet o tu sueldo. Cada mes aparecen como pendientes, y sabés
        cuánto falta pagar y cobrar.
      </p>
      <div className={styles.buttons}>
        <button type="button" className={styles.next} onClick={onAdd}>
          Agregar fijos
        </button>
        <button type="button" className={styles.other} onClick={onSkip}>
          Ahora no
        </button>
      </div>
    </Screen>
  )
}
