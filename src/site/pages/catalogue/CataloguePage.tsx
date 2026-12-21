import { useEffect, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../../api/client'
import { EmptyState, ErrorNote, Pagination } from '../../../components/ui'
import { useDebounced } from '../../../lib/useDebounced'
import { useFetch } from '../../../lib/useFetch'
import { Container } from '../../components/Container'
import { ProductGrid, ProductGridSkeleton } from '../../components/ProductCard'
import { usePageMeta } from '../../lib/usePageMeta'
import type { Attribute, Category, ProductPage } from '../../types'
import { AttributeFilters } from './AttributeFilters'
import { CatalogueFilters, type Filters } from './CatalogueFilters'
import { CategoryNav } from './CategoryNav'

/** Category, search, availability, sort and page all live in the URL, so every view can be shared and the back button works. */
export default function CataloguePage() {
  const [params, setParams] = useSearchParams()
  const categories = useFetch(() => api.get<Category[]>('/categories'), [])
  const category = params.get('category') ?? ''
  const opts = params.getAll('opt').map(Number).filter(Number.isInteger)
  const filters: Filters = { q: params.get('q') ?? '', category, opts, availability: params.get('availability') ?? '', sort: params.get('sort') ?? 'relevance' }
  // The advanced filters stay closed unless the customer already chose some (for example from a shared link).
  const [showFilters, setShowFilters] = useState(opts.length > 0)
  const page = Math.max(1, Number(params.get('page')) || 1)

  // The search box edits local text immediately; the URL (and request) follow after a short pause.
  const [text, setText] = useState(filters.q)
  const typed = useDebounced(text)
  useEffect(() => { if (typed !== filters.q) update({ q: typed }) }, [typed]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setText(filters.q), [filters.q])

  const update = (patch: Partial<Filters>, nextPage = 1) => {
    const next = { ...filters, ...patch }
    if ('category' in patch && !('opts' in patch)) next.opts = []  // advanced filters belong to a category
    const p = new URLSearchParams()
    if (next.q) p.set('q', next.q)
    if (next.category) p.set('category', next.category)
    next.opts.forEach((id) => p.append('opt', String(id)))
    if (next.availability) p.set('availability', next.availability)
    if (next.sort !== 'relevance') p.set('sort', next.sort)
    if (nextPage > 1) p.set('page', String(nextPage))
    setParams(p, { replace: 'q' in patch })
  }

  const { data, error, loading, reload } = useFetch(
    () => api.get<ProductPage>('/products', {
      category: filters.category || undefined, q: filters.q || undefined,
      opt: filters.opts, availability: filters.availability || undefined, sort: filters.sort, page, page_size: 12,
    }),
    [filters.q, filters.category, filters.opts.join(), filters.availability, filters.sort, page],
  )
  const attributes = useFetch(() => (filters.category ? api.get<Attribute[]>('/attributes', { category: filters.category }) : Promise.resolve<Attribute[]>([])), [filters.category])
  const current = categories.data?.find((c) => c.slug === filters.category)
  usePageMeta({
    title: current ? current.name : 'Products',
    description: current ? `Browse ${current.name} from Resources Components. Request a wholesale or retail quotation.` : 'Browse boards, kitchen appliances, kitchen and furniture accessories and doors from Resources Components. Request a wholesale or retail quotation.',
  })

  return (
    <Container className="py-6 sm:py-10">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{current ? current.name : 'All products'}</h1>
      <p className="mb-4 mt-1 text-sm text-mute">{data ? `${data.total} product${data.total === 1 ? '' : 's'}` : ' '}</p>
      <div className="space-y-4">
        <CategoryNav categories={categories.data ?? []} current={current} onPick={(slug) => update({ category: slug })} />
        <CatalogueFilters filters={{ ...filters, q: text }} onChange={(patch) => ('q' in patch ? setText(patch.q ?? '') : update(patch))} />
      </div>
      {(attributes.data?.length ?? 0) > 0 && (
        <div className="mt-3">
          {/* Colour, material and the like can overwhelm, so they open only on request. */}
          <button type="button" aria-expanded={showFilters} aria-controls="attribute-filters" onClick={() => setShowFilters((v) => !v)}
            className="btn btn-sm gap-2 bg-white text-ink ring-1 ring-inset ring-line">
            <SlidersHorizontal className="h-4 w-4" aria-hidden />More filters{filters.opts.length > 0 && <span className="rounded-full bg-navy px-2 text-xs text-white">{filters.opts.length}</span>}
          </button>
          {showFilters && <div id="attribute-filters" className="mt-3"><AttributeFilters groups={attributes.data ?? []} selected={filters.opts} onChange={(ids) => update({ opts: ids })} /></div>}
        </div>
      )}
      <div className="mt-5" aria-live="polite">
        {error && <ErrorNote message="We could not load the products. Check your connection." onRetry={reload} />}
        {loading && !data ? <ProductGridSkeleton />
          : data && data.items.length === 0 ? <EmptyState title="No products match your search">Try a different word, or {filters.opts.length > 0 ? <button className="font-bold text-gold-deep" onClick={() => update({ opts: [] })}>clear the filters</button> : 'clear the filters'}.{filters.category && <> Or <button className="font-bold text-gold-deep" onClick={() => update({ category: '' })}>look in all products</button>.</>} You can also <Link className="font-bold text-gold-deep" to="/contact">ask us</Link>.</EmptyState>
          : data && <><div className={loading ? 'opacity-60 transition' : 'transition'}><ProductGrid products={data.items} /></div><Pagination page={data.page} pages={data.pages} onChange={(n) => update({}, n)} /></>}
      </div>
    </Container>
  )
}
