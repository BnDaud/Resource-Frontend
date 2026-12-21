import { useState } from 'react'
import { api, ApiError } from '../../api/client'
import type { Category } from '../../api/types'
import { ConfirmButton, EmptyState, ErrorNote, PageHeader, Spinner, useToast } from '../../components/ui'
import { buildTree, type Node } from '../../lib/categoryTree'
import { useFetch } from '../../lib/useFetch'
import AttributesModal from './AttributesModal'
import CategoryModal from './CategoryModal'

export default function CategoriesPage() {
  const toast = useToast()
  const { data, error, loading, reload } = useFetch(() => api.get<Category[]>('/admin/categories'), [])
  const [editing, setEditing] = useState<{ cat: Category | null; parentId?: number | null } | null>(null)
  const [options, setOptions] = useState<{ scope: string; title: string; note: string } | null>(null)
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set())

  const remove = async (c: Category) => {
    try { await api.del(`/admin/categories/${c.id}`); toast('Category deleted'); reload() }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Could not delete', 'err') }
  }
  const toggle = (id: number) => setCollapsed((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })

  // The tree as rows, parents first, leaving out whatever sits under a collapsed category.
  const rows: Node<Category>[] = []
  const walk = (nodes: Node<Category>[]) => nodes.forEach((n) => { rows.push(n); if (!collapsed.has(n.id)) walk(n.children) })
  if (data) walk(buildTree(data))

  return (
    <>
      <PageHeader title="Categories" sub="Add a main category, then put subcategories inside it, as deep as you need."
        actions={<button className="btn-gold" onClick={() => setEditing({ cat: null })}>+ Add category</button>} />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !data ? <Spinner /> : data && data.length === 0 ? <EmptyState title="No categories yet" /> : (
        <ul className="card divide-y divide-slate-100 !p-2">
          {rows.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 pr-3" style={{ paddingLeft: `${0.75 + c.depth * 1.5}rem` }}>
              <div className="flex min-w-0 items-center gap-2">
                {c.children.length > 0
                  ? <button type="button" aria-label={`${collapsed.has(c.id) ? 'Expand' : 'Collapse'} ${c.name}`} aria-expanded={!collapsed.has(c.id)} onClick={() => toggle(c.id)} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ice text-xs font-bold">{collapsed.has(c.id) ? '▸' : '▾'}</button>
                  : <span className="h-7 w-7 shrink-0" aria-hidden />}
                <div className="min-w-0">
                  <div className={c.depth === 0 ? 'font-bold' : 'font-semibold'}>{c.name} <span className="text-xs font-normal text-mute">{c.product_count} {c.product_count === 1 ? 'product' : 'products'}</span></div>
                  {c.description && <div className="truncate text-xs text-mute">{c.description}</div>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="btn-ghost btn-sm" aria-label={`Add subcategory to ${c.name}`} onClick={() => setEditing({ cat: null, parentId: c.id })}>Add subcategory</button>
                <button className="btn-ghost btn-sm" aria-label={`Filters for ${c.name}`} onClick={() => setOptions({ scope: `category:${c.id}`, title: `${c.name}: more filters`, note: `Extra filters customers see under "More filters". Subcategories of ${c.name} get them too, so set them once here.` })}>Filters</button>
                <button className="btn-ghost btn-sm" aria-label={`Edit ${c.name}`} onClick={() => setEditing({ cat: c })}>Edit</button>
                <ConfirmButton onConfirm={() => remove(c)}>Delete</ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {options && <AttributesModal {...options} onClose={() => setOptions(null)} onSaved={() => { setOptions(null); toast('Saved') }} />}
      {editing && data && <CategoryModal cat={editing.cat} parentId={editing.parentId} categories={data} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); toast('Category saved') }} />}
    </>
  )
}
