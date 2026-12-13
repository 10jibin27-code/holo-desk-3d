/**
 * 시연 HUD용 광고 가드.
 *
 * Auto ads는 <html> 바로 아래에 좌우 200×600 레일 광고를 `position: fixed !important;
 * z-index: 2147483647 !important`로 붙인다. HUD(z-60)보다 위에 있어 15초 시연 화면을
 * 가린다. 이 요소들은 인라인 스타일에 `display: block !important`를 직접 박아 두므로
 * 스타일시트의 !important로는 이길 수 없다. 그래서 같은 인라인 선언을 직접 바꿔
 * 숨기고, 시연을 닫으면 원래 값으로 되돌린다.
 *
 * (index.css의 html.holo-demo 규칙은 인라인 !important가 없는 광고 자리용 보조 장치다.)
 */
const AD_SELECTOR = [
  'ins.adsbygoogle',
  'ins.adsbygoogle-noablate',
  '.adsbygoogle-noablate',
  'iframe[id^="aswift"]',
  'iframe[id^="google_ads_iframe"]',
  '[data-anchor-status]',
].join(',')

interface SavedDisplay {
  display: string
  priority: string
}

/** 지금 화면의 자동 광고를 숨기고, 원상복구 함수를 돌려준다. */
export function hideAutoAds(): () => void {
  const saved = new Map<HTMLElement, SavedDisplay>()
  let stopped = false

  const pass = () => {
    if (stopped) return
    document.querySelectorAll<HTMLElement>(AD_SELECTOR).forEach((el) => {
      if (!saved.has(el)) {
        saved.set(el, {
          display: el.style.getPropertyValue('display'),
          priority: el.style.getPropertyPriority('display'),
        })
      }
      if (el.style.getPropertyValue('display') !== 'none') {
        el.style.setProperty('display', 'none', 'important')
      }
    })
  }

  pass()
  // 광고 스크립트가 시연 중에도 새 자리를 넣거나 다시 보여 줄 수 있어 잠깐씩 다시 훑는다.
  const timer = window.setInterval(pass, 600)

  return () => {
    stopped = true
    window.clearInterval(timer)
    for (const [el, previous] of saved) {
      if (previous.display) el.style.setProperty('display', previous.display, previous.priority)
      else el.style.removeProperty('display')
    }
    saved.clear()
  }
}
