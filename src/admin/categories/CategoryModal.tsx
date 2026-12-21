import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api, ApiError } from '../../api/client'
import type { Category } from '../../api/types'
import { Field, Modal } from '../../components/ui'
import { descendantIds, pathOf } from '../../lib/categoryTree'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(120),
  description: z.string().max(1000),
  sort_order: z.string().regex(/^\d+$/, 'Whole number, 0 or more'),
})
type Form = z.infer<typeof schema>

interface Props {
  /** The category being edited, or null to add a new one. */
  cat: Category | null
  /** When adding: the category to put the new one under (from an "Add subcategory" button). */
  parentId?: number | null
  categories: Category[]
  onClose: () => void
  onSaved: () => void
}

/** Add or edit a category. Staff first say whether it is a main category or a subcategory, then walk down the tree to where it goes. */
export default function CategoryModal({ cat, parentId = null, categories, onClose, onSaved }: Props) {
  const startParent = cat ? cat.parent_id : parentId
  const [kind, setKind] = useState<'main' | 'sub'>(startParent == null ? 'main' : 'sub')
  const [chain, setChain] = useState<number[]>(() => (startParent == null ? [] : pathOf(categories, startParent).map((c) => c.id)))
  const [placeError, setPlaceError] = useState('')
  const { register, handleSubmit, setError, watch, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { name: cat?.name ?? '', description: cat?.description ?? '', sort_order: String(cat?.sort_order ?? 0) },
  })
  const name = watch('name')

  // A category cannot go inside itself or anything below it.
  const blocked = new Set(cat ? descendantIds(categories, cat.id) : [])
  const allowed = categories.filter((c) => !blocked.has(c.id))
  const byId = new Map(categories.map((c) => [c.id, c]))

  // One select per level: the main categories, then the children of whatever was chosen, for as long as there are any.
  const levels: { parent: number | null; kids: Category[]; value: string }[] = []
  for (let parent: number | null = null, k = 0; ; k++) {
    const kids = allowed.filter((c) => c.parent_id === parent)
    if (!kids.length) break
    levels.push({ parent, kids, value: chain[k] == null ? '' : String(chain[k]) })
    if (chain[k] == null) break
    parent = chain[k]
  }
  const choose = (level: number, value: string) => setChain([...chain.slice(0, level), ...(value ? [Number(value)] : [])])
  const shownChain = kind === 'sub' ? chain : []
  const saved = [...shownChain.map((id) => byId.get(id)?.name ?? ''), name.trim() || '…'].join(' › ')

  const submit = handleSubmit(async (v) => {
    if (kind === 'sub' && chain.length === 0) { setPlaceError('Choose the main category it goes under'); return }
    setPlaceError('')
    const body = { name: v.name, description: v.description, sort_order: Number(v.sort_order), parent_id: kind === 'sub' ? chain[chain.length - 1] : null }
    try { cat ? await api.put(`/admin/categories/${cat.id}`, body) : await api.post('/admin/categories', body); onSaved() }
    catch (e) { setError('name', { message: e instanceof ApiError ? e.message : 'Could not save' }) }
  })

  return (
    <Modal title={cat ? 'Edit category' : kind === 'sub' ? 'New subcategory' : 'New category'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <fieldset>
          <legend className="label mb-2">Is this a main category or a subcategory?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {([['main', 'Main category', 'Shown on its own, like Boards or Doors.'], ['sub', 'Subcategory', 'Goes inside another category, like Matte inside HDF.']] as const).map(([v, title, hint]) => (
              <label key={v} className={`cursor-pointer rounded-2xl p-3 ring-1 ring-inset ${kind === v ? 'bg-ice ring-2 ring-navy' : 'ring-line'}`}>
                <input type="radio" name="category-kind" className="sr-only" checked={kind === v} onChange={() => setKind(v)} />
                <span className="block font-bold">{title}</span><span className="block text-xs text-mute">{hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {kind === 'sub' && (
          <fieldset className="space-y-3 rounded-2xl bg-ice p-3">
            <legend className="label px-1">Where does it go?</legend>
            {levels.map((l, k) => {
              const parent = l.parent == null ? null : byId.get(l.parent)
              return (
                <Field key={l.parent ?? 'root'} label={parent ? `Directly under ${parent.name}, or inside one of its subcategories?` : 'Under which main category?'} htmlFor={`cp-${k}`}>
                  <select id={`cp-${k}`} className="input bg-white" value={l.value} onChange={(e) => choose(k, e.target.value)}>
                    <option value="">{parent ? `Directly under ${parent.name}` : 'Choose…'}</option>
                    {l.kids.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
              )
            })}
            {placeError && <p className="err" role="alert">{placeError}</p>}
          </fieldset>
        )}
        <Field label="Name" htmlFor="cn" error={errors.name?.message}><input id="cn" className="input" autoFocus {...register('name')} /></Field>
        <p className="text-sm text-mute">Will be saved as: <strong className="text-ink">{saved}</strong></p>
        <Field label="Description (optional)" htmlFor="cd" error={errors.description?.message}><textarea id="cd" rows={3} className="input py-3" {...register('description')} /></Field>
        <Field label="Display order" htmlFor="co" hint="Lower numbers show first." error={errors.sort_order?.message}><input id="co" inputMode="numeric" className="input" {...register('sort_order')} /></Field>
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-gold" disabled={isSubmitting}>Save</button></div>
      </form>
    </Modal>
  )
}
