import { ChevronRight } from 'lucide-react'
import { pathOf } from '../../../lib/categoryTree'
import type { Category } from '../../types'

/** Breadcrumb (All products › Boards › HDF) and, below it, the subcategories of where the customer is: the simple way to narrow down. */
export function CategoryNav({ categories, current, onPick }: { categories: Category[]; current: Category | undefined; onPick: (slug: string) => void }) {
  const trail = current ? pathOf(categories, current.id) : []
  // Under a category: its subcategories. At the top: the main categories. Empty ones are left out so no one reaches a dead end.
  const choices = categories.filter((c) => c.parent_id === (current?.id ?? null) && c.product_count > 0)
  return (
    <div className="space-y-3">
      <nav aria-label="Category path">
        <ol className="flex flex-wrap items-center gap-1 text-sm text-mute">
          <li><button type="button" className="font-semibold hover:underline" onClick={() => onPick('')} aria-current={current ? undefined : 'page'}>All products</button></li>
          {trail.map((c, i) => (
            <li key={c.id} className="flex items-center gap-1">
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              {i === trail.length - 1
                ? <span className="font-bold text-ink" aria-current="page">{c.name}</span>
                : <button type="button" className="font-semibold hover:underline" onClick={() => onPick(c.slug)}>{c.name}</button>}
            </li>
          ))}
        </ol>
      </nav>
      {choices.length > 0 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0" role="group" aria-label={current ? `Types of ${current.name}` : 'Departments'}>
          {choices.map((c) => (
            <button key={c.id} type="button" onClick={() => onPick(c.slug)} className="btn btn-sm shrink-0 gap-2 bg-white text-ink ring-1 ring-inset ring-line hover:ring-navy">
              {c.name}<span className="text-xs font-normal text-mute">{c.product_count}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
