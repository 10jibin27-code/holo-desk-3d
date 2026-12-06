import * as THREE from 'three'
import { drawCard } from '../lib/cardTexture'
import { TAGS } from '../lib/constants'
import type { HoloTask } from '../lib/types'

export interface HoloSceneState {
  tasks: HoloTask[]
  activeIndex: number
  expanded: boolean
  timerProgress: number
  timerLabel: string
  timerRunning: boolean
  timerMode: 'idle' | 'focus' | 'break'
  demo: boolean
}

interface CardObject {
  group: THREE.Group
  plane: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  reflection: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  canvas: HTMLCanvasElement
  texture: THREE.CanvasTexture
  key: string
  index: number
}

const FOV = 42
const CAMERA_Z = 4.8

function radialTexture(size = 128, inner = 'rgba(255,255,255,0.9)', outer = 'rgba(255,255,255,0)'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, inner)
  gradient.addColorStop(0.45, 'rgba(94,242,255,0.28)')
  gradient.addColorStop(1, outer)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * React 밖에서 도는 Three.js 홀로그램 작업실.
 * - 카드 캐러셀, 포모도로 링, 파티클, 그리드, 프로젝터 빔
 * - 카메라 없이도 살아 움직이는 자동 드리프트
 * - 블룸(후처리) 없이 가산 블렌딩 스프라이트·셰이더로 글로우를 낸다 (모바일 GPU 비용 절감)
 */
export class HoloScene {
  private canvas: HTMLCanvasElement
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private clock = new THREE.Clock()
  private raf = 0
  private disposed = false
  private mobile: boolean

  private state: HoloSceneState = {
    tasks: [],
    activeIndex: 0,
    expanded: false,
    timerProgress: 1,
    timerLabel: '25:00',
    timerRunning: false,
    timerMode: 'focus',
    demo: false,
  }

  private cards: CardObject[] = []
  private stars?: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private beam?: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>
  private ring?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private ringLabel?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private ringCanvas?: HTMLCanvasElement
  private ringTexture?: THREE.CanvasTexture
  private ringKey = ''
  private floorGlow?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private grid?: THREE.GridHelper
  private coreLight?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>

  private cardW = 2.1
  private cardH = 1.3
  private gap = 2.3
  private pointerTarget = new THREE.Vector2(0, 0)
  private pointer = new THREE.Vector2(0, 0)
  private pointerActiveUntil = 0
  private pulseAt = -10
  private raycaster = new THREE.Raycaster()
  private pressedAt = 0
  private pressedAtPos = { x: 0, y: 0 }

  onSelect?: (index: number) => void

  constructor(canvas: HTMLCanvasElement, options: { mobile?: boolean } = {}) {
    this.canvas = canvas
    this.mobile = options.mobile ?? false
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.mobile,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.renderer.setClearColor(0x04060e, 1)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 1.75))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.NoToneMapping

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120)
    this.camera.position.set(0, 1.0, CAMERA_Z)
    this.camera.lookAt(0, 0.55, 0)
    this.scene.fog = new THREE.FogExp2(0x04060e, 0.022)

    this.buildEnvironment()
    this.buildTimerRing()
    this.resize()

    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointerleave', this.onPointerLeave)

    const onResize = () => this.resize()
    this.resizeObserver = new ResizeObserver(onResize)
    this.resizeObserver.observe(canvas)

    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (this.disposed) return
        for (const card of this.cards) card.key = ''
        this.ringKey = ''
        this.syncCards()
        this.syncTimerLabel(true)
      })
    }

    this.loop()
  }

  private resizeObserver: ResizeObserver

  setState(next: Partial<HoloSceneState>): void {
    const prev = this.state
    this.state = { ...prev, ...next }
    this.syncCards()
    this.syncTimerLabel()
    if (this.stars) {
      const accent = next.timerRunning !== undefined && next.timerRunning !== prev.timerRunning
      if (accent) this.pulse()
    }
  }

  pulse(): void {
    this.pulseAt = this.clock.getElapsedTime()
  }

  setPointer(x: number, y: number): void {
    this.pointerTarget.set(x, y)
    this.pointerActiveUntil = this.clock.getElapsedTime() + 1.2
  }

  // ── 씬 구성 ────────────────────────────────────────────────────────
  private buildEnvironment(): void {
    const ambient = new THREE.AmbientLight(0x8fd6ff, 1.2)
    this.scene.add(ambient)
    const key = new THREE.PointLight(0x5ef2ff, 18, 18)
    key.position.set(-3, 3, 4)
    this.scene.add(key)
    const rim = new THREE.PointLight(0x8c7bff, 14, 20)
    rim.position.set(4, 1.5, -4)
    this.scene.add(rim)

    // 별
    const count = this.mobile ? 520 : 1000
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const palette = [new THREE.Color('#cfefff'), new THREE.Color('#5ef2ff'), new THREE.Color('#8c7bff'), new THREE.Color('#ffffff')]
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 34
      positions[i * 3 + 1] = (Math.random() - 0.3) * 20
      positions[i * 3 + 2] = -26 + Math.random() * 19
      const color = palette[Math.floor(Math.random() * palette.length)]
      colors[i * 3] = color.r
      colors[i * 3 + 1] = color.g
      colors[i * 3 + 2] = color.b
      sizes[i] = 0.5 + Math.random() * 1.6
      phases[i] = Math.random() * Math.PI * 2
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uPulse: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform vec2 uPointer;
        attribute float aSize;
        attribute float aPhase;
        attribute vec3 aColor;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.18 + aPhase) * 0.24;
          p.y += cos(uTime * 0.15 + aPhase * 1.7) * 0.18;
          vec2 d = p.xy - uPointer * 7.0;
          float pull = smoothstep(3.0, 0.0, length(d));
          p.xy += normalize(d + vec2(0.001)) * pull * 0.55;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = aSize * (45.0 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
          vColor = aColor;
          vAlpha = 0.18 + 0.5 * abs(sin(uTime * 0.9 + aPhase));
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uPulse;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          float a = smoothstep(0.5, 0.02, d);
          gl_FragColor = vec4(vColor, a * (vAlpha + uPulse * 0.4));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.stars = new THREE.Points(geometry, material)
    this.stars.frustumCulled = false
    this.scene.add(this.stars)

    // 바닥 그리드
    this.grid = new THREE.GridHelper(64, 64, 0x1f7f9a, 0x0a2c3d)
    this.grid.position.y = -1.35
    const gridMaterial = this.grid.material as THREE.Material
    gridMaterial.transparent = true
    gridMaterial.opacity = 0.75
    this.scene.add(this.grid)

    // 바닥 글로우
    const floorTexture = radialTexture(256, 'rgba(120, 240, 255, 0.65)')
    const floorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({
        map: floorTexture,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    floorGlow.rotation.x = -Math.PI / 2
    floorGlow.position.y = -1.34
    this.floorGlow = floorGlow
    this.scene.add(floorGlow)

    // 홀로그램 프로젝터 빔
    const beamGeometry = new THREE.CylinderGeometry(1.95, 3.3, 4.6, 44, 1, true)
    const beamMaterial = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float fade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
          float lines = 0.5 + 0.5 * sin(vUv.y * 160.0 - uTime * 2.4);
          float streaks = 0.5 + 0.5 * sin(vUv.x * 90.0 + uTime * 0.8);
          float alpha = fade * (0.035 + 0.055 * lines * streaks);
          gl_FragColor = vec4(vec3(0.37, 0.95, 1.0), alpha);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.beam = new THREE.Mesh(beamGeometry, beamMaterial)
    this.beam.position.set(0, 0.35, -0.6)
    this.scene.add(this.beam)

    // 바닥 링 두 겹
    for (const [radius, opacity] of [
      [2.6, 0.22],
      [1.7, 0.14],
    ] as Array<[number, number]>) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(radius - 0.02, radius + 0.02, 96),
        new THREE.MeshBasicMaterial({
          color: 0x5ef2ff,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.y = -1.34
      this.scene.add(ring)
    }

    // 카드 아래 페데스탈 링
    const pedestal = new THREE.Mesh(
      new THREE.RingGeometry(1.02, 1.08, 80),
      new THREE.MeshBasicMaterial({
        color: 0x5ef2ff,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    )
    pedestal.rotation.x = -Math.PI / 2
    pedestal.position.set(0, -0.62, 0.1)
    this.scene.add(pedestal)

    // 카드 뒤 코어 글로우
    const core = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 5.2),
      new THREE.MeshBasicMaterial({
        map: radialTexture(256, 'rgba(70, 190, 255, 0.35)'),
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    core.position.set(0, 0.9, -3.6)
    this.coreLight = core
    this.scene.add(core)
  }

  private buildTimerRing(): void {
    const geometry = new THREE.PlaneGeometry(1.95, 1.95)
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 1 },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#5ef2ff') },
        uWarn: { value: new THREE.Color('#ffcf7a') },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uProgress;
        uniform float uTime;
        uniform vec3 uColor;
        uniform vec3 uWarn;
        varying vec2 vUv;
        #define PI 3.14159265359
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p) * 2.0;
          float ang = atan(p.y, p.x);
          float t01 = fract((ang + PI * 0.5) / (2.0 * PI));
          float band = smoothstep(0.86, 0.76, r) * smoothstep(0.52, 0.63, r);
          float glow = smoothstep(1.0, 0.72, r) * 0.28;
          float arc = step(t01, uProgress);
          float ticks = step(0.978, fract(t01 * 60.0)) * 0.5;
          float head = smoothstep(0.02, 0.0, abs(t01 - uProgress)) * 1.4;
          vec3 color = mix(uWarn, uColor, smoothstep(0.12, 0.35, uProgress));
          float alpha = band * (0.10 + 0.85 * arc + ticks) + glow * 0.5 + head * band;
          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const ring = new THREE.Mesh(geometry, material)
    ring.position.set(0, 2.15, -3.1)
    this.ring = ring
    this.scene.add(ring)

    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 256
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(1.06, 0.53),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
    )
    label.position.set(0, 2.15, -3.07)
    this.ringCanvas = canvas
    this.ringTexture = texture
    this.ringLabel = label
    this.scene.add(label)
    this.syncTimerLabel(true)
  }

  private syncTimerLabel(force = false): void {
    if (!this.ringCanvas || !this.ringTexture) return
    const key = `${this.state.timerLabel}|${this.state.timerMode}|${this.state.timerRunning}`
    if (!force && key === this.ringKey) return
    this.ringKey = key
    const ctx = this.ringCanvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 512, 256)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = this.state.timerRunning ? '#5ef2ff' : 'rgba(170, 215, 235, 0.8)'
    ctx.font = '900 92px Pretendard, sans-serif'
    ctx.fillText(this.state.timerLabel, 256, 132)
    ctx.font = '700 26px Pretendard, sans-serif'
    ctx.fillStyle = 'rgba(148, 200, 225, 0.7)'
    const label =
      this.state.timerMode === 'break' ? 'BREAK · 휴식' : this.state.timerRunning ? 'FOCUS · 집중 중' : 'FOCUS · 대기'
    ctx.fillText(label, 256, 42)
    ctx.fillStyle = 'rgba(94, 242, 255, 0.5)'
    ctx.fillRect(156, 208, 200, 2)
    this.ringTexture.needsUpdate = true
  }

  // ── 카드 동기화 ───────────────────────────────────────────────────
  private syncCards(): void {
    const tasks = this.state.tasks
    while (this.cards.length < tasks.length) this.cards.push(this.createCard(this.cards.length))
    while (this.cards.length > tasks.length) {
      const card = this.cards.pop()
      if (!card) break
      card.group.removeFromParent()
      card.texture.dispose()
      card.plane.material.dispose()
      card.glow.material.dispose()
      card.reflection.material.dispose()
    }

    tasks.forEach((task, index) => {
      const card = this.cards[index]
      const active = index === this.state.activeIndex
      const key = `${task.id}|${task.title}|${task.tag}|${task.done}|${active}|${this.state.expanded && active}|${index}`
      if (card.key !== key) {
        card.key = key
        drawCard(card.canvas, task, index, active, this.state.expanded && active)
        card.texture.needsUpdate = true
      }
      card.index = index
      const tag = TAGS[task.tag] ?? TAGS.quick
      card.glow.material.color.set(tag.color)
      card.glow.material.opacity = active ? 0.55 : 0.1
      card.plane.material.opacity = task.done ? 0.62 : 1
      card.reflection.material.opacity = active ? 0.13 : 0.05
      card.group.visible = Math.abs(index - this.state.activeIndex) <= 2
    })
  }

  private createCard(index: number): CardObject {
    const canvas = document.createElement('canvas')
    canvas.width = 720
    canvas.height = 448
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4

    const group = new THREE.Group()

    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 1.5),
      new THREE.MeshBasicMaterial({
        map: radialTexture(128, 'rgba(255,255,255,0.65)'),
        color: 0x5ef2ff,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    group.add(glow)

    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    group.add(plane)

    const reflection = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    )
    reflection.scale.y = -1
    group.add(reflection)

    this.scene.add(group)
    return {
      group,
      plane,
      glow,
      reflection,
      canvas,
      texture,
      key: '',
      index,
    }
  }

  // ── 입력 ──────────────────────────────────────────────────────────
  private onPointerMove = (event: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    const y = -(((event.clientY - rect.top) / rect.height) * 2 - 1)
    this.pointerTarget.set(x, y)
    this.pointerActiveUntil = this.clock.getElapsedTime() + 1.4
  }

  private onPointerDown = (event: PointerEvent): void => {
    this.pressedAt = performance.now()
    this.pressedAtPos = { x: event.clientX, y: event.clientY }
  }

  private onPointerUp = (event: PointerEvent): void => {
    const moved = Math.hypot(event.clientX - this.pressedAtPos.x, event.clientY - this.pressedAtPos.y)
    if (performance.now() - this.pressedAt > 700 || moved > 14) return
    const rect = this.canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -(((event.clientY - rect.top) / rect.height) * 2 - 1),
    )
    this.raycaster.setFromCamera(ndc, this.camera)
    const targets = this.cards.filter((card) => card.group.visible).map((card) => card.plane)
    const hits = this.raycaster.intersectObjects(targets, false)
    if (!hits.length) return
    const hit = this.cards.find((card) => card.plane === hits[0].object)
    if (hit) this.onSelect?.(hit.index)
  }

  private onPointerLeave = (): void => {
    this.pointerTarget.set(0, 0)
    this.pointerActiveUntil = 0
  }

  // ── 프레임 ────────────────────────────────────────────────────────
  private resize(): void {
    const width = this.canvas.clientWidth || 1
    const height = this.canvas.clientHeight || 1
    this.renderer.setSize(width, height, false)
    const aspect = width / height
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()

    const visibleH = 2 * Math.tan(((FOV / 2) * Math.PI) / 180) * CAMERA_Z
    const visibleW = visibleH * aspect
    this.cardW = Math.min(2.7, Math.max(1.6, visibleW * 0.34))
    this.cardH = this.cardW * 0.622
    this.gap = this.cardW * 1.12

    for (const card of this.cards) {
      card.plane.scale.set(this.cardW, this.cardH, 1)
      card.reflection.scale.set(this.cardW, -this.cardH * 0.55, 1)
      card.glow.scale.set(this.cardW * 0.9, this.cardH * 1.25, 1)
    }

    // 좁은 화면에서는 링을 카드 뒤 후광으로 내려 HUD와 겹치지 않게 한다.
    const narrow = aspect < 1.15
    if (this.ring) {
      if (narrow) {
        this.ring.scale.setScalar(1.25)
        this.ring.position.set(0, 0.62, -1.6)
      } else {
        this.ring.scale.setScalar(1)
        this.ring.position.set(0, 2.15, -3.1)
      }
    }
    if (this.ringLabel) {
      if (narrow) {
        // 좁은 화면에서는 링을 카드 뒤 후광으로만 쓰고 숫자는 HUD에 맡긴다
        this.ringLabel.visible = false
      } else {
        this.ringLabel.visible = true
        this.ringLabel.scale.setScalar(1)
        this.ringLabel.position.set(0, 2.15, -3.07)
      }
    }
  }

  private loop = (): void => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min(0.05, this.clock.getDelta())
    const t = this.clock.getElapsedTime()

    // 카메라 드리프트 + 포인터 패럴랙스
    const pointerFresh = t < this.pointerActiveUntil
    const driftX = Math.sin(t * 0.16) * 0.16
    const driftY = Math.cos(t * 0.21) * 0.05
    const targetX = pointerFresh ? this.pointerTarget.x * 0.42 : driftX
    const targetY = pointerFresh ? this.pointerTarget.y * 0.16 : driftY
    this.pointer.x += (targetX - this.pointer.x) * (1 - Math.exp(-dt * 3.2))
    this.pointer.y += (targetY - this.pointer.y) * (1 - Math.exp(-dt * 3.2))
    this.camera.position.x = this.pointer.x
    this.camera.position.y = 1.0 + this.pointer.y
    this.camera.lookAt(0, 0.55, 0)

    if (this.stars) {
      const uniforms = this.stars.material.uniforms
      uniforms.uTime.value = t
      uniforms.uPointer.value.set(this.pointer.x, this.pointer.y)
      uniforms.uPulse.value = Math.max(0, 1 - (t - this.pulseAt) * 1.8) * 0.5
      this.stars.rotation.y = Math.sin(t * 0.03) * 0.05
    }
    if (this.beam) this.beam.material.uniforms.uTime.value = t
    if (this.ring) {
      this.ring.material.uniforms.uTime.value = t
      this.ring.material.uniforms.uProgress.value = this.state.timerProgress
    }
    if (this.coreLight) {
      this.coreLight.material.opacity = 0.5 + Math.sin(t * 0.8) * 0.08
    }
    if (this.floorGlow) {
      this.floorGlow.material.opacity = 0.42 + Math.sin(t * 0.6) * 0.08
    }

    this.updateCards(t, dt)
    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.resizeObserver.disconnect()
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave)
    for (const card of this.cards) {
      card.texture.dispose()
      card.plane.geometry.dispose()
      card.plane.material.dispose()
      card.glow.geometry.dispose()
      card.glow.material.dispose()
      card.reflection.geometry.dispose()
      card.reflection.material.dispose()
    }
    this.cards = []
    this.ringTexture?.dispose()
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(material)) material.forEach((item) => item.dispose())
      else material?.dispose()
    })
    this.renderer.dispose()
  }

  private updateCards(t: number, dt: number): void {
    const ease = 1 - Math.exp(-dt * 7)
    this.cards.forEach((card, index) => {
      const d = index - this.state.activeIndex
      const active = d === 0
      const expanded = active && this.state.expanded
      const hidden = Math.abs(d) > 2
      const targetX = expanded ? 0 : d * this.gap
      const targetY = 0.45 + Math.sin(t * 0.9 + index * 0.8) * (active ? 0.055 : 0.035)
      const targetZ = expanded ? 1.0 : -Math.min(Math.abs(d), 2.4) * 0.5
      const targetRotY = expanded ? 0 : -d * 0.3
      const targetScale = expanded ? 1.22 : active ? 1 : Math.max(0.62, 1 - Math.abs(d) * 0.16)

      card.group.position.x += (targetX - card.group.position.x) * ease
      card.group.position.y += (targetY - card.group.position.y) * ease
      card.group.position.z += (targetZ - card.group.position.z) * ease
      card.group.rotation.y += (targetRotY - card.group.rotation.y) * ease
      const scale = card.group.scale.x + (targetScale - card.group.scale.x) * ease
      card.group.scale.setScalar(scale)
      card.group.visible = !hidden
      card.reflection.position.y = -this.cardH * 0.5 - 0.14
      card.reflection.position.z = -0.002
      card.glow.position.z = -0.02
      if (card.reflection.material) {
        card.reflection.material.opacity = active ? 0.14 : 0.05
      }
    })
  }
}
