import { Link } from 'react-router-dom'
import { buildTree } from '../../../lib/categoryTree'
import { Container, SectionHeading } from '../../components/Container'
import type { Category } from '../../types'

/** Photos used when a department has no product photo yet. */
const FALLBACK: Record<string, string> = { boards: '/site/boards.jpg', 'kitchen-appliances': '/site/microwave.jpg', 'kitchen-accessories': '/site/hob.jpg' }

/** The main categories as photo tiles, each naming its subcategories. */
export function CategorySection({ categories }: { categories: Category[] }) {
  const roots = buildTree(categories)
  if (roots.length === 0) return null
  return (
    <section className="pt-14">
      <Container>
        <SectionHeading eyebrow="Departments" title="Shop by department" action={<Link to="/products" className="text-sm font-bold text-gold-deep">View all products →</Link>} />
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6">
          {roots.map((c) => {
            const image = c.cover_image ?? FALLBACK[c.slug]
            const kids = c.children.filter((k) => k.product_count > 0)
            return (
              <li key={c.id}>
                <Link to={`/products?category=${c.slug}`} className="group block h-full overflow-hidden rounded-3xl bg-white shadow-card transition hover:-translate-y-0.5">
                  <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-navy to-ink">
                    {image
                      ? <img src={image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                      : <span className="absolute inset-0 grid place-items-center font-display text-5xl font-bold text-gold" aria-hidden>{c.name.charAt(0)}</span>}
                  </div>
                  <div className="p-4">
                    <h3 className="text-base font-bold">{c.name}</h3>
                    <p className="text-xs text-mute">{c.product_count} product{c.product_count === 1 ? '' : 's'}</p>
                    {kids.length > 0 && <p className="mt-2 text-xs leading-snug text-slate-600">{kids.slice(0, 4).map((k) => k.name).join(' · ')}{kids.length > 4 ? ' · …' : ''}</p>}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </Container>
    </section>
  )
}
