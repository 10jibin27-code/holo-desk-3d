const { chromium } = require('/workspace/.tools/pw/node_modules/playwright-core')
const { spawn } = require('child_process')
const path = require('path')

const PORT = Number(process.env.HOLO_PORT || 4198)
const BASE = `http://127.0.0.1:${PORT}`
const NODE_BIN = '/workspace/.tools/node-v22.14.0-linux-x64/bin'
const LIB = [
  '/workspace/.local/chromelibs/usr/lib/x86_64-linux-gnu',
  '/workspace/.local/chromelibs/lib/x86_64-linux-gnu',
  '/workspace/.local/lib',
  '/workspace/.tools/chromium/sysroot_extract/usr/lib/x86_64-linux-gnu',
].join(':')
const CHROME =
  '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  const tag = process.argv[2] || 'a'
  const server = spawn(`${NODE_BIN}/npm`, ['run', 'preview', '--', '--port', String(PORT), '--host', '127.0.0.1'], {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, PATH: `${NODE_BIN}:${process.env.PATH}` },
    stdio: 'ignore',
  })
  try {
    for (let i = 0; i < 60; i += 1) {
      try {
        if ((await fetch(`${BASE}/`)).ok) break
      } catch {}
      await sleep(400)
    }
    const browser = await chromium.launch({
      executablePath: CHROME,
      env: { ...process.env, LD_LIBRARY_PATH: LIB },
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-color-profile=srgb', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
    })
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })
    const page = await desktop.newPage()
    page.on('pageerror', (e) => console.log('[pageerror]', e.message))
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    await sleep(2500)
    await page.screenshot({ path: `/workspace/tmp/${tag}-desktop.png` })
    await desktop.close()

    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    const mPage = await mobile.newPage()
    await mPage.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    await sleep(2500)
    await mPage.screenshot({ path: `/workspace/tmp/${tag}-mobile.png` })
    await mobile.close()
    await browser.close()
  } finally {
    server.kill()
  }
})()
