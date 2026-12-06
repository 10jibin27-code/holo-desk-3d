import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import AdSlot from '../components/AdSlot'
import DemoHud from '../components/DemoHud'
import GesturePanel from '../components/GesturePanel'
import HoloStage from '../components/HoloStage'
import SoundPanel from '../components/SoundPanel'
import TaskBoard from '../components/TaskBoard'
import TimerPanel from '../components/TimerPanel'
import VoicePanel from '../components/VoicePanel'
import { FAQ, SITE_NAME } from '../lib/constants'
import { deskStore } from '../lib/store'
import { useDeskState } from '../lib/useDesk'
import { VOICE_EXAMPLES } from '../lib/voice'

const GESTURES = [
  {
    emoji: '👆',
    title: '검지 스와이프',
    result: '카드 넘기기',
    detail: '검지를 펴고 손 전체를 좌우로 빠르게(0.9폭/초 이상) 움직입니다.',
  },
  {
    emoji: '🤏',
    title: '핀치 (짧게)',
    result: '카드 확대 / 축소',
    detail: '엄지와 검지를 0.45초 안에 붙였다 떼면 선택 카드가 앞으로 나옵니다.',
  },
  {
    emoji: '🤏',
    title: '핀치 (1.1초 유지)',
    result: '완료 토글',
    detail: '집은 채로 1.1초 버티면 진행 링이 차고, 다 차면 카드가 완료됩니다.',
  },
  {
    emoji: '🖐️',
    title: '손바닥 펴기 1초',
    result: '포모도로 시작/일시정지',
    detail: '손을 다 펴고 1초 멈추면 타이머가 켜지거나 멈춥니다.',
  },
]

const SHORTCUTS = [
  ['← / →', '이전 · 다음 카드'],
  ['Enter', '카드 확대'],
  ['Space', '타이머 시작/일시정지'],
  ['Esc', '시연 모드 종료'],
]

export default function Home() {
  const state = useDeskState()
  const dispatch = deskStore.dispatch
  const demo = state.demoMode

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      const target = event.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        dispatch({ type: 'next' })
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        dispatch({ type: 'prev' })
      } else if (event.key === ' ') {
        event.preventDefault()
        dispatch({ type: 'toggleTimer' })
      } else if (event.key === 'Enter') {
        event.preventDefault()
        dispatch({ type: 'expand' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dispatch])

  return (
    <div className={demo ? '' : 'mx-auto w-full max-w-[1180px] px-4 pb-16 pt-5 sm:px-6'}>
      {!demo && (
        <section className="relative">
          <p className="inline-flex items-center gap-2 rounded-full border border-holo/25 bg-holo/8 px-3 py-1.5 text-[10.5px] font-black tracking-[0.16em] text-holo">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-holo" />
            GESTURE · VOICE · 3D
          </p>
          <h1 className="mt-2.5 max-w-[720px] text-[clamp(26px,4.6vw,44px)] font-black leading-[1.16] tracking-[-0.03em] text-cream sm:mt-3">
            허공에 손짓하면,{' '}
            <br className="hidden sm:block" />
            <span className="bg-gradient-to-r from-holo via-[#a9b7ff] to-magenta bg-clip-text text-transparent">
              카드가 넘어갑니다
            </span>
          </h1>
          <p className="mt-2.5 max-w-[600px] text-[12.5px] leading-relaxed text-mist sm:mt-3 sm:text-[13.5px]">
            웹캠 손짓과 음성으로 3D 태스크 카드를 넘기고, 포모도로 타이머와 집중 사운드를 켜는
            미래형 작업실. 설치·로그인 없이 지금 이 브라우저에서 바로 움직이고, 카메라가 없어도
            마우스·터치·키보드로 100% 동작합니다.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-4">
            <button
              type="button"
              className="btn-primary"
              onClick={() => dispatch({ type: 'setGestureMode', on: true })}
              data-testid="hero-gesture"
            >
              🖐️ 손짓 모드 켜기
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => dispatch({ type: 'setDemo', demo: true })}
              data-testid="hero-demo"
            >
              ▶ 15초 시연 HUD
            </button>
            <span className="text-[11px] text-dim">카메라 권한은 버튼을 눌러야 요청합니다</span>
          </div>

          <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto sm:mt-4 sm:flex-wrap">
            <span className="chip shrink-0">💸 무료 · 로그인 없음</span>
            <span className="chip shrink-0">🔒 영상은 기기 안에서만</span>
            <span className="chip shrink-0">⚡ 서버 없이 브라우저 실행</span>
            <span className="chip shrink-0">🎧 사운드 자체 합성</span>
          </div>
        </section>
      )}

      <div className={demo ? 'fixed inset-0 z-50' : 'mt-4'}>
        <HoloStage state={state} dispatch={dispatch} fullscreen={demo} />
      </div>

      {demo && <DemoHud />}

      {!demo && (
        <>
          <div className="mt-3 grid gap-3 lg:grid-cols-3">
            <TaskBoard state={state} dispatch={dispatch} />
            <TimerPanel state={state} dispatch={dispatch} />
            <SoundPanel state={state} dispatch={dispatch} />
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <GesturePanel state={state} dispatch={dispatch} />
            <VoicePanel state={state} dispatch={dispatch} />
          </div>

          <div className="mt-4">
            <AdSlot />
          </div>

          <section className="mt-10" id="guide">
            <p className="label-xs">WORKFLOW</p>
            <h2 className="mt-1.5 text-[clamp(21px,2.6vw,27px)] font-black text-cream">
              마우스 없이 15초 안에 끝내는 법
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                {
                  n: '01',
                  title: '오늘의 카드를 3D로 띄운다',
                  body: '카드 보드에 할 일을 추가하면 3D 홀로그램 카드로 떠오릅니다. 태그(딥워크·아이디어·빌드)로 색이 정해집니다.',
                },
                {
                  n: '02',
                  title: '손짓 또는 음성으로 고른다',
                  body: '“다음”, “할 일 추가 우주 정거장 점검”처럼 말하거나 검지 스와이프로 카드를 넘깁니다. 핀치로 확대합니다.',
                },
                {
                  n: '03',
                  title: '집중 사운드로 25분을 산다',
                  body: '손바닥 1초로 타이머를 시작하고 로파이·빗소리를 켭니다. 한 세션이 끝나면 5분 휴식으로 넘어갑니다.',
                },
              ].map((step) => (
                <article key={step.n} className="holo-panel">
                  <p className="relative z-10 font-mono text-[11px] tracking-[0.24em] text-holo/70">
                    STEP {step.n}
                  </p>
                  <h3 className="relative z-10 mt-2 text-[14.5px] font-black text-cream">{step.title}</h3>
                  <p className="relative z-10 mt-1.5 text-[12px] leading-relaxed text-mist">{step.body}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="mt-10 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className="label-xs">GESTURE MAP</p>
              <h2 className="mt-1.5 text-[clamp(21px,2.6vw,27px)] font-black text-cream">
                손짓 4가지, 오탐은 줄이고
              </h2>
              <div className="mt-4 space-y-2">
                {GESTURES.map((gesture) => (
                  <article
                    key={gesture.title}
                    className="flex items-start gap-3 rounded-2xl border border-white/8 bg-white/[0.025] px-4 py-3"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-holo/20 bg-holo/8 text-[18px]">
                      {gesture.emoji}
                    </span>
                    <div>
                      <p className="flex flex-wrap items-center gap-2 text-[13px] font-black text-cream">
                        {gesture.title}
                        <span className="rounded-full border border-mint/30 bg-mint/10 px-2 py-0.5 text-[10px] font-bold text-mint">
                          {gesture.result}
                        </span>
                      </p>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-mist">{gesture.detail}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="holo-panel">
                <p className="label-xs relative z-10">VOICE COMMANDS</p>
                <h3 className="relative z-10 mt-1.5 text-[15px] font-black text-cream">
                  말로도 똑같이
                </h3>
                <div className="relative z-10 mt-2.5 flex flex-wrap gap-1.5">
                  {VOICE_EXAMPLES.map((example) => (
                    <span key={example} className="chip">
                      “{example}”
                    </span>
                  ))}
                </div>
                <p className="relative z-10 mt-2.5 text-[11px] leading-relaxed text-dim">
                  음성 인식을 지원하지 않는 브라우저에서는 같은 명령을 버튼과 텍스트 입력으로
                  실행할 수 있습니다.
                </p>
              </div>

              <div className="holo-panel">
                <p className="label-xs relative z-10">KEYBOARD</p>
                <h3 className="relative z-10 mt-1.5 text-[15px] font-black text-cream">
                  손이 없어도 빠르게
                </h3>
                <dl className="relative z-10 mt-2.5 space-y-1.5">
                  {SHORTCUTS.map(([key, action]) => (
                    <div key={key} className="flex items-center justify-between gap-3">
                      <dt className="font-mono text-[11.5px] font-bold text-holo/85">{key}</dt>
                      <dd className="text-[11px] text-mist">{action}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </section>

          <section className="mt-10">
            <p className="label-xs">FAQ</p>
            <h2 className="mt-1.5 text-[clamp(21px,2.6vw,27px)] font-black text-cream">
              쓰기 전에 궁금한 것들
            </h2>
            <div className="mt-3 divide-y divide-white/6 overflow-hidden rounded-2xl border border-white/8 bg-white/[0.02]">
              {FAQ.map((item) => (
                <details key={item.q} className="group px-4 py-3.5">
                  <summary className="flex cursor-pointer items-center justify-between gap-3 text-[13px] font-bold text-cream/90">
                    {item.q}
                    <span className="text-holo/70 transition group-open:rotate-45">＋</span>
                  </summary>
                  <p className="mt-2 text-[12px] leading-relaxed text-mist">{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="mt-10">
            <div className="rounded-3xl border border-holo/20 bg-gradient-to-br from-holo/8 via-transparent to-ion/8 p-5">
              <p className="label-xs">MORE FROM TRENDTOPICHUB</p>
              <h2 className="mt-1.5 text-[18px] font-black text-cream">
                이 작업실과 함께 쓰는 무료 웹앱
              </h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {[
                  {
                    name: '2030 미래의 나',
                    emoji: '🔮',
                    desc: '4년 뒤 내 순자산·직무를 30초 시뮬레이션',
                    url: 'https://future.trendtopichub.com',
                  },
                  {
                    name: '오늘의 계산소',
                    emoji: '🧮',
                    desc: '실수령액·퇴직금·대출 이자 계산',
                    url: 'https://calc.trendtopichub.com',
                  },
                  {
                    name: '새는 돈 찾기',
                    emoji: '🕳️',
                    desc: '구독·통신비에서 새는 돈 찾기',
                    url: 'https://leak.trendtopichub.com',
                  },
                ].map((app) => (
                  <a
                    key={app.url}
                    href={app.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-2xl border border-white/8 bg-void/40 px-3.5 py-3 transition hover:border-holo/40"
                  >
                    <p className="text-[12.5px] font-black text-cream">
                      {app.emoji} {app.name}
                    </p>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-mist">{app.desc}</p>
                  </a>
                ))}
              </div>
            </div>
          </section>

          <section className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/8 bg-void/40 px-4 py-3">
            <p className="text-[11px] leading-relaxed text-mist">
              {SITE_NAME}는 브라우저에서만 동작합니다. 카메라·마이크 권한은 언제든 브라우저 설정에서
              끌 수 있어요.
            </p>
            <div className="flex gap-2">
              <Link to="/about" className="btn-tab text-[11px]">
                소개
              </Link>
              <Link to="/privacy" className="btn-tab text-[11px]">
                개인정보
              </Link>
              <button
                type="button"
                className="btn-tab text-[11px]"
                onClick={() => dispatch({ type: 'setDemo', demo: true })}
              >
                ▶ 시연 HUD
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
