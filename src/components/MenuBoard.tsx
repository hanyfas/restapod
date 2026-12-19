import { useMemo, useState } from 'react'
import type { MenuCategory, MenuItem, Theme } from '../lib/types'
import { formatMenuPrice } from '../lib/widgets'

export function MenuBoard({
  categories,
  items,
  currency,
  theme,
}: {
  categories: MenuCategory[]
  items: MenuItem[]
  currency: string
  theme: Theme
}) {
  const visible = useMemo(
    () => categories.filter((category) => items.some((item) => item.categoryId === category.id)),
    [categories, items],
  )
  const [activeId, setActiveId] = useState(visible[0]?.id ?? '')
  const active = visible.find((category) => category.id === activeId) ?? visible[0]
  const activeItems = active ? items.filter((item) => item.categoryId === active.id) : []

  if (!active) return null

  return (
    <section className="overflow-hidden rounded-2xl bg-white text-stone-950" data-testid="menu-board">
      <div className="scrollbar-none flex gap-4 overflow-x-auto border-b border-stone-200 px-4 pt-3" data-testid="menu-categories">
        {visible.map((category) => {
          const selected = category.id === active.id
          return (
            <button
              key={category.id}
              type="button"
              aria-pressed={selected}
              data-testid={`menu-category-tab-${category.id}`}
              className={`shrink-0 border-b-2 pb-2 text-sm ${selected ? 'border-stone-950 font-semibold text-stone-950' : 'border-transparent text-stone-500'}`}
              onClick={() => setActiveId(category.id)}
            >
              {category.name}
            </button>
          )
        })}
      </div>
      <section className="px-4 py-4" data-testid={`menu-category-${active.id}`}>
        <ul className="grid gap-4">
          {activeItems.map((item) => (
            <li key={item.id} className="flex gap-3 border-b border-stone-100 pb-4 last:border-b-0 last:pb-0" data-testid="menu-item">
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{item.name}</p>
                {item.description && <p className="mt-1 text-sm leading-snug text-stone-500">{item.description}</p>}
                <p className="mt-3 text-sm font-semibold" data-testid="menu-item-price">
                  {formatMenuPrice(currency, item.price)}
                </p>
              </div>
              {item.imageUrl ? (
                <img src={item.imageUrl} alt="" className="size-24 shrink-0 rounded-2xl object-cover" data-testid="menu-item-image" />
              ) : (
                <div className="size-24 shrink-0 rounded-2xl" style={{ background: theme.widgetColor }} />
              )}
            </li>
          ))}
        </ul>
      </section>
    </section>
  )
}
