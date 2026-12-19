import { useEffect, useRef, useState } from 'react'
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, List, ListOrdered, Underline } from 'lucide-react'
import type { TextAlign, TextFont, TextSize, Widget } from '../lib/types'
import { sanitizeTextHtml, textFonts, textSizes, widgetTextAlign, widgetTextColor, widgetTextFont, widgetTextHtml, widgetTextSize, widgetTextSizeClass } from '../lib/text'

const textColorPresets = ['#1c1917', '#fafaf9', '#c2410c', '#b91c1c', '#1d4ed8', '#15803d']

const idleMarks = { bold: false, italic: false, underline: false, ul: false, ol: false }

export function TextEditor({
  widget,
  onChange,
}: {
  widget: Widget
  onChange: (config: Widget['config']) => void
}) {
  const editorRef = useRef<HTMLDivElement>(null)
  const html = widgetTextHtml(widget)
  const color = widgetTextColor(widget)
  const [marks, setMarks] = useState(idleMarks)

  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    if (document.activeElement === editor) return
    if (editor.innerHTML !== html) editor.innerHTML = html
  }, [html, widget.id])

  useEffect(() => {
    function refreshMarks() {
      const editor = editorRef.current
      const selection = document.getSelection()
      if (!editor || !selection || selection.rangeCount === 0 || !editor.contains(selection.anchorNode)) {
        setMarks(idleMarks)
        return
      }
      setMarks({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
      })
    }
    document.addEventListener('selectionchange', refreshMarks)
    return () => document.removeEventListener('selectionchange', refreshMarks)
  }, [])

  function update(patch: Partial<Widget['config']>) {
    onChange({ ...widget.config, ...patch })
  }

  function saveHtml() {
    const next = sanitizeTextHtml(editorRef.current?.innerHTML ?? '')
    if (next !== html) update({ textHtml: next })
  }

  function format(command: string) {
    const editor = editorRef.current
    if (!editor) return
    editor.focus()
    document.execCommand(command)
    saveHtml()
    setMarks({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      ul: document.queryCommandState('insertUnorderedList'),
      ol: document.queryCommandState('insertOrderedList'),
    })
  }

  function markClass(active: boolean) {
    return `grid size-11 place-items-center rounded-full ${active ? 'bg-stone-100 text-stone-950' : 'bg-stone-950 text-stone-100'}`
  }

  return (
    <div className="grid gap-3" data-testid="text-editor">
      <label className="block text-sm text-stone-300">
        Font
        <select
          value={widgetTextFont(widget)}
          data-testid="text-font"
          onChange={(event) => update({ textFont: event.target.value as TextFont })}
          className="mt-2 w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50"
        >
          {textFonts.map((font) => (
            <option key={font.id} value={font.id} style={{ fontFamily: font.family }}>
              {font.label}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="grid gap-2">
        <legend className="text-sm text-stone-300">Size</legend>
        <div className="flex flex-wrap gap-2">
          {textSizes.map((size) => (
            <button
              key={size.id}
              type="button"
              data-testid={`text-size-${size.id}`}
              aria-pressed={widgetTextSize(widget) === size.id}
              className={`rounded-full px-3 py-2 text-sm ${widgetTextSize(widget) === size.id ? 'bg-stone-100 text-stone-950' : 'bg-stone-950 text-stone-200'}`}
              onClick={() => update({ textSize: size.id as TextSize })}
            >
              {size.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="text-sm text-stone-300">Color</legend>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="text-color-default"
            aria-pressed={!color}
            className={`rounded-full px-3 py-2 text-sm ${!color ? 'bg-stone-100 text-stone-950' : 'bg-stone-950 text-stone-200'}`}
            onClick={() => update({ color: '' })}
          >
            Default
          </button>
          {textColorPresets.map((preset) => (
            <button
              key={preset}
              type="button"
              aria-label={`Text color ${preset}`}
              data-testid={`text-color-${preset.slice(1)}`}
              aria-pressed={color === preset}
              className={`size-11 rounded-full border ${color === preset ? 'border-stone-100' : 'border-stone-700'}`}
              style={{ background: preset }}
              onClick={() => update({ color: preset })}
            />
          ))}
          <label className="flex items-center gap-2 text-sm text-stone-300">
            Custom
            <input
              type="color"
              aria-label="Custom text color"
              data-testid="text-color"
              value={color || '#1c1917'}
              onChange={(event) => update({ color: event.target.value })}
              className="size-11 cursor-pointer rounded-full bg-transparent"
            />
          </label>
        </div>
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="text-sm text-stone-300">Formatting</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-label="Bold" aria-pressed={marks.bold} data-testid="text-bold" className={markClass(marks.bold)} onMouseDown={(event) => event.preventDefault()} onClick={() => format('bold')}>
            <Bold size={16} />
          </button>
          <button type="button" aria-label="Italic" aria-pressed={marks.italic} data-testid="text-italic" className={markClass(marks.italic)} onMouseDown={(event) => event.preventDefault()} onClick={() => format('italic')}>
            <Italic size={16} />
          </button>
          <button type="button" aria-label="Underline" aria-pressed={marks.underline} data-testid="text-underline" className={markClass(marks.underline)} onMouseDown={(event) => event.preventDefault()} onClick={() => format('underline')}>
            <Underline size={16} />
          </button>
          <button type="button" aria-label="Bulleted list" aria-pressed={marks.ul} data-testid="text-ul" className={markClass(marks.ul)} onMouseDown={(event) => event.preventDefault()} onClick={() => format('insertUnorderedList')}>
            <List size={16} />
          </button>
          <button type="button" aria-label="Numbered list" aria-pressed={marks.ol} data-testid="text-ol" className={markClass(marks.ol)} onMouseDown={(event) => event.preventDefault()} onClick={() => format('insertOrderedList')}>
            <ListOrdered size={16} />
          </button>
          {([
            ['left', 'Align left', AlignLeft, 'text-align-left'],
            ['center', 'Align center', AlignCenter, 'text-align-center'],
            ['right', 'Align right', AlignRight, 'text-align-right'],
          ] as const).map(([value, label, Icon, testId]) => (
            <button
              key={value}
              type="button"
              aria-label={label}
              aria-pressed={widgetTextAlign(widget) === value}
              data-testid={testId}
              className={`grid size-11 place-items-center rounded-full ${widgetTextAlign(widget) === value ? 'bg-stone-100 text-stone-950' : 'bg-stone-950 text-stone-100'}`}
              onClick={() => update({ textAlign: value as TextAlign })}
            >
              <Icon size={16} />
            </button>
          ))}
        </div>
      </fieldset>
      <div
        ref={editorRef}
        contentEditable
        role="textbox"
        aria-label="Text"
        data-testid="text-html"
        className={`text-block min-h-32 rounded-2xl px-4 py-3 outline-none ${color ? 'bg-stone-100' : 'bg-stone-950 text-stone-50'} ${widgetTextSizeClass(widget)}`}
        style={{ fontFamily: textFonts.find((font) => font.id === widgetTextFont(widget))?.family, textAlign: widgetTextAlign(widget), color: color || undefined }}
        onInput={saveHtml}
        onBlur={saveHtml}
        onKeyUp={() => {
          const selection = document.getSelection()
          if (!editorRef.current || !selection || !editorRef.current.contains(selection.anchorNode)) return
          setMarks({
            bold: document.queryCommandState('bold'),
            italic: document.queryCommandState('italic'),
            underline: document.queryCommandState('underline'),
            ul: document.queryCommandState('insertUnorderedList'),
            ol: document.queryCommandState('insertOrderedList'),
          })
        }}
        onMouseUp={() => {
          const selection = document.getSelection()
          if (!editorRef.current || !selection || !editorRef.current.contains(selection.anchorNode)) return
          setMarks({
            bold: document.queryCommandState('bold'),
            italic: document.queryCommandState('italic'),
            underline: document.queryCommandState('underline'),
            ul: document.queryCommandState('insertUnorderedList'),
            ol: document.queryCommandState('insertOrderedList'),
          })
        }}
      />
    </div>
  )
}
