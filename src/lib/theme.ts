import type { Theme } from './types'

export const defaultTheme: Theme = {
  backgroundColor: '#f3eee4',
  backgroundImageUrl: '',
  accentColor: '#c2410c',
  textColor: '#1c1917',
  widgetColor: '#fffdf8',
}

export function normalizeTheme(value: Partial<Theme> | undefined): Theme {
  return {
    backgroundColor: value?.backgroundColor || defaultTheme.backgroundColor,
    backgroundImageUrl: value?.backgroundImageUrl || '',
    accentColor: value?.accentColor || defaultTheme.accentColor,
    textColor: value?.textColor || defaultTheme.textColor,
    widgetColor: value?.widgetColor || defaultTheme.widgetColor,
  }
}
