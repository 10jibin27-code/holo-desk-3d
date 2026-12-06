import { Link } from 'react-router-dom'
import { CONTACT_EMAIL, SITE_NAME, SITE_URL } from '../lib/constants'

export default function Privacy() {
  return (
    <div className="mx-auto w-full max-w-[820px] px-4 pb-20 pt-10 sm:px-6">
      <p className="label-xs">PRIVACY</p>
      <h1 className="mt-2 text-[clamp(26px,3.6vw,34px)] font-black leading-tight text-cream">
        개인정보처리방침
      </h1>
      <p className="mt-2 text-[11.5px] text-dim">시행일 2026년 12월 6일 · 버전 1.0</p>

      <div className="mt-5 space-y-5 text-[12.5px] leading-relaxed text-mist">
        <section>
          <h2 className="text-[15px] font-black text-cream">1. 핵심 요약</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>회원가입·로그인이 없고, 이름·전화번호·이메일을 받지 않습니다.</li>
            <li>카메라 영상과 손 인식 결과는 기기(브라우저) 안에서만 처리되며 서버로 전송되지 않습니다.</li>
            <li>할 일·타이머 상태는 브라우저 메모리에만 있고 새로고침하면 사라집니다.</li>
            <li>음성 인식은 브라우저 기능을 쓰며, Chrome의 경우 오디오가 구글 서버에서 처리됩니다.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">2. 카메라(웹캠)</h2>
          <p className="mt-2">
            카메라 권한은 사용자가 ‘손짓 모드 켜기’ 버튼을 눌렀을 때만 요청합니다. 손 인식
            모델(MediaPipe Hands)은 내려받은 뒤 브라우저 WebAssembly에서 실행되며, 프레임은 메모리
            안에서 좌표 계산에만 쓰입니다. 영상을 저장하거나 외부로 보내지 않습니다. 권한을
            거부하거나 카메라가 없어도 마우스·터치·키보드로 모든 기능을 사용할 수 있습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">3. 마이크(음성 인식)</h2>
          <p className="mt-2">
            마이크는 ‘누르고 말하기’ 버튼을 누르는 동안만 켜집니다. 음성 인식은 브라우저가 제공하는
            Web Speech 기능을 사용하며, Google Chrome에서는 오디오가 구글 서버로 전송되어 텍스트로
            변환됩니다. 이 처리에는 구글의 개인정보처리방침이 적용됩니다. {SITE_NAME}는 음성 원본이나
            변환 결과를 저장하지 않으며, 인식된 문장은 화면에서 명령으로 실행된 뒤 사라집니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">4. 저장하는 정보</h2>
          <p className="mt-2">
            서버·데이터베이스가 없습니다. 할 일 목록, 활성 카드, 타이머, 사운드 설정은 탭이 열려 있는
            동안 브라우저 메모리에만 존재합니다. 쿠키를 직접 심지 않으며, 새로고침하면 처음 데모
            상태로 돌아갑니다. (향후 로컬 저장 기능을 추가하면 이 방침을 먼저 갱신합니다.)
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">5. 광고와 제3자</h2>
          <p className="mt-2">
            본 사이트는 Google AdSense를 통해 광고를 표시합니다. Google을 포함한 제3자 광고
            사업자는 쿠키를 사용해 이전 방문 기록에 기반한 광고를 게재할 수 있습니다. 사용자는{' '}
            <a
              className="text-holo hover:underline"
              href="https://adssettings.google.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google 광고 설정
            </a>
            에서 맞춤 광고를 끌 수 있습니다. 손 인식·음성 인식 데이터는 광고 사업자에게 제공되지
            않습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">6. 이용자의 권리</h2>
          <p className="mt-2">
            카메라·마이크 권한은 브라우저 주소창의 사이트 설정에서 언제든 철회할 수 있습니다. 저장되는
            개인정보가 없으므로 열람·정정·삭제를 요청할 대상 정보도 없지만, 문의는 아래로 주시면
            확인해 답변합니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">7. 아동의 개인정보</h2>
          <p className="mt-2">
            만 14세 미만 아동을 대상으로 하지 않으며, 아동의 개인정보를 의도적으로 수집하지 않습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">8. 방침의 변경</h2>
          <p className="mt-2">
            기능 추가로 처리 내용이 바뀌면 이 페이지에 변경 사항과 시행일을 먼저 게시합니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">9. 문의</h2>
          <p className="mt-2">
            운영: 트렌드토픽허브 · 사이트: {SITE_URL} · 이메일:{' '}
            <a className="text-holo hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          </p>
        </section>
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link to="/" className="btn-primary">
          작업실로 돌아가기
        </Link>
        <Link to="/terms" className="btn-ghost">
          이용약관
        </Link>
      </div>
    </div>
  )
}
