const { chromium } = require('/workspace/.tools/pw/node_modules/playwright-core')
const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

const PORT = Number(process.env.HOLO_PORT || 4191)
const BASE = `http://127.0.0.1:${PORT}`
const OUT = path.resolve(__dirname, '../screenshots')
fs.mkdirSync(OUT, { recursive: true })

const NODE_BIN = '/workspace/.tools/node-v22.14.0-linux-x64/bin'
const CHROME =
  '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
const LIB_PATH = [
  '/workspace/.local/chromelibs/usr/lib/x86_64-linux-gnu',
  '/workspace/.local/chromelibs/lib/x86_64-linux-gnu',
  '/workspace/.local/lib',
  '/workspace/.tools/chromium/sysroot_extract/usr/lib/x86_64-linux-gnu',
  '/workspace/.tools/chromium/sysroot_extract/lib/x86_64-linux-gnu',
].join(':')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** sticky 헤더에 가려지지 않도록 화면 중앙으로 스크롤한 뒤 클릭한다. */
async function centerClick(locator) {
  try {
    await locator.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await sleep(220)
    await locator.click({ timeout: 6000 })
    return
  } catch {
    /* 아래 폴백 */
  }
  // 레이아웃이 계속 움직이는 경우(내부 스크롤 목록 등)에는 이벤트를 직접 보낸다
  await locator.dispatchEvent('click')
  await sleep(150)
}

async function waitForServer(url, timeout = 30000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      /* retry */
    }
    await sleep(400)
  }
  throw new Error('preview server did not start')
}

async function runDesktop(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 300))
  })
  page.on('pageerror', (error) => errors.push(`PAGEERROR ${error.message.slice(0, 300)}`))

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT}/desktop-01-home.png`, fullPage: false })
  // 검수 중 sticky 헤더가 클릭을 가로채지 않도록 (스크린샷은 그대로)
  await page.addStyleTag({ content: 'header{position:relative !important}' })
  await sleep(2200)

  const webgl = await page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="holo-canvas"]')
    if (!canvas) return 'no-canvas'
    if (canvas.getContext('webgl2')) return 'webgl2'
    if (canvas.getContext('webgl')) return 'webgl'
    return 'no-context'
  })
  console.log('webgl:', webgl)

  // 3D 애니메이션 확인: 600ms 간격 캔버스 두 장이 달라야 한다
  const canvas = page.locator('[data-testid="holo-canvas"]')
  const shotA = await canvas.screenshot()
  await sleep(700)
  const shotB = await canvas.screenshot()
  console.log('canvas animating:', !shotA.equals(shotB), `${shotA.length} / ${shotB.length} bytes`)

  const activeBefore = await page.locator('[data-testid="active-task"]').textContent()
  await page.locator('[data-testid="holo-stage"] button[aria-label="다음 카드"]').click()
  await sleep(500)
  const activeAfter = await page.locator('[data-testid="active-task"]').textContent()
  console.log('next card:', activeBefore, '→', activeAfter)
  await page.screenshot({ path: `${OUT}/desktop-02-next-card.png` })

  await page.locator('[data-testid="holo-stage"]').press('Enter')
  await sleep(500)
  const expanded = await page.getByText('확대 보기').isVisible()
  console.log('expand visible:', expanded)
  await page.screenshot({ path: `${OUT}/desktop-03-expanded.png` })
  await page.keyboard.press('Escape')

  // 태스크 추가
  await page.locator('[data-testid="task-input"]').fill('쇼츠 15초 시연 녹화')
  await centerClick(page.locator('[data-testid="task-add"]'))
  await sleep(400)
  const listText = await page.locator('[data-testid="task-list"]').innerText()
  console.log('task added:', listText.includes('쇼츠 15초 시연 녹화'))

  // 완료 토글
  await centerClick(page.getByRole('button', { name: '쇼츠 15초 시연 녹화 완료' }))
  await sleep(400)
  const doneChip = await page.locator('[data-testid="task-board"] .chip').first().innerText()
  console.log('done chip:', doneChip)
  await page.screenshot({ path: `${OUT}/desktop-04-task-and-timer.png` })

  // 타이머
  await centerClick(page.locator('[data-testid="timer-toggle"]'))
  await sleep(2300)
  const timerText = await page.locator('[data-testid="timer-display"]').innerText()
  console.log('timer running:', timerText)
  await centerClick(page.locator('[data-testid="timer-reset"]'))

  // 사운드
  await centerClick(page.locator('[data-testid="sound-rain"]'))
  await sleep(700)
  const rainPressed = await page.locator('[data-testid="sound-rain"]').getAttribute('aria-pressed')
  console.log('rain pressed:', rainPressed)
  await page.locator('[data-testid="sound-volume"]').fill('70')
  await page.screenshot({ path: `${OUT}/desktop-05-sound-and-voice.png` })

  // 음성 텍스트 폴백
  const beforeVoice = await page.locator('[data-testid="task-list"]').innerText()
  await page.locator('[data-testid="voice-text-input"]').fill('할 일 추가 우주 정거장 점검')
  await centerClick(page.locator('[data-testid="voice-send"]'))
  await sleep(500)
  const afterVoice = await page.locator('[data-testid="task-list"]').innerText()
  console.log('voice add:', !beforeVoice.includes('우주 정거장 점검') && afterVoice.includes('우주 정거장 점검'))

  // 음성 예시: 다음
  const beforeCmd = await page.locator('[data-testid="active-task"]').textContent()
  await centerClick(page.getByRole('button', { name: '다음', exact: true }))
  await sleep(400)
  const afterCmd = await page.locator('[data-testid="active-task"]').textContent()
  console.log('voice next:', beforeCmd, '→', afterCmd)

  // 가상 손: 스와이프
  const beforeSim = await page.locator('[data-testid="active-task"]').textContent()
  await centerClick(page.locator('[data-testid="sim-swipeNext"]'))
  await sleep(2600)
  const afterSim = await page.locator('[data-testid="active-task"]').textContent()
  const simStatus = await page.locator('[data-testid="gesture-status"]').innerText()
  console.log('sim swipe:', beforeSim, '→', afterSim, '| status:', simStatus.replace(/\n/g, ' / '))
  await page.screenshot({ path: `${OUT}/desktop-06-sim-swipe.png` })

  // 가상 손: 핀치 → 확대
  await centerClick(page.locator('[data-testid="sim-pinchTap"]'))
  await sleep(2000)
  const simExpanded = await page.getByText('확대 보기').isVisible()
  console.log('sim pinch expand:', simExpanded)

  // 가상 손: 손바닥 → 타이머
  const timerBefore = await page.locator('[data-testid="stage-timer"]').innerText()
  const timerBeforePalm = await page.locator('[data-testid="stage-timer"]').innerText()
  await centerClick(page.locator('[data-testid="sim-palmHold"]'))
  await sleep(4500)
  const timerAfter = await page.locator('[data-testid="stage-timer"]').innerText()
  console.log('sim palm timer:', timerBeforePalm, '→', timerAfter)
  await page.screenshot({ path: `${OUT}/desktop-07-sim-palm.png` })

  await centerClick(page.locator('[data-testid="gesture-disable"]'))
  await sleep(300)

  // 시연 모드
  await page.locator('[data-testid="header-demo"]').click()
  await sleep(1400)
  const demoVisible = await page.locator('[data-testid="demo-hud"]').isVisible()
  console.log('demo hud:', demoVisible)
  await page.screenshot({ path: `${OUT}/desktop-08-demo-hud.png` })
  await page.locator('[data-testid="demo-exit"]').click()
  await sleep(500)

  // 법적 페이지
  await page.goto(`${BASE}/privacy`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT}/desktop-09-privacy.png` })
  await page.goto(`${BASE}/about`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT}/desktop-10-about.png` })

  console.log('desktop console errors:', errors.length ? errors : 'none')
  await context.close()
  return errors
}

async function runMobile(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 300))
  })
  page.on('pageerror', (error) => errors.push(`PAGEERROR ${error.message.slice(0, 300)}`))

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT}/mobile-01-home.png` })
  await page.addStyleTag({ content: 'header{position:relative !important}' })
  await sleep(2200)
  await page.screenshot({ path: `${OUT}/mobile-02-full.png`, fullPage: true })

  // 터치 드래그로 카드 넘기기
  const stage = page.locator('[data-testid="holo-stage"]')
  const box = await stage.boundingBox()
  if (box) {
    const y = box.y + box.height * 0.55
    await page.touchscreen.tap(box.x + box.width * 0.5, y)
    await sleep(200)
    await page.mouse.move(box.x + box.width * 0.72, y)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.3, y, { steps: 12 })
    await page.mouse.up()
    await sleep(600)
  }
  const active = await page.locator('[data-testid="active-task"]').textContent()
  console.log('mobile drag active:', active)
  await page.screenshot({ path: `${OUT}/mobile-03-after-drag.png` })

  // 패널까지 스크롤
  await page.locator('[data-testid="task-board"]').scrollIntoViewIfNeeded()
  await sleep(400)
  await page.screenshot({ path: `${OUT}/mobile-04-panels.png` })

  await page.locator('[data-testid="task-input"]').fill('모바일 카드 추가')
  await centerClick(page.locator('[data-testid="task-add"]'))
  await sleep(400)
  await centerClick(page.locator('[data-testid="timer-toggle"]'))
  await sleep(1200)
  await page.screenshot({ path: `${OUT}/mobile-05-tasks-timer.png` })

  // 시연 HUD 9:16
  await page.locator('[data-testid="header-demo"]').click()
  await sleep(1500)
  await page.screenshot({ path: `${OUT}/mobile-06-demo-9x16.png` })
  await page.locator('[data-testid="demo-exit"]').click()

  console.log('mobile console errors:', errors.length ? errors : 'none')
  await context.close()
  return errors
}

async function runCamera(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    permissions: ['camera'],
    locale: 'ko-KR',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 300))
  })
  page.on('pageerror', (error) => errors.push(`PAGEERROR ${error.message.slice(0, 300)}`))
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await sleep(1200)
  await page.locator('[data-testid="gesture-panel"]').scrollIntoViewIfNeeded()
  await centerClick(page.locator('[data-testid="gesture-enable"]'))
  const started = Date.now()
  let status = ''
  while (Date.now() - started < 45000) {
    status = (await page.locator('[data-testid="gesture-status"]').innerText()) || ''
    if (/손을 화면 안에|손을 읽고|가상 손/.test(status)) break
    await sleep(800)
  }
  const videoState = await page.evaluate(() => {
    const video = document.querySelector('[data-testid="gesture-panel"] video')
    if (!video) return 'no-video'
    return {
      hasStream: !!video.srcObject,
      readyState: video.readyState,
      width: video.videoWidth,
      height: video.videoHeight,
    }
  })
  console.log('camera status:', status, '| video:', videoState)
  await page.screenshot({ path: `${OUT}/desktop-11-camera.png` })
  console.log('camera console errors:', errors.length ? errors : 'none')
  await context.close()
  return errors
}

;(async () => {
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
    await waitForServer(`${BASE}/`)
    const indexHtml = await (await fetch(`${BASE}/`)).text()
    const distIndex = fs.readFileSync(path.resolve(__dirname, '../dist/index.html'), 'utf8')
    const asset = (distIndex.match(/assets\/index-[^"]+\.js/) || [])[0]
    console.log('serving asset:', asset, '| fresh:', !asset || indexHtml.includes(asset))
    const browser = await chromium.launch({
      executablePath: CHROME,
      env: { ...process.env, LD_LIBRARY_PATH: LIB_PATH },
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--hide-scrollbars',
        '--force-color-profile=srgb',
        '--use-gl=swiftshader',
        '--enable-unsafe-swiftshader',
        '--use-fake-ui-for-media-stream',
        '--use-fake-device-for-media-stream',
      ],
    })
    const desktopErrors = await runDesktop(browser)
    const mobileErrors = await runMobile(browser)
    const cameraErrors = await runCamera(browser)
    await browser.close()
    const total = desktopErrors.length + mobileErrors.length + cameraErrors.length
    console.log(`TOTAL console errors: ${total}`)
    if (total) process.exitCode = 1
  } finally {
    server.kill()
  }
})()
