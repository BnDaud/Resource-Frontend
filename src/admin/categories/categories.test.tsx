import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { calls, mount, staff, useMockApi } from '../../test/utils'

const api = useMockApi()

const cat = (id: number, name: string, parent_id: number | null, product_count = 0) => ({ id, parent_id, name, slug: name.toLowerCase(), description: '', sort_order: id, product_count, cover_image: null })
// Boards > HDF > Matte, Boards > MDF, and a main category of its own: Doors
const cats = [cat(10, 'Boards', null), cat(1, 'HDF', 10, 2), cat(11, 'Matte', 1, 1), cat(12, 'MDF', 10), cat(2, 'Doors', null)]
const finish = { id: 7, name: 'Finish', filterable: true, customer_picks: true, category_id: 1, options: [{ id: 1, label: 'Matte', color: null }, { id: 2, label: 'Glossy', color: '#ffffff' }] }

test('the Categories page shows the tree and staff can edit the extra filters of a category', async () => {
  api((url) => {
    if (url.includes('/auth/me')) return { status: 200, body: staff('admin') }
    if (url.includes('/admin/attributes')) return { status: 200, body: [finish] }
    if (url.includes('/admin/categories')) return { status: 200, body: cats }
    return { status: 404 }
  })
  mount('/admin/categories')
  expect(await screen.findByText('Matte')).toBeInTheDocument()  // subcategories at every depth are listed
  expect(screen.getByText('Doors')).toBeInTheDocument()
  expect(screen.queryByText(/divisions?/i)).toBeNull()

  await userEvent.click(screen.getByRole('button', { name: 'Filters for HDF' }))
  const option = await screen.findByLabelText('Finish option 2')
  await userEvent.clear(option)
  await userEvent.type(option, 'High gloss')
  await userEvent.click(screen.getByRole('button', { name: '+ Add a choice' }))
  await userEvent.type(screen.getAllByLabelText('Name of the choice')[1], 'Thickness')
  await userEvent.type(screen.getByLabelText('Thickness option 1'), '18 mm')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(calls.some((c) => c.init?.method === 'PUT' && c.url.includes('/admin/attributes?scope=category:1'))).toBe(true))
  const put = calls.find((c) => c.init?.method === 'PUT')!
  const sent = JSON.parse(put.init!.body as string)
  expect(sent[0]).toMatchObject({ id: 7, name: 'Finish', options: [{ id: 1, label: 'Matte' }, { id: 2, label: 'High gloss', color: '#ffffff' }] })  // ids kept, so products keep their choices
  expect(sent[1]).toMatchObject({ name: 'Thickness', filterable: true, customer_picks: true, options: [{ label: '18 mm', color: null }] })
  expect(sent[1].id).toBeUndefined()
})

test('the product form offers the choices of the selected category and sends the ticked ones', async () => {
  api((url) => {
    if (url.includes('/auth/me')) return { status: 200, body: staff('admin') }
    if (url.includes('/admin/categories/1/attributes')) return { status: 200, body: [finish] }
    if (url.includes('/admin/categories')) return { status: 200, body: cats }
    if (url.includes('/admin/products')) return { status: 201, body: { id: '11111111-1111-4111-8111-111111111111', category_id: 1, option_ids: [2], specs: [], images: [], is_archived: false } }
    return { status: 404 }
  })
  mount('/admin/products/new')
  expect(await screen.findByText('Choose a category first.')).toBeInTheDocument()
  await userEvent.selectOptions(await screen.findByLabelText(/category/i), '1')  // listed as "Boards › HDF"
  await userEvent.click(await screen.findByRole('button', { name: 'Glossy' }))
  await userEvent.type(screen.getByLabelText(/product name/i), 'Glossy board')
  await userEvent.type(screen.getByLabelText(/sku/i), 'g-1')
  await userEvent.click(screen.getByRole('button', { name: /save product/i }))
  await waitFor(() => expect(calls.some((c) => c.init?.method === 'POST' && c.url.endsWith('/admin/products'))).toBe(true))
  const body = JSON.parse(calls.find((c) => c.init?.method === 'POST')!.init!.body as string)
  expect(body).toMatchObject({ category_id: 1, option_ids: [2] })
  expect(body).not.toHaveProperty('sizes')
})

test('staff can paste a colour sheet into a choice, with codes and swatches, and save it', async () => {
  api((url) => {
    if (url.includes('/auth/me')) return { status: 200, body: staff('admin') }
    if (url.includes('/admin/attributes')) return { status: 200, body: [{ ...finish, name: 'Special colour', options: [] }] }
    if (url.includes('/admin/categories')) return { status: 200, body: cats }
    return { status: 404 }
  })
  mount('/admin/categories')
  await userEvent.click(await screen.findByRole('button', { name: 'Filters for HDF' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Paste a list' }))
  await userEvent.click(screen.getByLabelText(/One option per line/))
  await userEvent.paste('RAL 3020, Traffic red, #cc0605\nRAL 9010, Pure white, #f4f4f4\nRAL 3020, Traffic red again')
  await userEvent.click(screen.getByRole('button', { name: 'Add these' }))
  expect(screen.getByLabelText('Special colour option 2 code')).toHaveValue('RAL 9010')  // the repeated code was skipped
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls.some((c) => c.init?.method === 'PUT')).toBe(true))
  const sent = JSON.parse(calls.find((c) => c.init?.method === 'PUT')!.init!.body as string)
  expect(sent[0].options).toEqual([{ label: 'Traffic red', code: 'RAL 3020', color: '#cc0605' }, { label: 'Pure white', code: 'RAL 9010', color: '#f4f4f4' }])
})

test('opening an existing product shows the options it already has, and saving keeps them', async () => {
  const product = { id: '22222222-2222-4222-8222-222222222222', name: 'Glossy board', sku: 'G-1', category_id: 1, brand: '', short_description: '', description: '', option_ids: [2], specs: [], images: [],
    availability: 'available', price_mode: 'request', public_price: null, wholesale_note: '', stock_qty: null, is_featured: false, is_new: false, is_archived: false }
  api((url) => {
    if (url.includes('/auth/me')) return { status: 200, body: staff('admin') }
    if (url.includes('/admin/categories/1/attributes')) return { status: 200, body: [finish] }
    if (url.includes('/admin/categories')) return { status: 200, body: cats }
    if (url.includes('/admin/products/')) return { status: 200, body: product }
    return { status: 404 }
  })
  mount(`/admin/products/${product.id}`)
  expect(await screen.findByRole('button', { name: 'Glossy' })).toHaveAttribute('aria-pressed', 'true')  // the product's own option is ticked
  expect(screen.getByRole('button', { name: 'Matte' })).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(screen.getByRole('button', { name: 'Matte' }))
  await userEvent.click(screen.getByRole('button', { name: /save product/i }))
  await waitFor(() => expect(calls.some((c) => c.init?.method === 'PUT' && c.url.includes('/admin/products/'))).toBe(true))
  expect(JSON.parse(calls.find((c) => c.init?.method === 'PUT')!.init!.body as string).option_ids.sort()).toEqual([1, 2])
})

test('a long colour list in the product form is picked from the grid; the count is that list only, and other choices are kept', async () => {
  const sheet = { id: 8, name: 'Special colour', filterable: true, customer_picks: true, category_id: 1, options: Array.from({ length: 20 }, (_, i) => ({ id: 100 + i, label: `Shade ${i}`, code: `RAL ${3000 + i}`, color: '#c0392b', image_url: null })) }
  const product = { id: '33333333-3333-4333-8333-333333333333', name: 'Board', sku: 'B-1', category_id: 1, brand: '', short_description: '', description: '', option_ids: [2, 101, 102], specs: [], images: [],
    availability: 'available', price_mode: 'request', public_price: null, wholesale_note: '', stock_qty: null, is_featured: false, is_new: false, is_archived: false }
  api((url) => {
    if (url.includes('/auth/me')) return { status: 200, body: staff('admin') }
    if (url.includes('/admin/categories/1/attributes')) return { status: 200, body: [finish, sheet] }
    if (url.includes('/admin/categories')) return { status: 200, body: cats }
    if (url.includes('/admin/products/')) return { status: 200, body: product }
    return { status: 404 }
  })
  mount(`/admin/products/${product.id}`)
  await userEvent.click(await screen.findByRole('button', { name: '2 of 20 selected · change' }))
  const grid = within(await screen.findByRole('dialog'))
  expect(grid.getByText('2 selected')).toBeInTheDocument()  // not 3: Glossy belongs to another choice
  await userEvent.click(grid.getByRole('button', { name: /RAL 3005/ }))
  await userEvent.click(grid.getByRole('button', { name: 'Done' }))
  await userEvent.click(screen.getByRole('button', { name: /save product/i }))
  await waitFor(() => expect(calls.some((c) => c.init?.method === 'PUT' && c.url.includes('/admin/products/'))).toBe(true))
  expect(JSON.parse(calls.find((c) => c.init?.method === 'PUT')!.init!.body as string).option_ids.sort((a: number, b: number) => a - b)).toEqual([2, 101, 102, 105])
})

test('the product form lists every category with its full path', async () => {
  api((url) => {
    if (url.includes('/auth/me')) return { status: 200, body: staff('admin') }
    if (url.includes('/admin/categories')) return { status: 200, body: cats }
    return { status: 404 }
  })
  mount('/admin/products/new')
  const select = await screen.findByLabelText(/category/i)
  expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Choose…', 'Boards', 'Boards › HDF', 'Boards › HDF › Matte', 'Boards › MDF', 'Doors'])
})

test('adding a category asks main or subcategory, then walks down the tree to where it goes', async () => {
  api((url, init) => {
    if (url.includes('/auth/me')) return { status: 200, body: staff('admin') }
    if (url.includes('/admin/categories') && init?.method === 'POST') return { status: 201, body: cat(20, 'Glossy', 1) }
    if (url.includes('/admin/categories')) return { status: 200, body: cats }
    return { status: 404 }
  })
  mount('/admin/categories')
  await userEvent.click(await screen.findByRole('button', { name: '+ Add category' }))
  expect(screen.getByText('Is this a main category or a subcategory?')).toBeInTheDocument()
  expect(screen.queryByText('Where does it go?')).toBeNull()  // a main category goes nowhere else

  await userEvent.click(screen.getByLabelText(/^Subcategory/))
  await userEvent.selectOptions(screen.getByLabelText('Under which main category?'), '10')
  const second = screen.getByLabelText(/Directly under Boards, or inside one of its subcategories\?/)
  expect(within(second).getAllByRole('option').map((o) => o.textContent)).toEqual(['Directly under Boards', 'HDF', 'MDF'])
  await userEvent.selectOptions(second, '1')
  expect(screen.getByLabelText(/Directly under HDF, or inside/)).toBeInTheDocument()  // HDF has Matte inside it, so one more level is offered
  expect(screen.queryByLabelText(/Directly under MDF/)).toBeNull()
  await userEvent.type(screen.getByLabelText('Name'), 'Glossy')
  expect(screen.getByText('Boards › HDF › Glossy')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(calls.some((c) => c.init?.method === 'POST' && c.url.endsWith('/admin/categories'))).toBe(true))
  expect(JSON.parse(calls.find((c) => c.init?.method === 'POST')!.init!.body as string)).toMatchObject({ name: 'Glossy', parent_id: 1 })
})

test('"Add subcategory" on a row opens with that category already chosen, and a main category is sent without a parent', async () => {
  api((url, init) => {
    if (url.includes('/auth/me')) return { status: 200, body: staff('admin') }
    if (url.includes('/admin/categories') && init?.method === 'POST') return { status: 201, body: cat(21, 'Windows', null) }
    if (url.includes('/admin/categories')) return { status: 200, body: cats }
    return { status: 404 }
  })
  mount('/admin/categories')
  await userEvent.click(await screen.findByRole('button', { name: 'Add subcategory to Doors' }))
  expect(screen.getByLabelText('Under which main category?')).toHaveValue('2')
  await userEvent.click(screen.getByLabelText(/^Main category/))
  expect(screen.queryByLabelText('Under which main category?')).toBeNull()
  await userEvent.type(screen.getByLabelText('Name'), 'Windows')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls.some((c) => c.init?.method === 'POST')).toBe(true))
  expect(JSON.parse(calls.find((c) => c.init?.method === 'POST')!.init!.body as string)).toMatchObject({ name: 'Windows', parent_id: null })
})
