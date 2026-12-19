import { Trash2 } from 'lucide-react'
import type { MenuCategory, MenuItem, Widget } from '../lib/types'
import { maxMenuCategories, maxMenuItems, menuCategories, menuCurrency, menuItems } from '../lib/widgets'

export function MenuEditor({
  widget,
  uploading,
  onChange,
  onUploadImage,
}: {
  widget: Widget
  uploading: boolean
  onChange: (config: Widget['config']) => void
  onUploadImage: (itemId: string, file: File | undefined) => void
}) {
  const categories = menuCategories(widget)
  const items = menuItems(widget)

  function setMenu(next: { categories?: MenuCategory[]; items?: MenuItem[]; currency?: string }) {
    onChange({
      ...widget.config,
      currency: next.currency ?? menuCurrency(widget),
      categories: next.categories ?? categories,
      items: next.items ?? items,
    })
  }

  function addCategory() {
    if (categories.length >= maxMenuCategories) return
    setMenu({ categories: [...categories, { id: crypto.randomUUID(), name: '' }] })
  }

  function addItem(categoryId: string) {
    if (items.length >= maxMenuItems) return
    setMenu({
      items: [...items, { id: crypto.randomUUID(), categoryId, name: '', description: '', price: '', imageUrl: '' }],
    })
  }

  return (
    <div className="grid gap-4" data-testid="menu-editor">
      <label className="block text-sm text-stone-300">
        Currency
        <input
          value={menuCurrency(widget)}
          data-testid="menu-currency"
          onChange={(event) => setMenu({ currency: event.target.value })}
          className="mt-2 w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50"
        />
      </label>
      {categories.map((category) => (
        <section key={category.id} className="grid gap-3 rounded-2xl bg-stone-950 p-3" data-testid="menu-category-editor">
          <div className="flex items-center gap-2">
            <input
              value={category.name}
              data-testid="menu-category-name"
              placeholder="Category name"
              onChange={(event) => setMenu({
                categories: categories.map((entry) => (entry.id === category.id ? { ...entry, name: event.target.value } : entry)),
              })}
              className="min-w-0 flex-1 rounded-2xl bg-stone-900 px-4 py-3 text-stone-50"
            />
            <button
              type="button"
              aria-label="Delete category"
              data-testid="remove-menu-category"
              className="grid size-11 place-items-center rounded-full text-red-300"
              onClick={() => setMenu({
                categories: categories.filter((entry) => entry.id !== category.id),
                items: items.filter((item) => item.categoryId !== category.id),
              })}
            >
              <Trash2 size={16} />
            </button>
          </div>
          {items.filter((item) => item.categoryId === category.id).map((item) => (
            <div key={item.id} className="grid gap-2 rounded-2xl bg-stone-900 p-3" data-testid="menu-item-editor">
              <div className="flex items-start gap-2">
                <input
                  value={item.name}
                  data-testid="menu-item-name"
                  placeholder="Item name"
                  onChange={(event) => setMenu({
                    items: items.map((entry) => (entry.id === item.id ? { ...entry, name: event.target.value } : entry)),
                  })}
                  className="min-w-0 flex-1 rounded-2xl bg-stone-950 px-4 py-3 text-stone-50"
                />
                <button
                  type="button"
                  aria-label="Delete item"
                  data-testid="remove-menu-item"
                  className="grid size-11 place-items-center rounded-full text-red-300"
                  onClick={() => setMenu({ items: items.filter((entry) => entry.id !== item.id) })}
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <textarea
                value={item.description}
                data-testid="menu-item-description"
                placeholder="Description"
                onChange={(event) => setMenu({
                  items: items.map((entry) => (entry.id === item.id ? { ...entry, description: event.target.value } : entry)),
                })}
                className="min-h-20 w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50"
              />
              <input
                value={item.price}
                data-testid="menu-item-price"
                placeholder="Price"
                inputMode="decimal"
                onChange={(event) => setMenu({
                  items: items.map((entry) => (entry.id === item.id ? { ...entry, price: event.target.value } : entry)),
                })}
                className="w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50"
              />
              <div className="flex items-center gap-3">
                {item.imageUrl && (
                  <div className="relative shrink-0">
                    <img src={item.imageUrl} alt="" className="size-16 rounded-2xl object-cover" />
                    <button
                      type="button"
                      aria-label="Delete image"
                      data-testid="remove-menu-item-image"
                      className="absolute -right-1 -top-1 grid size-8 place-items-center rounded-full bg-stone-950/90 text-red-300"
                      onClick={() => setMenu({
                        items: items.map((entry) => (entry.id === item.id ? { ...entry, imageUrl: '' } : entry)),
                      })}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
                <label className="block text-sm text-stone-300">
                  Item image
                  <span className="mt-2 flex w-fit rounded-full bg-stone-100 px-3 py-2 text-xs text-stone-950">
                    {uploading ? 'Uploading…' : item.imageUrl ? 'Replace image' : 'Choose image'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    data-testid="menu-item-image"
                    disabled={uploading}
                    className="sr-only"
                    onChange={(event) => {
                      onUploadImage(item.id, event.target.files?.[0])
                      event.target.value = ''
                    }}
                  />
                </label>
              </div>
            </div>
          ))}
          <button
            type="button"
            data-testid="add-menu-item"
            disabled={items.length >= maxMenuItems}
            className="rounded-full bg-stone-100 px-3 py-2 text-sm text-stone-950 disabled:opacity-40"
            onClick={() => addItem(category.id)}
          >
            Add item
          </button>
        </section>
      ))}
      <button
        type="button"
        data-testid="add-menu-category"
        disabled={categories.length >= maxMenuCategories}
        className="rounded-full bg-stone-100 px-3 py-2 text-sm text-stone-950 disabled:opacity-40"
        onClick={addCategory}
      >
        Add category
      </button>
      <p className="text-xs text-stone-500">{categories.length} categories · {items.length} of {maxMenuItems} items</p>
    </div>
  )
}
