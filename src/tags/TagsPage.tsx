import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { Loading } from '../shared/Loading.tsx'
import styles from '../shared/ledger.module.css'
import { showNotice } from '../shared/notices.ts'
import { TagForm } from './TagForm.tsx'
import type { SavedTag } from './tags.ts'
import { addTag, useTags } from './useTags.ts'

export function TagsPage({ userId }: { userId: string }) {
  const tags = useTags(userId)
  const [isAdding, setIsAdding] = useState(false)

  function add(name: string) {
    addTag(userId, name)
    showNotice({ text: `${name}: etiqueta agregada` })
    setIsAdding(false)
  }

  return (
    <Page title="Etiquetas" back="/ajustes">
      {tags === 'error' ? (
        <p>No pudimos leer tus etiquetas. Cerrá Mango y volvé a abrirlo.</p>
      ) : tags ? (
        <div className={styles.page}>
          <p>
            Agrupan gastos de distintas categorías, como los de un viaje. Se ponen al cargar un
            movimiento, o a varios juntos desde Buscar.
          </p>
          {isAdding ? (
            <TagForm tags={tags} onSave={add} onCancel={() => setIsAdding(false)} />
          ) : (
            <button type="button" className={styles.add} onClick={() => setIsAdding(true)}>
              Agregar etiqueta
            </button>
          )}
          <Tags title="En uso" tags={tags.filter(({ archived }) => !archived)} />
          <Tags title="Archivadas" tags={tags.filter(({ archived }) => archived)} />
        </div>
      ) : (
        <Loading />
      )}
    </Page>
  )
}

function Tags({ title, tags }: { title: string; tags: SavedTag[] }) {
  if (tags.length === 0) return null
  return (
    <section>
      <h2>{title}</h2>
      <ul>
        {tags.map(({ id, name }) => (
          <li key={id}>
            <Link
              to={`/ajustes/etiquetas/${id}`}
              state={fromHere}
              className={`${styles.row} pressable-row`}
            >
              <span className={styles.name}>{name}</span>
              <IconChevronRight aria-hidden="true" size={20} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
