import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { CONTACT_EMAIL, SITE_NAME, SITE_TAGLINE } from '../lib/constants'
import { hideAutoAds } from '../lib/demoAds'
import { deskStore } from '../lib/store'
import { useDeskState } from '../lib/useDesk'
import type { GestureStatus } from '../lib/types'

/** 상단 손짓 버튼 라벨 — 카메라가 없으면 '켜짐'이 아니라 '가상 손 모드'로 보여 준다. */
function gestureButton(state: { gestureMode: boolean; gestureStatus: GestureStatus }): {
  label: string
  tone: 'on' | 'virtual' | 'warn' | 'off'
} {
  if (!state.gestureMode) return { label: '🖐️ 손짓 모드', tone: 'off' }
  switch (state.gestureStatus) {
    case 'running':
      return { label: '🖐️ 손짓 켜짐', tone: 'on' }
    case 'virtual':
    case 'no-camera':
      return { label: '🖐️ 가상 손 모드', tone: 'virtual' }
    case 'permission-denied':
      return { label: '🖐️ 카메라 권한 거부', tone: 'warn' }
    case 'error':
      return { label: '🖐️ 카메라 오류', tone: 'warn' }
    default:
      return { label: '🖐️ 카메라 연결 중', tone: 'virtual' }
  }
}

const GESTURE_TONE: Record<'on' | 'virtual' | 'warn' | 'off', string> = {
  on: 'border-mint/45 bg-mint/12 text-mint',
  virtual: 'border-holo/40 bg-holo/12 text-holo',
  warn: 'border-amber/45 bg-amber/10 text-amber',
  off: 'border-holo/30 bg-holo/10 text-holo hover:bg-holo/15',
}

/** 완료 같은 짧은 결과를 토스트로 보여 준다. */
function ActionToast() {
  const state = useDeskState()
  const [toast, setToast] = useState<{ key: number; text: string } | null>(null)

  useEffect(() => {
    const action = state.lastAction
    if (action.startsWith('완료: ')) {
      setToast({ key: Date.now(), text: `✅ '${action.slice(4)}' 완료 — 다음 카드로` })
    } else if (action.startsWith('완료 취소: ')) {
      setToast({ key: Date.now(), text: `↩ '${action.slice(7)}' 완료를 되돌렸어요` })
    }
  }, [state.lastAction])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  if (!toast) return null
  return (
    <div
      key={toast.key}
      role="status"
      aria-live="polite"
      data-testid="action-toast"
      className="fixed bottom-5 left-1/2 z-[70] w-max max-w-[90vw] -translate-x-1/2 truncate rounded-full border border-holo/35 bg-void/90 px-4 py-2 text-[11.5px] font-bold text-holo shadow-2xl backdrop-blur"
    >
      {toast.text}
    </div>
  )
}

function Header() {
  const state = useDeskState()
  const dispatch = deskStore.dispatch
  const gesture = gestureButton(state)
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-void/70 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-[1180px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5" aria-label={`${SITE_NAME} 홈`}>
          <span className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-xl border border-holo/30 bg-holo/10">
            <span className="absolute inset-x-1 bottom-1 h-px bg-holo/40" />
            <span className="text-[16px]">🖐️</span>
          </span>
          <span className="leading-tight">
            <span className="block text-[14px] font-black tracking-tight text-cream">HOLO DESK 3D</span>
            <span className="hidden text-[9.5px] font-bold uppercase tracking-[0.2em] text-mist/70 sm:block">
              GESTURE WORKSPACE
            </span>
          </span>
        </Link>

        <nav className="flex items-center gap-1.5">
          <Link
            to="/about"
            className="hidden rounded-full px-3 py-2 text-[12px] font-bold text-cream/60 transition hover:text-cream sm:block"
          >
            소개
          </Link>
          <Link
            to="/privacy"
            className="hidden rounded-full px-3 py-2 text-[12px] font-bold text-cream/60 transition hover:text-cream sm:block"
          >
            개인정보
          </Link>
          <button
            type="button"
            onClick={() => dispatch({ type: 'setGestureMode', on: !state.gestureMode })}
            className={`hidden rounded-full border px-3.5 py-2 text-[12px] font-black transition sm:inline-flex ${GESTURE_TONE[gesture.tone]}`}
            aria-pressed={state.gestureMode}
            data-testid="header-gesture"
          >
            {gesture.label}
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'setDemo', demo: true })}
            className="rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-2 text-[12px] font-bold text-cream/85 transition hover:border-white/25"
            data-testid="header-demo"
          >
            ▶ 시연
          </button>
        </nav>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="mt-12 border-t border-white/[0.07] px-4 pb-10 pt-8 sm:px-6">
      <div className="mx-auto w-full max-w-[1180px]">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[0.05] text-[15px]">
                🖐️
              </span>
              <div>
                <p className="text-[13px] font-black text-cream">{SITE_NAME}</p>
                <p className="text-[11px] text-dim">{SITE_TAGLINE}</p>
              </div>
            </div>
            <nav className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[12px] text-cream/55">
              <Link className="hover:text-holo" to="/about">
                서비스 소개
              </Link>
              <Link className="hover:text-holo" to="/privacy">
                개인정보처리방침
              </Link>
              <Link className="hover:text-holo" to="/terms">
                이용약관
              </Link>
              <a className="hover:text-holo" href={`mailto:${CONTACT_EMAIL}`}>
                문의 {CONTACT_EMAIL}
              </a>
              <a
                className="hover:text-holo"
                href="https://hub.trendtopichub.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                무료 웹앱 전체 ↗
              </a>
            </nav>
          </div>
          <p className="max-w-[430px] text-[11px] leading-relaxed text-cream/30">
            손 인식은 브라우저 안에서만 처리되고 카메라 영상은 전송되지 않습니다. 음성 인식은
            브라우저(Chrome)의 Web Speech 기능을 사용하며, 해당 기능은 오디오를 구글 서버에서
            처리합니다. 마이크는 ‘누르고 말하기’ 동안만 켜집니다. 이 앱은 생산성 도구이며 의료·법률
            조언이 아닙니다.
          </p>
        </div>
        <p className="mt-6 text-[11px] text-cream/25">
          © {new Date().getFullYear()} 트렌드토픽허브 · {SITE_NAME}. All rights reserved.
        </p>
      </div>
    </footer>
  )
}

export default function Layout() {
  const { pathname } = useLocation()
  const state = useDeskState()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    document.body.style.overflow = state.demoMode ? 'hidden' : ''
    const root = document.documentElement
    root.classList.toggle('holo-demo', state.demoMode)
    return () => {
      document.body.style.overflow = ''
      root.classList.remove('holo-demo')
    }
  }, [state.demoMode])

  // 시연 중에는 Auto ads(좌우 레일·앵커)가 HUD를 가리지 않도록 숨기고, 닫으면 되돌린다.
  useEffect(() => {
    if (!state.demoMode) return
    const restore = hideAutoAds()
    return restore
  }, [state.demoMode])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && deskStore.getState().demoMode) {
        deskStore.dispatch({ type: 'setDemo', demo: false })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      {!state.demoMode && <Header />}
      <main className="flex-1">
        <Outlet />
      </main>
      {!state.demoMode && <Footer />}
      {!state.demoMode && <ActionToast />}
    </div>
  )
}
