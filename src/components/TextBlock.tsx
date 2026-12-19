import type { Widget } from '../lib/types'
import { widgetTextAlign, widgetTextColor, widgetTextFontFamily, widgetTextHtml, widgetTextSizeClass } from '../lib/text'

export function TextBlock({ widget }: { widget: Widget }) {
  const html = widgetTextHtml(widget)
  const color = widgetTextColor(widget)
  if (!html) return null

  return (
    <div
      className={`text-block leading-relaxed ${widgetTextSizeClass(widget)}`}
      style={{ fontFamily: widgetTextFontFamily(widget), textAlign: widgetTextAlign(widget), color: color || undefined }}
      data-testid="text-block"
      data-font={widget.config.textFont ?? 'outfit'}
      data-size={widget.config.textSize ?? 'md'}
      data-align={widgetTextAlign(widget)}
      data-color={color || 'default'}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
