const { chromium } = require('/workspace/.tools/pw/node_modules/playwright-core')
const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

const PORT = Number(process.env.HOLO_PORT || 4230)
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
  // public/og.html을 dist에 복사해 두고 빌드 결과 위에서 캡처한다
  fs.copyFileSync(path.resolve(__dirname, 'og.html'), path.resolve(__dirname, '../dist/_og.html'))
  const server = spawn(
    `${NODE_BIN}/npm`,
    ['run', 'preview', '--', '--port', String(PORT), '--host', '127.0.0.1'],
    {
      cwd: path.resolve(__dirname, '..'),
      env: { ...process.env, PATH: `${NODE_BIN}:${process.env.PATH}` },
      stdio: 'ignore',
    },
  )
  try {
    for (let i = 0; i < 60; i += 1) {
      try {
        if ((await fetch(`http://127.0.0.1:${PORT}/_og.html`)).ok) break
      } catch {
        /* retry */
      }
      await sleep(400)
    }
    const browser = await chromium.launch({
      executablePath: CHROME,
      env: { ...process.env, LD_LIBRARY_PATH: LIB },
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-color-profile=srgb'],
    })
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
    await page.goto(`http://127.0.0.1:${PORT}/_og.html`, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    await sleep(600)
    await page.screenshot({ path: path.resolve(__dirname, '../public/og-cover.png') })
    await browser.close()
    console.log('og-cover.png written')
  } finally {
    server.kill()
    fs.rmSync(path.resolve(__dirname, '../dist/_og.html'), { force: true })
  }
})()
