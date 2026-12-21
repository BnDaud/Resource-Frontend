import { Search } from 'lucide-react'

export interface Filters { q: string; category: string; opts: number[]; availability: string; sort: string }

const AVAILABILITY = [['', 'Any availability'], ['available', 'Available'], ['on_request', 'On request'], ['out_of_stock', 'Out of stock']]
const SORTS = [['relevance', 'Relevance'], ['newest', 'Newest'], ['alpha', 'A to Z']]

/** Search, availability and sort: the only controls always visible. Colour, material and the like are behind "More filters". */
export function CatalogueFilters({ filters, onChange }: { filters: Filters; onChange: (patch: Partial<Filters>) => void }) {
  return (
    <div className="flex flex-wrap gap-2 sm:gap-3">
      <form role="search" className="relative min-w-[16rem] flex-1" onSubmit={(e) => e.preventDefault()}>
        <label className="sr-only" htmlFor="catalogue-search">Search products</label>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
        <input id="catalogue-search" value={filters.q} onChange={(e) => onChange({ q: e.target.value })} placeholder="Search by name, SKU or description" className="input rounded-full pl-11" />
      </form>
      <select aria-label="Availability" className="input !w-auto rounded-full" value={filters.availability} onChange={(e) => onChange({ availability: e.target.value })}>
        {AVAILABILITY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <select aria-label="Sort by" className="input !w-auto rounded-full" value={filters.sort} onChange={(e) => onChange({ sort: e.target.value })}>
        {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  )
}
