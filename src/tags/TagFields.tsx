import { useState } from 'react'
import { AddByName } from '../shared/AddByName.tsx'
import chips from '../shared/chips.module.css'
import { Disclosure } from '../shared/Disclosure.tsx'
import styles from './TagFields.module.css'
import { findTagProblem, MAX_TAG_NAME, MAX_TAGS, type SavedTag, tagNames } from './tags.ts'

type TagFieldsProps = {
  tags: SavedTag[]
  /** Los ids de las elegidas. */
  value: string[]
  onChange: (value: string[]) => void
  /** Agrega una y responde su id. */
  onAddTag: (name: string) => string
}

/** Las etiquetas de un movimiento, plegadas porque casi nunca hacen falta. */
export function TagFields({ tags, value, onChange, onAddTag }: TagFieldsProps) {
  const [startsOpen] = useState(value.length > 0)
  const names = tagNames(tags, value).join(', ')
  // Una archivada solo se ve si ya estaba puesta, para poder quitarla.
  const offered = tags.filter(({ id, archived }) => !archived || value.includes(id))
  const isFull = value.length >= MAX_TAGS

  return (
    <Disclosure startsOpen={startsOpen} summary={names ? `Etiquetas: ${names}` : 'Etiquetar'}>
      <div className={styles.tags}>
        {offered.length > 0 && (
          <div className={chips.chips}>
            {offered.map(({ id, name }) => {
              const isOn = value.includes(id)
              return (
                <button
                  key={id}
                  type="button"
                  className={chips.chip}
                  aria-pressed={isOn}
                  disabled={isFull && !isOn}
                  onClick={() =>
                    onChange(isOn ? value.filter((one) => one !== id) : [...value, id])
                  }
                >
                  {name}
                </button>
              )
            })}
          </div>
        )}
        {!isFull && (
          <AddByName
            label="Nueva etiqueta"
            maxLength={MAX_TAG_NAME}
            findProblem={(name) => findTagProblem(tags, name)}
            onAdd={(name) => onChange([...value, onAddTag(name)])}
          />
        )}
      </div>
    </Disclosure>
  )
}
