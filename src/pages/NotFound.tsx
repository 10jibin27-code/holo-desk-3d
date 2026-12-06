import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="mx-auto grid min-h-[60vh] w-full max-w-[640px] place-items-center px-5 text-center">
      <div>
        <p className="font-mono text-[11px] tracking-[0.3em] text-holo/70">404 · SIGNAL LOST</p>
        <h1 className="mt-3 text-[26px] font-black text-cream">이 좌표에는 카드가 없습니다</h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-mist">
          주소가 바뀌었거나 홀로그램이 꺼진 것 같아요. 작업실로 돌아가면 3D 데모가 다시 켜집니다.
        </p>
        <Link to="/" className="btn-primary mt-5 inline-flex">
          작업실로 돌아가기
        </Link>
      </div>
    </div>
  )
}
