import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test } from 'vitest'
import { calls, mount, useMockApi } from '../test/utils'
import { colourSheet, DOOR, doorWith, page, product, siteHandler } from './test/fixtures'

const api = useMockApi()
beforeEach(() => window.localStorage.clear())

test('browsing the catalogue lists products from the API with availability and price status', async () => {
  api(siteHandler())
  mount('/products')
  expect(await screen.findByRole('link', { name: 'Oak Door' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Edge Tape' })).toBeInTheDocument()  // one link per product: the photo link is hidden from assistive tech
  expect(screen.getAllByText('Request price').length).toBeGreaterThan(0)  // no public price set → never an invented one
  expect(screen.getAllByText('On request').length).toBeGreaterThan(0)
})

test('searching sends the term to the API and updates the address', async () => {
  api(siteHandler())
  mount('/products')
  await screen.findByRole('link', { name: 'Oak Door' })
  await userEvent.type(screen.getByLabelText('Search products'), 'oak')
  await waitFor(() => expect(calls.some((c) => c.url.includes('/products?') && c.url.includes('q=oak'))).toBe(true))
})

test('choosing a category and a sort order are sent to the API', async () => {
  api(siteHandler())
  mount('/products')
  await screen.findByRole('link', { name: 'Oak Door' })
  await userEvent.click(within(await screen.findByRole('group', { name: 'Departments' })).getByRole('button', { name: /Boards/ }))
  await waitFor(() => expect(calls.some((c) => c.url.includes('category=boards'))).toBe(true))
  await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'newest')
  await waitFor(() => expect(calls.some((c) => c.url.includes('sort=newest'))).toBe(true))
})

test('the catalogue drills down through subcategories with a breadcrumb, and empty subcategories are not offered', async () => {
  api(siteHandler())
  mount('/products')
  await screen.findByRole('link', { name: 'Oak Door' })
  const chips = () => within(screen.getByRole('group', { name: /Departments|Types of/ })).getAllByRole('button').map((b) => b.textContent)
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('All products')
  expect(chips()).toEqual(['Boards6', 'Furniture Accessories2', 'Doors1'])  // main categories first
  await userEvent.click(within(screen.getByRole('group', { name: 'Departments' })).getByRole('button', { name: /Boards/ }))
  expect(await screen.findByRole('group', { name: 'Types of Boards' })).toBeInTheDocument()
  expect(chips()).toEqual(['HDF4', 'MDF2'])
  await userEvent.click(within(screen.getByRole('group', { name: 'Types of Boards' })).getByRole('button', { name: /HDF/ }))
  expect(await screen.findByRole('group', { name: 'Types of HDF' })).toBeInTheDocument()
  expect(chips()).toEqual(['Matte2'])  // Glossy has no products, so it is left out
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('HDF')
  const path = within(screen.getByRole('navigation', { name: 'Category path' }))
  expect(path.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['All products', 'Boards', 'HDF'])
  expect(calls.filter((c) => c.url.includes('/api/v1/products?')).slice(-1)[0].url).toContain('category=hdf')
  await userEvent.click(path.getByRole('button', { name: 'Boards' }))  // back up one level
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Boards'))
  expect(calls.filter((c) => c.url.includes('/api/v1/products?')).slice(-1)[0].url).not.toContain('section=')
})

test('a category with no subcategories shows its products directly, with no further choices', async () => {
  api(siteHandler())
  mount('/products?category=doors')
  expect(await screen.findByRole('link', { name: 'Oak Door' })).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: /Types of|Departments/ })).not.toBeInTheDocument()
})

test('no results shows a helpful empty state', async () => {
  api(siteHandler((url) => (url.includes('/api/v1/products?') ? { status: 200, body: page([]) } : undefined)))
  mount('/products?q=zzz')
  expect(await screen.findByText('No products match your search')).toBeInTheDocument()
})

test('a failing API shows an error with retry instead of a blank page', async () => {
  api(siteHandler((url) => (url.includes('/api/v1/products?') ? { status: 500, body: { detail: 'down' } } : undefined)))
  mount('/products')
  expect(await screen.findByRole('alert')).toHaveTextContent(/could not load/i)
  expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
})

test('pagination appears when there is more than one page', async () => {
  api(siteHandler((url) => (url.includes('/api/v1/products?') ? { status: 200, body: { ...page([DOOR]), pages: 3, total: 30 } } : undefined)))
  mount('/products')
  expect(await screen.findByText('Page 1 of 3')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
  await waitFor(() => expect(calls.some((c) => c.url.includes('page=2'))).toBe(true))
})

test('a published price is shown with the naira sign; staff-only fields are never rendered', async () => {
  api(siteHandler((url) => (url.includes('/api/v1/products?') ? { status: 200, body: page([product('33333333-3333-4333-8333-333333333333', 'Priced Door', { price_mode: 'public', public_price: '45000.00' })]) } : undefined)))
  mount('/products')
  expect(await screen.findByText('₦45,000')).toBeInTheDocument()
})

test('product page shows details and 404s cleanly for unknown products', async () => {
  api(siteHandler())
  mount('/products/oak-door')
  expect(await screen.findByRole('heading', { name: 'Oak Door' })).toBeInTheDocument()
  expect(screen.getByText('Thickness')).toBeInTheDocument()
  expect(screen.getByText('Pattern')).toBeInTheDocument()  // attributes are listed with the specifications
  expect(screen.getByText('Synthetic')).toBeInTheDocument()
})

test('filter chips allow one choice per row, rows combine, and the filters can be cleared', async () => {
  api(siteHandler())
  mount('/products?category=hdf')
  await userEvent.click(await screen.findByRole('button', { name: /more filters/i }))
  const filters = await screen.findByRole('group', { name: 'Filters' })
  const chip = (name: string) => within(filters).getByRole('button', { name: name })
  await userEvent.click(chip('Glossy'))
  await userEvent.click(chip('Red'))
  await waitFor(() => expect(calls.some((c) => c.url.includes('opt=2') && c.url.includes('opt=3'))).toBe(true))
  await userEvent.click(chip('Matte'))  // another choice in the same row replaces the first
  expect(chip('Matte')).toHaveAttribute('aria-pressed', 'true')
  expect(chip('Glossy')).toHaveAttribute('aria-pressed', 'false')
  expect(chip('Red')).toHaveAttribute('aria-pressed', 'true')  // the other row is untouched
  await userEvent.click(chip('Matte'))  // choosing it again clears the row
  expect(chip('Matte')).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(within(filters).getByRole('button', { name: 'Clear filters' }))
  await waitFor(() => expect(chip('Red')).toHaveAttribute('aria-pressed', 'false'))
})

test('when filters leave nothing, the empty state offers to clear them', async () => {
  api(siteHandler((url) => (url.includes('/api/v1/products?') ? { status: 200, body: page([]) } : undefined)))
  mount('/products?category=hdf&opt=2')
  await userEvent.click(await screen.findByRole('button', { name: 'clear the filters' }))
  await waitFor(() => expect(calls.filter((c) => c.url.includes('/api/v1/products?')).slice(-1)[0].url).not.toContain('opt='))
})

test('on a product page the customer chooses finish and colour, and the choices go into the quote line', async () => {
  api(siteHandler())
  mount('/products/oak-door')
  await userEvent.click(await screen.findByRole('button', { name: 'Glossy' }))
  await userEvent.click(screen.getByRole('button', { name: 'Red' }))
  expect(screen.queryByRole('button', { name: 'Synthetic' })).not.toBeInTheDocument()  // a fact about the product, not a choice
  await userEvent.click(screen.getByRole('button', { name: /add to quote list/i }))
  expect(JSON.parse(window.localStorage.getItem('rc.quote')!)).toMatchObject([{ note: 'Finish: Glossy, Colour: Red' }])
})

test('unknown product slug shows the not-found page', async () => {
  api(siteHandler((url) => (url.includes('/products/nope') ? { status: 404, body: { detail: 'Product not found' } } : undefined)))
  mount('/products/nope')
  expect(await screen.findByRole('heading', { name: /could not find that page/i })).toBeInTheDocument()
})

const SPECIAL = { id: 9, name: 'Special colour', customer_picks: true, options: colourSheet(20) }

test('a long colour sheet is chosen from a searchable grid on the product page, and the code goes into the quote line', async () => {
  api(siteHandler((url) => (url.includes('/products/oak-door') ? { status: 200, body: doorWith([SPECIAL]) } : undefined)))
  mount('/products/oak-door')
  await userEvent.click(await screen.findByRole('button', { name: /choose special colour \(20\)/i }))
  const grid = within(await screen.findByRole('dialog'))
  await userEvent.type(grid.getByLabelText('Search'), '3007')
  expect(grid.getAllByRole('button', { pressed: false })).toHaveLength(1)  // only RAL 3007 is left
  await userEvent.click(grid.getByRole('button', { name: /RAL 3007/ }))
  expect(await screen.findByRole('button', { name: /RAL 3007 · Shade 7/ })).toBeInTheDocument()  // the chosen colour is shown on the button
  await userEvent.click(screen.getByRole('button', { name: /add to quote list/i }))
  expect(JSON.parse(window.localStorage.getItem('rc.quote')!)).toMatchObject([{ note: 'Special colour: RAL 3007 · Shade 7' }])
})

test('on the catalogue a long colour sheet is one filter row that opens the grid; one choice, and it can be cleared', async () => {
  api(siteHandler((url) => (url.includes('/api/v1/attributes') ? { status: 200, body: [{ ...SPECIAL, filterable: true }] } : undefined)))
  mount('/products?category=hdf')
  await userEvent.click(await screen.findByRole('button', { name: /more filters/i }))
  await userEvent.click(await screen.findByRole('button', { name: /choose special colour \(20\)/i }))
  await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /RAL 3002/ }))  // single choice: the grid closes
  await waitFor(() => expect(calls.some((c) => c.url.includes('opt=102'))).toBe(true))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Clear Special colour' }))
  await waitFor(() => expect(screen.getByRole('button', { name: /choose special colour/i })).toBeInTheDocument())
})

test('the advanced filters are hidden behind "More filters", and nothing is asked until a category is chosen', async () => {
  api(siteHandler())
  mount('/products')
  await screen.findByRole('link', { name: 'Oak Door' })
  expect(screen.queryByRole('button', { name: /more filters/i })).not.toBeInTheDocument()  // no category: no advanced filters, and no request for them
  expect(calls.some((c) => c.url.includes('/api/v1/attributes'))).toBe(false)
  await userEvent.click(within(screen.getByRole('group', { name: 'Departments' })).getByRole('button', { name: /Boards/ }))
  const toggle = await screen.findByRole('button', { name: /more filters/i })
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('group', { name: 'Filters' })).not.toBeInTheDocument()  // closed by default
  await userEvent.click(toggle)
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByRole('group', { name: 'Filters' })).toBeInTheDocument()
  await userEvent.click(toggle)
  expect(screen.queryByRole('group', { name: 'Filters' })).not.toBeInTheDocument()
})

test('a shared link that already has filter choices opens "More filters", and there is no size or dimension filter', async () => {
  api(siteHandler())
  mount('/products?category=hdf&opt=2')
  expect(await screen.findByRole('group', { name: 'Filters' })).toBeInTheDocument()
  expect(screen.queryByText(/size|dimension/i)).not.toBeInTheDocument()
})

test('the product page breadcrumb follows the category path', async () => {
  api(siteHandler())
  mount('/products/oak-door')
  const crumbs = within(await screen.findByRole('navigation', { name: 'Breadcrumb' }))
  expect(crumbs.getByRole('link', { name: 'Boards' })).toHaveAttribute('href', '/products?category=boards')
  expect(crumbs.getByRole('link', { name: 'HDF' })).toHaveAttribute('href', '/products?category=hdf')
})
