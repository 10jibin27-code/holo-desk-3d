import type { HoloTask, TaskTag } from './types'

export const SITE_URL = 'https://holo.trendtopichub.com'
export const SITE_NAME = 'HoloDesk 3D'
export const SITE_TAGLINE = '손짓·음성으로 조작하는 3D 홀로그램 작업실'
export const CONTACT_EMAIL = '10jibin27@gmail.com'
/** future 앱과 같은 계정의 슬롯. 승인 후 holo 전용 슬롯으로 교체 예정. */
export const ADSENSE_SLOT = '1577792542'

export interface TagMeta {
  id: TaskTag
  label: string
  emoji: string
  color: string
}

export const TAGS: Record<TaskTag, TagMeta> = {
  deep: { id: 'deep', label: '딥워크', emoji: '🌌', color: '#5ef2ff' },
  idea: { id: 'idea', label: '아이디어', emoji: '💡', color: '#ffcf7a' },
  build: { id: 'build', label: '빌드', emoji: '🛠️', color: '#8c7bff' },
  quick: { id: 'quick', label: '빠른 일', emoji: '⚡', color: '#7bffc8' },
  admin: { id: 'admin', label: '정리', emoji: '🗂️', color: '#93a0bd' },
}

export const TAG_ORDER: TaskTag[] = ['deep', 'idea', 'build', 'quick', 'admin']

export const FOCUS_MINUTES = [15, 25, 50]
export const BREAK_MINUTES = 5

/** 첫 진입에 바로 살아 움직이는 데모 카드 5장 */
export const SEED_TASKS: HoloTask[] = [
  {
    id: 't1',
    title: '홀로그램 랜딩 첫 문장 다듬기',
    tag: 'deep',
    minutes: 45,
    done: false,
  },
  {
    id: 't2',
    title: '숏폼 15초 시연 대본 컷 나누기',
    tag: 'idea',
    minutes: 25,
    done: false,
  },
  {
    id: 't3',
    title: '손 인식 임계값 실기기에서 확인',
    tag: 'build',
    minutes: 30,
    done: false,
  },
  {
    id: 't4',
    title: '배포 전 체크리스트 8항목 훑기',
    tag: 'admin',
    minutes: 10,
    done: false,
  },
  {
    id: 't5',
    title: '오늘 집중한 것 3줄로 남기기',
    tag: 'quick',
    minutes: 5,
    done: false,
  },
]

export const SOUND_META: Array<{
  id: 'lofi' | 'white' | 'rain'
  label: string
  emoji: string
  desc: string
}> = [
  { id: 'lofi', label: '로파이', emoji: '🎧', desc: 'Cmaj7 코드 진행 + 바이닐 노이즈' },
  { id: 'white', label: '화이트노이즈', emoji: '🌫️', desc: '800Hz 저역 통과, 부드러운 소음' },
  { id: 'rain', label: '빗소리', emoji: '🌧️', desc: '필터 노이즈 + 간헐적 물방울' },
]

export const FAQ = [
  {
    q: '카메라가 없어도 쓸 수 있나요?',
    a: '네. 웹캠 없이도 카드 넘기기·확대·완료·타이머·사운드가 모두 마우스, 터치, 키보드(←/→/Enter/Space)로 동작합니다. 손짓은 버튼을 눌러 켜는 추가 입력 방식입니다.',
  },
  {
    q: '웹캠 영상이 서버로 올라가나요?',
    a: '아니요. 손 인식(MediaPipe Hands)은 브라우저 안에서만 실행되고 영상은 전송·저장되지 않습니다. 단, 음성 인식은 브라우저(Chrome)가 제공하는 Web Speech 기능을 쓰므로 해당 브라우저 정책에 따라 오디오가 구글 서버에서 처리될 수 있어 마이크는 누르고 말할 때만 켭니다.',
  },
  {
    q: '집중 사운드는 어디서 오나요?',
    a: '외부 음원 파일을 쓰지 않고 Web Audio API로 브라우저에서 실시간 합성합니다. 로파이는 코드 진행과 바이닐 노이즈, 빗소리는 필터 노이즈와 물방울 소리를 조합해 만듭니다.',
  },
  {
    q: '할 일이 저장되나요?',
    a: '현재 MVP는 브라우저 메모리에만 보관합니다. 새로고침하면 처음 데모 카드로 돌아가며, 어떤 내용도 서버로 전송되지 않습니다.',
  },
  {
    q: '휴대폰에서도 손짓이 되나요?',
    a: '전면 카메라가 있는 최신 모바일 브라우저에서 동작합니다. 다만 손 인식 모델을 처음 켤 때 20MB 안팎을 내려받으므로 Wi-Fi 환경을 권장합니다.',
  },
]
