import { Link } from 'react-router-dom'
import { CONTACT_EMAIL, SITE_NAME } from '../lib/constants'

export default function About() {
  return (
    <div className="mx-auto w-full max-w-[820px] px-4 pb-20 pt-10 sm:px-6">
      <p className="label-xs">ABOUT</p>
      <h1 className="mt-2 text-[clamp(26px,3.6vw,36px)] font-black leading-tight text-cream">
        손짓과 목소리로 움직이는, 설치 없는 작업실
      </h1>
      <p className="mt-3 text-[13.5px] leading-relaxed text-mist">
        {SITE_NAME}는 “마우스를 잡지 않고 일하는 미래”를 웹에서 그대로 체험해 보는 실험입니다. 웹캠
        앞에서 손을 좌우로 넘기면 3D 홀로그램 카드가 돌아가고, 엄지와 검지를 집으면 카드가 앞으로
        나옵니다. 손바닥을 1초 펴면 포모도로 타이머가 켜지고, 빗소리와 로파이가 브라우저 안에서
        합성됩니다.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {[
          {
            title: '3D 홀로그램 스테이지',
            body: 'Three.js로 만든 별·그리드·프로젝터 빔 위에 태스크 카드가 떠 있습니다. 카메라 없이도 자동으로 살아 움직입니다.',
          },
          {
            title: '손짓 4종 + 폴백',
            body: '스와이프·핀치 탭·핀치 유지·손바닥 유지. 카메라가 없거나 권한을 거부해도 마우스·터치·키보드로 모든 기능이 동작합니다.',
          },
          {
            title: '음성 명령',
            body: '“할 일 추가 …”, “다음”, “타이머 시작”, “완료”. 음성 인식이 없는 브라우저에서는 같은 문장을 텍스트로 입력합니다.',
          },
          {
            title: '집중 사운드 합성',
            body: '외부 음원 파일 없이 Web Audio API로 로파이·화이트노이즈·빗소리를 실시간 합성합니다. 탭을 숨기면 자동으로 멈춥니다.',
          },
        ].map((item) => (
          <article key={item.title} className="holo-panel">
            <h2 className="relative z-10 text-[14px] font-black text-cream">{item.title}</h2>
            <p className="relative z-10 mt-1.5 text-[12px] leading-relaxed text-mist">{item.body}</p>
          </article>
        ))}
      </div>

      <section className="mt-8">
        <h2 className="text-[17px] font-black text-cream">어떻게 동작하나요?</h2>
        <ol className="mt-3 space-y-2 text-[12.5px] leading-relaxed text-mist">
          <li>
            <strong className="text-cream/90">1. 손 인식은 기기 안에서.</strong> MediaPipe Hands
            모델(약 7.8MB)과 WebAssembly 런타임은 ‘손짓 모드 켜기’를 누를 때만 내려받고, 카메라
            프레임은 브라우저 메모리에서만 처리됩니다. 영상은 전송·저장되지 않습니다.
          </li>
          <li>
            <strong className="text-cream/90">2. 판정은 시간 기반 상태 머신.</strong> 스와이프는
            260ms 창에서 이동량·속도·세로 흔들림을 함께 보고, 핀치는 0.28/0.42 히스테리시스로
            오탐을 줄입니다. 30fps든 60fps든 같은 감도가 나옵니다.
          </li>
          <li>
            <strong className="text-cream/90">3. 타이머는 종료 시각으로.</strong> 매초 빼는 대신
            종료 시각(endsAt)을 저장해 탭이 잠들었다 깨어나도 정확합니다.
          </li>
          <li>
            <strong className="text-cream/90">4. 명령은 하나의 버스로.</strong> 마우스·터치·키보드·
            손짓·음성·자동 데모가 모두 같은 reducer를 거치므로 어떤 입력으로도 같은 결과가 납니다.
          </li>
        </ol>
      </section>

      <section className="mt-8">
        <h2 className="text-[17px] font-black text-cream">만든 사람</h2>
        <p className="mt-2 text-[12.5px] leading-relaxed text-mist">
          트렌드토픽허브가 운영하는 무료 웹앱 중 하나입니다. 서버·DB·로그인 없이 정적 파일로
          배포되며, 광고 수익으로 유지됩니다. 문의는{' '}
          <a className="text-holo hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          로 주세요.
        </p>
      </section>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link to="/" className="btn-primary">
          작업실 열기
        </Link>
        <Link to="/privacy" className="btn-ghost">
          개인정보처리방침
        </Link>
      </div>
    </div>
  )
}
