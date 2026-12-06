const { chromium } = require('/workspace/.tools/pw/node_modules/playwright-core')
const { spawn } = require('child_process')
const NODE_BIN='/workspace/.tools/node-v22.14.0-linux-x64/bin'
const LIB=['/workspace/.local/chromelibs/usr/lib/x86_64-linux-gnu','/workspace/.local/chromelibs/lib/x86_64-linux-gnu','/workspace/.local/lib','/workspace/.tools/chromium/sysroot_extract/usr/lib/x86_64-linux-gnu'].join(':')
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms))
;(async()=>{
const server=spawn(`${NODE_BIN}/npm`,['run','preview','--','--port','4260','--host','127.0.0.1'],{cwd:'/workspace/projects/holo-desk-3d',env:{...process.env,PATH:`${NODE_BIN}:${process.env.PATH}`},stdio:'ignore'})
for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4260/')).ok)break}catch{}await sleep(300)}
const browser=await chromium.launch({executablePath:'/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',env:{...process.env,LD_LIBRARY_PATH:LIB},args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=swiftshader','--enable-unsafe-swiftshader','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/workspace/tmp/handtest/palm.y4m']})
const ctx=await browser.newContext({viewport:{width:1280,height:900},permissions:['camera']})
const page=await ctx.newPage()
const errors=[]
page.on('console',m=>{ if(m.type()==='error') errors.push(m.text().slice(0,200)) })
page.on('pageerror',e=>errors.push('PAGEERROR '+e.message.slice(0,200)))
await page.goto('http://127.0.0.1:4260/',{waitUntil:'networkidle'})
await sleep(1200)
await page.locator('[data-testid="gesture-panel"]').scrollIntoViewIfNeeded()
await page.locator('[data-testid="gesture-enable"]').click()
const t0=Date.now()
let status=''
while(Date.now()-t0<60000){
  status = await page.locator('[data-testid="gesture-status"]').innerText()
  if(/손을 읽고|손을 화면 안에|가상 손|거부|찾지/.test(status)) break
  await sleep(700)
}
console.log('status after start:', status.replace(/\n/g,' / '))
const timerBefore = await page.locator('[data-testid="stage-timer"]').innerText()
await sleep(4000)
const status2 = await page.locator('[data-testid="gesture-status"]').innerText()
const timerAfter = await page.locator('[data-testid="stage-timer"]').innerText()
console.log('status after 4s:', status2.replace(/\n/g,' / '))
console.log('timer:', timerBefore, '→', timerAfter)
await page.locator('[data-testid="gesture-panel"]').screenshot({path:'/workspace/projects/holo-desk-3d/screenshots/hand-e2e-panel.png'})
await page.screenshot({path:'/workspace/projects/holo-desk-3d/screenshots/hand-e2e-page.png'})
console.log('errors:', errors.length?errors:'none')
await browser.close(); server.kill()
})()
