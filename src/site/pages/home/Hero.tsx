import { ClipboardList, LayoutGrid, MessageCircle, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Container } from '../../components/Container'

const PROMISES = [
  { icon: Store, title: 'Wholesale and retail', text: 'Contractors, workshops, resellers and homeowners.' },
  { icon: LayoutGrid, title: 'Boards to doors', text: 'Boards, edge band, appliances, accessories and doors in one place.' },
  { icon: ClipboardList, title: 'One list, one request', text: 'Add many items and send a single quote request.' },
  { icon: MessageCircle, title: 'Quotes from real people', text: 'Our team confirms availability and your price.' },
]

export function Hero() {
  return (
    <section className="pb-4 pt-10 sm:pt-14">
      <Container className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-gold-deep shadow-card"><span className="h-2 w-2 rounded-full bg-gold" />Boards · Edge band · Kitchen · Furniture accessories · Doors</span>
          <h1 className="mt-5 text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl xl:text-6xl">Everything for your kitchens and furniture, from boards to doors.</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">HDF, MDF and blockboard, edge band, kitchen appliances, kitchen and furniture accessories, and doors. Build one list and request a wholesale or retail quote. No account needed.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/products" className="btn-gold !min-h-[3rem] !px-7 text-base">Explore Products</Link>
            <Link to="/quote" className="btn-ghost !min-h-[3rem] !px-7 text-base">Request a Quote</Link>
          </div>
        </div>
        <div className="relative mx-auto aspect-[5/4] w-full max-w-xl lg:max-w-none" aria-hidden="true">
          <img src="/site/boards.jpg" alt="" className="absolute left-0 top-0 h-[86%] w-[78%] rounded-[2rem] object-cover shadow-card" />
          <img src="/site/hob.jpg" alt="" className="absolute right-0 top-[10%] h-[46%] w-[42%] rounded-3xl border-4 border-ice object-cover shadow-card" />
          <img src="/site/microwave.jpg" alt="" className="absolute bottom-0 right-[6%] h-[36%] w-[38%] rounded-3xl border-4 border-ice object-cover shadow-card" />
          <div className="absolute bottom-[2%] left-[4%] rounded-2xl bg-navy px-4 py-3 text-white shadow-btn"><div className="text-sm font-bold">Boards to doors</div><div className="text-xs text-slate-300">Add many items, send once</div></div>
        </div>
      </Container>
      <Container className="mt-10">
        <ul className="grid gap-3 rounded-3xl bg-white p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4 lg:p-5">
          {PROMISES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 p-2">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ice text-gold-deep"><Icon className="h-5 w-5" aria-hidden /></span>
              <div><h2 className="text-sm font-bold">{title}</h2><p className="mt-0.5 text-sm leading-snug text-slate-600">{text}</p></div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}
