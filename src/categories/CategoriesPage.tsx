import { IconChevronRight } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { Page } from '../navigation/Page.tsx'
import { Loading } from '../shared/Loading.tsx'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { listed } from '../shared/text.ts'
import styles from './CategoriesPage.module.css'
import { type CategoryAction, CategoryForm } from './CategoryForm.tsx'
import { type Category, findNameProblem, type Group, groups, kindOf } from './category.ts'
import {
  addCategory,
  deleteCategory,
  findUsedCategories,
  restoreCategory,
  updateCategory,
  usesOfCategory,
} from './store.ts'
import { useCategories } from './useCategories.ts'

export function CategoriesPage({ userId }: { userId: string }) {
  const categories = useCategories(userId)

  return (
    <Page title="Categorías" back="/ajustes">
      {categories === 'error' ? (
        <p>No pudimos leer tus categorías. Cerrá Mango y volvé a abrirlo.</p>
      ) : categories ? (
        <Manager userId={userId} categories={categories} />
      ) : (
        <Loading />
      )}
    </Page>
  )
}

type ManagerProps = { userId: string; categories: Category[] }

function Manager({ userId, categories }: ManagerProps) {
  /** El id de la que se está cambiando, o `new` si se agrega una. */
  const [editing, setEditing] = useState<string>()
  const [lastEdited, setLastEdited] = useState<string>()
  // Hasta saber cuáles se usan, a todas se les ofrece archivar, que no pierde nada.
  const [used, setUsed] = useState<Set<string>>()
  const close = () => setEditing(undefined)

  function edit(id: string) {
    setEditing(id)
    setLastEdited(id)
  }

  useEffect(() => {
    findUsedCategories(userId).then(setUsed, () => {})
  }, [userId])

  function add({ name, group }: Pick<Category, 'name' | 'group'>) {
    const order = Math.max(-1, ...categories.map((category) => category.order)) + 1
    addCategory(userId, { name, group, kind: kindOf(group), order, archived: false }).catch(
      warnRejected,
    )
    showNotice({ text: `${name} agregada` })
    close()
  }

  function change(category: Category, next: Pick<Category, 'name' | 'group'>) {
    updateCategory(userId, category.id, next).catch(warnRejected)
    const isRenamed = next.name !== category.name
    showNotice({
      text: isRenamed ? 'Nombre cambiado, también en lo que ya cargaste' : 'Cambios guardados',
    })
    close()
  }

  function setArchived(category: Category, archived: boolean) {
    // Mientras estuvo archivada, otra pudo quedarse con su nombre.
    const problem = archived ? undefined : findNameProblem(categories, category)
    if (problem) return showNotice({ text: `${problem}. Cambiale el nombre a una de las dos.` })
    updateCategory(userId, category.id, { archived }).catch(warnRejected)
    close()
    if (archived) {
      showNotice({
        text: `${category.name} archivada. Su historial sigue igual.`,
        action: { label: 'Deshacer', run: () => setArchived(category, false) },
      })
    }
  }

  async function remove(category: Category) {
    try {
      const uses = await usesOfCategory(userId, category.id)
      if (uses.length > 0) {
        setUsed(new Set(used).add(category.id))
        showNotice({ text: `${category.name} se usa en ${listed(uses)}: solo se puede archivar.` })
        return
      }
    } catch {
      showNotice({ text: 'Para borrarla hace falta conexión. Probá de nuevo más tarde.' })
      return
    }
    deleteCategory(userId, category.id).catch(warnRejected)
    close()
    showNotice({
      text: `${category.name} borrada`,
      action: {
        label: 'Deshacer',
        run: () => restoreCategory(userId, category).catch(warnRejected),
      },
    })
  }

  /** Si no se usa en ningún lado se puede borrar; si no, se archiva para no perder el historial. */
  function actionFor(category: Category): CategoryAction {
    if (category.archived) {
      return { label: 'Reactivar', run: () => setArchived(category, false) }
    }
    return used && !used.has(category.id)
      ? { label: 'Borrar', run: () => remove(category), isDanger: true }
      : { label: 'Archivar', run: () => setArchived(category, true) }
  }

  const ofGroup = (group: Group) =>
    categories
      .filter((category) => category.group === group)
      .sort((a, b) => Number(a.archived) - Number(b.archived) || a.order - b.order)

  return (
    <div className={styles.page}>
      {editing === 'new' ? (
        <CategoryForm categories={categories} onSave={add} onCancel={close} />
      ) : (
        <button type="button" className={styles.add} onClick={() => edit('new')}>
          Agregar categoría
        </button>
      )}
      {groups.map(([group, title]) => (
        <section key={group}>
          <h2>{title}</h2>
          <ul>
            {ofGroup(group).map((category) => {
              const { id, name, archived } = category
              if (editing === id) {
                return (
                  <li key={id}>
                    <CategoryForm
                      categories={categories}
                      initial={category}
                      action={actionFor(category)}
                      onSave={(next) => change(category, next)}
                      onCancel={close}
                    />
                  </li>
                )
              }
              return (
                <li key={id}>
                  <button
                    type="button"
                    className={styles.row}
                    // biome-ignore lint/a11y/noAutofocus: al cerrar el formulario, vuelve a donde se estaba.
                    autoFocus={id === lastEdited}
                    onClick={() => edit(id)}
                  >
                    <span className={archived ? styles.archived : styles.name}>
                      {name}
                      {archived && ' (archivada)'}
                    </span>
                    <IconChevronRight aria-hidden="true" size={20} />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
