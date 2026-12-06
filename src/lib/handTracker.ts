import type { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision'

export type TrackerStatus =
  | 'idle'
  | 'starting'
  | 'loading'
  | 'running'
  | 'permission-denied'
  | 'no-camera'
  | 'error'

interface Options {
  video: HTMLVideoElement
  onLandmarks: (landmarks: NormalizedLandmark[] | null, t: number, aspect: number) => void
  onStatus: (status: TrackerStatus, detail?: string) => void
  /** 초당 추론 횟수 */
  fps?: number
}

/**
 * MediaPipe Hands를 브라우저 안에서만 돌린다. 영상은 어디로도 전송하지 않는다.
 * wasm(약 15MB)과 모델(약 7.8MB)은 '손짓 모드 켜기'를 누른 뒤에만 내려받는다.
 */
export class HandTracker {
  private video: HTMLVideoElement
  private onLandmarks: Options['onLandmarks']
  private onStatus: Options['onStatus']
  private fps: number
  private stream: MediaStream | null = null
  private landmarker: HandLandmarker | null = null
  private raf = 0
  private active = false
  private lastRun = 0
  private lastVideoTime = -1

  constructor(options: Options) {
    this.video = options.video
    this.onLandmarks = options.onLandmarks
    this.onStatus = options.onStatus
    this.fps = options.fps ?? 30
  }

  async start(): Promise<void> {
    if (this.active) return
    this.active = true
    this.onStatus('starting')

    if (!navigator.mediaDevices?.getUserMedia) {
      this.onStatus('error', '이 브라우저는 카메라를 지원하지 않습니다.')
      this.active = false
      return
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      })
    } catch (error) {
      const name = (error as DOMException)?.name
      this.active = false
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        this.onStatus('permission-denied', '카메라 권한이 거부되었습니다.')
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        this.onStatus('no-camera', '카메라를 찾지 못했습니다.')
      } else {
        this.onStatus('error', '카메라를 시작하지 못했습니다.')
      }
      return
    }

    if (!this.active) {
      this.releaseStream()
      return
    }

    this.video.srcObject = this.stream
    this.video.muted = true
    this.video.playsInline = true
    try {
      await this.video.play()
    } catch {
      /* 자동 재생이 막혀도 프레임은 들어온다 */
    }

    this.onStatus('loading')
    try {
      this.landmarker = await this.createLandmarker()
    } catch (error) {
      this.onStatus('error', `손 인식 모델을 불러오지 못했습니다. ${(error as Error)?.message ?? ''}`.trim())
      this.releaseStream()
      this.active = false
      return
    }
    if (!this.active) {
      this.landmarker.close()
      this.landmarker = null
      this.releaseStream()
      return
    }

    this.onStatus('running')
    this.loop()
  }

  private async createLandmarker(): Promise<HandLandmarker> {
    const vision = await import('@mediapipe/tasks-vision')
    const base = new URL('mediapipe/', document.baseURI).href
    const fileset = {
      wasmLoaderPath: `${base}vision_wasm_internal.js`,
      wasmBinaryPath: `${base}vision_wasm_internal.wasm`,
    }
    const modelAssetPath = `${base}hand_landmarker.task`
    const build = (delegate: 'GPU' | 'CPU') =>
      vision.HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath, delegate },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.6,
        minHandPresenceConfidence: 0.6,
        minTrackingConfidence: 0.5,
      })
    try {
      return await build('GPU')
    } catch {
      return await build('CPU')
    }
  }

  private loop = (): void => {
    if (!this.active) return
    this.raf = requestAnimationFrame(this.loop)
    const now = performance.now()
    if (now - this.lastRun < 1000 / this.fps) return
    const video = this.video
    if (!this.landmarker || video.readyState < 2 || video.videoWidth === 0) return
    if (video.currentTime === this.lastVideoTime) return
    this.lastVideoTime = video.currentTime
    this.lastRun = now
    try {
      const result = this.landmarker.detectForVideo(video, now)
      const landmarks = result.landmarks?.[0] ?? null
      this.onLandmarks(landmarks, now, video.videoWidth / Math.max(1, video.videoHeight))
    } catch {
      /* 한 프레임 실패는 무시한다 */
    }
  }

  private releaseStream(): void {
    this.stream?.getTracks().forEach((track) => track.stop())
    this.stream = null
    if (this.video.srcObject) this.video.srcObject = null
  }

  stop(): void {
    this.active = false
    cancelAnimationFrame(this.raf)
    this.lastVideoTime = -1
    this.landmarker?.close()
    this.landmarker = null
    this.releaseStream()
    this.onStatus('idle')
  }
}
