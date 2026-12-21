/** Helpers for the category tree. The API returns categories flat; each has a parent_id (null for a main category). */
export interface TreeCategory { id: number; parent_id: number | null; name: string; slug: string }
export type Node<T extends TreeCategory> = T & { children: Node<T>[]; depth: number }

/** The flat list as a forest, keeping the order it came in. */
export function buildTree<T extends TreeCategory>(list: T[]): Node<T>[] {
  const byId = new Map<number, Node<T>>(list.map((c) => [c.id, { ...c, children: [], depth: 0 }]))
  const roots: Node<T>[] = []
  for (const c of list) {
    const node = byId.get(c.id)!
    const parent = c.parent_id == null ? undefined : byId.get(c.parent_id)
    if (parent) parent.children.push(node)
    else roots.push(node)
  }
  const setDepth = (nodes: Node<T>[], d: number) => nodes.forEach((n) => { n.depth = d; setDepth(n.children, d + 1) })
  setDepth(roots, 0)
  return roots
}

/** Every node, parents before their children, as one list (for selects and indented lists). */
export function flatten<T extends TreeCategory>(roots: Node<T>[]): Node<T>[] {
  return roots.flatMap((n) => [n, ...flatten(n.children)])
}

/** Main category first, ending with the category itself. */
export function pathOf<T extends TreeCategory>(list: T[], id: number): T[] {
  const byId = new Map(list.map((c) => [c.id, c]))
  const chain: T[] = []
  for (let c = byId.get(id); c && chain.length < 10; c = c.parent_id == null ? undefined : byId.get(c.parent_id)) chain.unshift(c)
  return chain
}

/** "Boards › HDF › Matte" */
export const pathLabel = <T extends TreeCategory>(list: T[], id: number) => pathOf(list, id).map((c) => c.name).join(' › ')

/** The category and every category below it. */
export function descendantIds<T extends TreeCategory>(list: T[], id: number): number[] {
  const out = [id]
  for (const c of list) if (c.parent_id === id) out.push(...descendantIds(list, c.id))
  return out
}
