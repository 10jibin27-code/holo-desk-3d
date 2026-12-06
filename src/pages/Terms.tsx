import { Link } from 'react-router-dom'
import { CONTACT_EMAIL, SITE_NAME, SITE_URL } from '../lib/constants'

export default function Terms() {
  return (
    <div className="mx-auto w-full max-w-[820px] px-4 pb-20 pt-10 sm:px-6">
      <p className="label-xs">TERMS</p>
      <h1 className="mt-2 text-[clamp(26px,3.6vw,34px)] font-black leading-tight text-cream">
        이용약관
      </h1>
      <p className="mt-2 text-[11.5px] text-dim">시행일 2026년 12월 6일 · 버전 1.0</p>

      <div className="mt-5 space-y-5 text-[12.5px] leading-relaxed text-mist">
        <section>
          <h2 className="text-[15px] font-black text-cream">제1조 (목적)</h2>
          <p className="mt-2">
            이 약관은 트렌드토픽허브(이하 “운영자”)가 제공하는 {SITE_NAME}({SITE_URL}, 이하 “서비스”)의
            이용 조건과 절차, 운영자와 이용자의 권리·의무를 정하는 것을 목적으로 합니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">제2조 (서비스의 내용)</h2>
          <p className="mt-2">
            서비스는 브라우저에서 동작하는 생산성 도구로, 3D 태스크 카드, 손짓·음성 입력, 포모도로
            타이머, 브라우저 합성 집중 사운드, 숏폼 시연용 HUD를 제공합니다. 회원가입과 요금은
            없으며, 서버에 데이터를 저장하지 않습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">제3조 (이용자의 의무)</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>서비스를 불법·유해한 목적으로 사용하거나, 타인의 권리를 침해해서는 안 됩니다.</li>
            <li>서비스의 정상 운영을 방해하는 자동화·과도한 요청·역공학 행위를 해서는 안 됩니다.</li>
            <li>카메라·마이크는 본인 또는 동의를 받은 사람의 환경에서만 사용해야 합니다.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">제4조 (지식재산권)</h2>
          <p className="mt-2">
            서비스의 디자인·코드·문구에 대한 권리는 운영자에게 있습니다. 이용자가 입력한 할 일
            텍스트는 서버로 전송되지 않고 브라우저 메모리에만 있으며, 권리는 이용자에게 있습니다.
            오픈소스 라이브러리(React, Three.js, MediaPipe 등)는 각 라이선스를 따릅니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">제5조 (서비스의 변경·중단)</h2>
          <p className="mt-2">
            운영자는 기능 개선·점검·호스팅 사정에 따라 서비스를 변경하거나 일시 중단할 수 있습니다.
            데이터가 서버에 저장되지 않으므로 중단 시 별도 보관 의무가 없습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">제6조 (면책)</h2>
          <p className="mt-2">
            서비스는 “있는 그대로” 제공되며, 손 인식·음성 인식의 정확도, 특정 기기·브라우저에서의
            동작, 무중단·무오류를 보장하지 않습니다. 서비스 이용으로 발생한 생산성·시간·기기 관련
            손해에 대해 운영자는 법령이 허용하는 범위에서 책임을 지지 않습니다. 서비스는 의료·법률·
            재무 조언이 아닙니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">제7조 (광고)</h2>
          <p className="mt-2">
            서비스는 Google AdSense 등 제3자 광고를 포함할 수 있습니다. 광고로 이동한 외부 사이트의
            내용과 거래는 해당 사업자의 책임이며, 운영자는 이에 대해 보증하지 않습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">제8조 (준거법 및 분쟁)</h2>
          <p className="mt-2">
            이 약관은 대한민국 법률에 따릅니다. 분쟁이 생기면 운영자와 이용자가 성실히 협의하며,
            협의가 어려우면 관할 법원은 민사소송법에 따릅니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">제9조 (문의)</h2>
          <p className="mt-2">
            이메일:{' '}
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
        <Link to="/privacy" className="btn-ghost">
          개인정보처리방침
        </Link>
      </div>
    </div>
  )
}
