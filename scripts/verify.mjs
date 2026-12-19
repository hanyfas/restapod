import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'

const pixel = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)
mkdirSync('tmp', { recursive: true })
writeFileSync('tmp/pixel.png', pixel)

const browser = await chromium.launch({
  headless: true,
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--disable-features=WebRtcHideLocalIpsWithMdns',
  ],
})

const ownerContext = await browser.newContext({ permissions: ['microphone', 'camera'] })
const callerContext = await browser.newContext({ permissions: ['microphone', 'camera'] })
const owner = await ownerContext.newPage()
const caller = await callerContext.newPage()

function watch(page, label) {
  page.on('pageerror', (error) => console.log(label, 'pageerror', error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(label, 'console', message.text())
  })
}
watch(owner, 'owner')
watch(caller, 'caller')

try {
const email = `owner-${Date.now()}@example.com`
await owner.goto('http://127.0.0.1:5173/')
await owner.getByTestId('auth-name').fill('Hanif')
await owner.getByTestId('auth-email').fill(email)
await owner.getByTestId('auth-password').fill('secret12')
await owner.getByTestId('auth-submit').click()
await owner.getByTestId('dashboard').waitFor({ timeout: 20000 })
await owner.screenshot({ path: 'tmp/dashboard.png', fullPage: true })

await owner.getByTestId('open-editor').click()
await owner.getByTestId('page-title').fill('Studio door')
await owner.getByTestId('page-greeting').fill('Knock, call, or leave a note.')
await owner.getByTestId('theme-accent').fill('#0f766e')
await owner.getByTestId('background-file').setInputFiles('tmp/pixel.png')
await owner.getByRole('button', { name: 'Remove background picture' }).waitFor({ timeout: 15000 })
await owner.getByTestId('avatar-file').setInputFiles('tmp/pixel.png')
await owner.locator('img').first().waitFor()
await owner.getByTestId('add-whatsapp').click()
await owner.getByTestId('whatsapp-phone').fill('971501234567')
await owner.getByTestId('whatsapp-prefill').fill('Hello from the gate')
await owner.getByTestId('add-cloud_command').click()
await owner.getByTestId('widget-label').fill('Open door')
await owner.getByTestId('command-key').fill('open_door')
await owner.getByRole('button', { name: 'Move up Open door' }).click()
await owner.screenshot({ path: 'tmp/editor.png', fullPage: true })
await owner.getByTestId('save-page').click()
await owner.getByTestId('save-status').waitFor({ timeout: 15000 })

await owner.getByRole('link', { name: 'Home' }).click()
const url = (await owner.getByTestId('public-url').innerText()).trim()
const pageId = await owner.getByTestId('dashboard').getAttribute('data-page-id')
const qrBox = await owner.getByTestId('qr-canvas').boundingBox()
if (!qrBox || qrBox.width < 100) throw new Error('QR code did not render')

await caller.setViewportSize({ width: 390, height: 844 })
await caller.goto(url)
await caller.getByTestId('public-page').waitFor()
await caller.getByRole('heading', { name: 'Studio door' }).waitFor()
await caller.getByTestId('presence-pill').getByText('Online').waitFor({ timeout: 20000 })
const accent = await caller.getByTestId('widget-audio_call').locator('span').first().evaluate((element) => getComputedStyle(element).backgroundColor)
if (accent !== 'rgb(15, 118, 110)') throw new Error(`Unexpected accent ${accent}`)
const labels = await caller.locator('[data-testid^="widget-"]').allTextContents()
if (labels.at(-1)?.trim() !== 'WhatsApp' || !labels.some((label) => label.includes('Open door'))) {
  throw new Error(`Widget order ${labels.join(' | ')}`)
}
const whatsApp = await caller.getByRole('link', { name: 'WhatsApp' }).getAttribute('href')
if (!whatsApp?.includes('https://wa.me/971501234567?text=Hello%20from%20the%20gate')) {
  throw new Error(`WhatsApp link ${whatsApp}`)
}
await caller.screenshot({ path: 'tmp/public.png', fullPage: true })

await caller.getByTestId('caller-name').fill('Sam')
await caller.getByRole('button', { name: 'Leave a message' }).click()
await caller.getByTestId('composer-text').fill('I am at the door')
await caller.getByTestId('composer-send').click()
await caller.getByTestId('page-notice').getByText('Message sent.').waitFor()

await caller.getByRole('button', { name: 'Send a photo' }).click()
await caller.getByTestId('media-file').setInputFiles('tmp/pixel.png')
await caller.getByTestId('composer-send').click()
await caller.getByTestId('page-notice').getByText('Photo sent.').waitFor({ timeout: 15000 })

await caller.getByRole('button', { name: 'Open door' }).click()
await caller.getByTestId('command-confirm').click()
await caller.getByTestId('page-notice').getByText('Command sent.').waitFor()

await caller.getByRole('button', { name: 'Audio call' }).click()
await owner.getByTestId('call-answer').waitFor({ timeout: 15000 })
await owner.screenshot({ path: 'tmp/incoming.png' })
await owner.getByTestId('call-answer').click()
await owner.getByTestId('call-phase').getByText('Connected').waitFor({ timeout: 20000 })
await caller.getByTestId('call-phase').getByText('Connected').waitFor({ timeout: 20000 })
await owner.screenshot({ path: 'tmp/call.png' })
await owner.getByTestId('call-hangup').click()
await owner.getByTestId('call-phase').getByText('Call ended').waitFor()

await owner.goto('http://127.0.0.1:5173/app/inbox')
await owner.getByText('I am at the door').waitFor()
await owner.getByText('Command sent: open_door').waitFor()
await owner.getByText('Audio call ended').waitFor()
await owner.locator('img').first().waitFor()
await owner.screenshot({ path: 'tmp/inbox.png', fullPage: true })

const signIn = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password: 'secret12', returnSecureToken: true }),
})
const { idToken } = await signIn.json()
const response = await fetch(`http://127.0.0.1:8080/v1/projects/demo-restapod/databases/(default)/documents/pages/${pageId}/commands`, {
  headers: { Authorization: `Bearer ${idToken}` },
})
const payload = await response.json()
const serialized = JSON.stringify(payload)
if (!serialized.includes('open_door') || !serialized.includes('pending')) {
  throw new Error(`Missing pending command ${serialized}`)
}

console.log(`verified ${url}`)
} catch (error) {
  await owner.screenshot({ path: 'tmp/failure-owner.png', fullPage: true }).catch(() => {})
  await caller.screenshot({ path: 'tmp/failure-caller.png', fullPage: true }).catch(() => {})
  console.log('owner url', owner.url())
  console.log('owner text', (await owner.locator('body').innerText().catch(() => '')).slice(0, 1500))
  console.log('caller url', caller.url())
  console.log('caller text', (await caller.locator('body').innerText().catch(() => '')).slice(0, 1500))
  throw error
} finally {
  await browser.close()
}
