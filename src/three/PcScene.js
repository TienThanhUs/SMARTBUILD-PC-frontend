// Cảnh 3D của thùng máy (three.js): lắp ráp, tách rời, đổi màu, bật đèn, báo món không hợp.
// File này chỉ được nạp khi trang cần (import động trong components/PcStage.jsx), nên không làm nặng các trang khác.
// Mô hình: public/models/pc-parts.glb, dựng bằng Blender theo kích thước case thật.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { CABLES, LIGHTS, SHELLS } from '../data/looks'

const MODEL_URL = '/models/pc-parts.glb'
const TEXTURE_DIR = '/pc'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
// thứ tự lắp và hướng bay vào của từng món (x phải, y lên, z về phía người xem)
const PLAN0 = [
  ['board', V(0.2, 0.3, 2.6), 'MAINBOARD'],
  ['boardm', V(0.2, 0.3, 2.6), 'MAINBOARD'],
  ['cpu', V(-0.4, 1.3, 4.2), 'CPU'],
  ['ram1', V(0.5, 1.6, 4), 'RAM'],
  ['ram2', V(0.9, 1.6, 4), 'RAM'],
  ['ssd', V(-1.2, -0.3, 4), 'STORAGE'],
  ['psu', V(-1.9, -0.1, 2.9), 'PSU'],
  ['rfan', V(-1.9, 0.2, 0.4), ''],
  ['ffan', V(1.7, 0, 0.3), ''],
  ['tower', V(-1.6, 0.9, 4.6), 'COOLER'],
  ['tower2', V(-1.6, 0.9, 4.6), 'COOLER'],
  ['aio', V(0, 2.3, 1.7), 'COOLER'],
  ['gpu2', V(-0.2, -0.5, 4.4), 'GPU'],
  ['gpu3', V(-0.2, -0.5, 4.4), 'GPU'],
  ['cables', V(0.9, 0.1, 1.5), ''],
  ['glass', V(-3.6, 0, 3.8), 'CASE'],
  ['front', V(3.4, 0, 0.4), 'CASE'],
]
// các thùng máy, kích thước thật (đơn vị 100 mm): D dài, W ngang, H cao. fans: quạt trước / quạt sau có đèn không
export const CASES = {
  air100: { D: 4.05, W: 2.1, H: 4.25, ft: 0.14, fans: [1, 1] },
  air903: { D: 4.78, W: 2.3, H: 4.93, ft: 0.2, fans: [1, 1] },
  xr: { D: 4.5, W: 2.3, H: 4.55, ft: 0.16, fans: [1, 1] },
  c4000d: { D: 4.53, W: 2.3, H: 4.66, ft: 0.18, fans: [1, 1] },
  h5: { D: 4.3, W: 2.25, H: 4.65, ft: 0.16, fans: [1, 1] },
  lan216: { D: 4.81, W: 2.35, H: 4.92, ft: 0.2, fans: [1, 1] },
  h9: { D: 5.06, W: 3.15, H: 4.81, ft: 0.13, fans: [1, 1], white: 1 },
  y70: { D: 4.7, W: 3.2, H: 4.7, ft: 0.13, fans: [1, 1], white: 1, up: 1 },
  cubi2: { D: 4.5, W: 2.9, H: 4.5, ft: 0.12, fans: [1, 1], white: 1 },
}
const OWN = /^(case|glass|front|ffan|rfan)_/,
  base = (n) => n.replace(/_.*/, '')
const PLAN = PLAN0.flatMap(([n, o, k]) =>
  /^(glass|front|ffan|rfan)$/.test(n)
    ? Object.keys(CASES).map((c) => [n + '_' + c, /^(xr|h9|y70|cubi2)$/.test(c) && n === 'ffan' ? V(2.3, 0.1, 1.4) : o, k])
    : [[n, o, k]],
)
// Vỏ và dây chuyển ba màu theo vị trí, mép nghiêng ánh lên màu thứ ba như sơn đổi màu. dark: vỏ tối.

const ease = (t) => 1 - Math.pow(1 - t, 3),
  smooth = (t) => t * t * t * (t * (6 * t - 15) + 10),
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

// Giữ máy tính nhẹ: khi không ai thao tác, đèn quạt chỉ cần 30 hình/giây; để yên một lúc thì dừng hẳn, không vẽ nữa.
const IDLE_FRAME_MS = 1000 / 30
const BUSY_FRAME_MS = 1000 / 60
const REST_AFTER_MS = 12000
// Tách rời: cả chuyến kéo dài bao lâu, và món đầu với món cuối lệch nhau bao nhiêu phần của chuyến.
const EXPLODE_SECONDS = 1.7
const EXPLODE_STAGGER = 0.42
// Độ nét giảm dần khi card đồ họa không theo kịp (khung hình kế tiếp tới trễ hơn SLOW_FRAME_MS).
const SHARPNESS = [1.5, 1, 0.85, 0.7, 0.6]
const SLOW_FRAME_MS = 22
const SLOW_FRAMES = 12
const WEAK_GPU = /intel|iris|uhd|basic render|swiftshader|llvmpipe|vega|radeon\(tm\) graphics/i

export class PcScene {
  constructor() {
    this.look = {}
    this.asm = 1
    this.exp = 0 // 0 là máy nguyên, 1 là tách hết (đã làm mượt, máy quay lùi theo số này)
    this.expTo = 0
    this.expRaw = 0 // như exp nhưng chạy đều theo thời gian
    this.power = 1
    this.dark = 0
    this.darkTo = 0
    this.yaw = this.yawTo = 0.72
    this.pitch = this.pitchTo = 0.2
    this.solo = null
    this.focus = null
    this.opts = {}
    this.zoom = this.zoomTo = 1
    this.inset = 0
    this.parts = {}
    this.t = 0
  }
  static supported() {
    try {
      const c = document.createElement('canvas')
      return !!c.getContext('webgl2')
    } catch {
      return false
    }
  }
  async load() {
    if (this.ready) return this.ready
    return (this.ready = this._load())
  }
  async _load() {
    const r = (this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }))
    r.toneMapping = THREE.NeutralToneMapping
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFShadowMap
    r.shadowMap.autoUpdate = false
    const gl = r.getContext(),
      info = gl.getExtension('WEBGL_debug_renderer_info')
    this.level = WEAK_GPU.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '') ? 1 : 0
    const c = (this.el = r.domElement)
    c.className = 'pc-canvas'
    c.tabIndex = 0
    c.setAttribute('role', 'img')
    const s = (this.scene = new THREE.Scene())
    this.cam = new THREE.PerspectiveCamera(24, 1, 0.5, 80)
    // phòng chụp: vài tấm softbox để kính và kim loại có thứ mà phản chiếu
    const room = new THREE.Scene()
    room.background = new THREE.Color('#a3a3a3')
    const soft = (x, y, z, w, h, k) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: 2 }),
      )
      m.position.set(x, y, z)
      m.lookAt(0, 1, 0)
      room.add(m)
    }
    soft(0, 9, 2, 10, 7, 7)
    soft(-9, 4, 6, 3, 9, 5)
    soft(9, 5, 3, 4, 8, 6)
    soft(3, 3, 12, 9, 2, 3.2)
    soft(0, -6, 0, 20, 20, 0.35)
    const pm = new THREE.PMREMGenerator(r)
    s.environment = pm.fromScene(room, 0.02).texture
    this.key = new THREE.DirectionalLight('#fff', 2.1)
    this.key.position.set(3.5, 9, 7.5)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(1024, 1024)
    Object.assign(this.key.shadow.camera, { left: -6.5, right: 6.5, top: 7, bottom: -5, near: 1, far: 26 })
    this.key.shadow.bias = -0.0006
    this.key.shadow.normalBias = 0.02
    this.key.shadow.radius = 5
    s.add(this.key, this.key.target)
    this.key.target.position.set(0, 1.6, 0)
    this.rim = new THREE.DirectionalLight('#fff', 0.9)
    this.rim.position.set(9, 3.5, 3)
    s.add(this.rim)
    this.pl = [
      [1.35, 2.6, 0.5],
      [-0.9, 1.9, 0.65],
    ].map((p) => {
      const l = new THREE.PointLight('#fff', 0, 5.5, 1.5)
      l.position.set(...p)
      s.add(l)
      return l
    })
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 14), new THREE.ShadowMaterial({ opacity: 0.26 }))
    this.floor.rotation.x = -Math.PI / 2
    this.floor.position.y = -0.01
    this.floor.receiveShadow = true
    s.add(this.floor)
    this.u = {
      uT: { value: 0 },
      uP: { value: 1 },
      uK: { value: 1 },
      uC: { value: LIGHTS.trang.colors.map((x) => new THREE.Color(x)) },
    }
    const g = await new GLTFLoader().loadAsync(MODEL_URL)
    this.root = new THREE.Group()
    s.add(this.root)
    this.mats = {}
    this.meshes = []
    this.spin = []
    this.halos = []
    this.caps = []
    this.mats.hubm = new THREE.MeshStandardMaterial({ name: 'hubm', side: 2 })
    this.mats.fanoff = new THREE.MeshStandardMaterial({ name: 'fanoff', roughness: 0.42, metalness: 0.1, side: 2 })
    this.mats.fanoffb = new THREE.MeshStandardMaterial({ name: 'fanoffb', roughness: 0.4, side: 2 })
    this._grad(
      (this.mats.ramcap = new THREE.MeshStandardMaterial({ name: 'ramcap', roughness: 0.32, metalness: 0.25 })),
      1,
    )
    const glow = this._glow()
    for (const n of [...g.scene.children]) {
      const p = { n: n.name, o: n, base: n.position.clone(), q: n.quaternion.clone(), off: V(0, 0, 0), vis: true }
      this.parts[n.name] = p
      this.root.add(n)
      n.traverse((m) => {
        if (/^blade_|^hub_/.test(m.name)) this.spin.push(m)
        if (/^fan_.*_\d$/.test(m.name) && !m.isMesh) {
          const h = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: glow,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              transparent: true,
              opacity: 0,
            }),
          )
          h.scale.setScalar(2.3)
          h.raycast = () => {}
          m.add(h)
          h.userData.part = n.name
          this.halos.push(h)
        }
        if (!m.isMesh) return
        m.material = this._mat(m.material)
        if (/^hub_/.test(m.name) || /^hub_/.test(m.parent.name)) m.material = this.mats.hubm
        m.userData.mat = m.material
        m.userData.part = n.name
        this.meshes.push(m)
        if (/^ram/.test(n.name) && m.material.name === 'rgb') this.caps.push(m)
        if (/^(rgb|blade)$/.test(m.material.name) && !/^(ram|gpu|board)/.test(n.name))
          (this.leds ||= []).push([m, m.material])
        const gl = m.material.name === 'glass'
        m.castShadow = !gl && !/^net/.test(m.material.name)
        m.receiveShadow = /^(case_|board|gpu)/.test(n.name) && !/^(glass|net)/.test(m.material.name)
        // vẽ món phía trước rồi mới tới bo mạch và vỏ thùng: phần bị che khỏi phải tô màu
        m.renderOrder = /^case_/.test(n.name) ? 3 : /^board/.test(n.name) ? 2 : 0
        if (/^net/.test(m.material.name)) m.renderOrder = 4
        if (gl) {
          m.renderOrder = 5
          const l = new THREE.LineSegments(
            new THREE.EdgesGeometry(m.geometry, 40),
            new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: 0.5 }),
          )
          l.raycast = () => {}
          l.renderOrder = 6
          m.add(l)
        }
      })
    }
    this.ghost = new THREE.MeshStandardMaterial({
      color: '#2b4a93',
      transparent: true,
      opacity: 0.13,
      roughness: 0.6,
      depthWrite: false,
    })
    PLAN.forEach(([n, off], i) => {
      const p = this.parts[n]
      p.off = off
      p.i = i
    })
    // bóng mềm sát chân thùng
    const sc = document.createElement('canvas')
    sc.width = sc.height = 256
    const sx = sc.getContext('2d')
    sx.filter = 'blur(20px)'
    sx.fillStyle = '#000'
    sx.fillRect(52, 52, 152, 152)
    this.soft = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(sc),
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    )
    this.soft.rotation.x = -Math.PI / 2
    this.soft.position.y = -0.004
    s.add(this.soft)
    // vệt sáng hắt xuống mặt bàn
    this.pool = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 7.5),
      new THREE.MeshBasicMaterial({
        map: glow,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    )
    this.pool.rotation.x = -Math.PI / 2
    this.pool.position.set(0, 0.005, 0.4)
    s.add(this.pool)
    this._input()
    this.badm = new THREE.MeshStandardMaterial({ color: '#da1e28', roughness: 0.5 })
    this.setLook(this.look)
    this.setBuild(this.build || {})
    // dịch sẵn mọi shader trong lúc còn hiện ảnh tĩnh, để lần đầu đổi màu hay rê chuột không bị khựng
    const warm = new THREE.Group(),
      box = new THREE.BoxGeometry(0.01, 0.01, 0.01)
    for (const m of [...Object.values(this.mats), this.ghost, this.badm]) warm.add(new THREE.Mesh(box, m))
    s.add(warm)
    if (gl.getExtension('KHR_parallel_shader_compile')) await r.compileAsync(s, this.cam)
    else r.compile(s, this.cam)
    s.remove(warm)
    box.dispose()
    this.io = new IntersectionObserver((e) => {
      this.seen = e.at(-1).isIntersecting
      this.wake()
    })
    this.ro = new ResizeObserver(() => this.size())
    document.addEventListener('visibilitychange', () => this.wake())
    // có thao tác thì chạy, chuyển sang cửa sổ khác thì nghỉ
    for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'focus'])
      addEventListener(e, () => this.touch(), { passive: true })
    addEventListener('blur', () => {
      this.touched = -Infinity
    })
    c.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.opts.onlost?.()
    })
  }
  _glow() {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const x = c.getContext('2d'),
      g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,.75)')
    g.addColorStop(0.35, 'rgba(255,255,255,.32)')
    g.addColorStop(0.7, 'rgba(255,255,255,.07)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  }
  _mat(src) {
    const n = src.name.replace(/\.\d+$/, '')
    if (this.mats[n]) return this.mats[n]
    let m = src
    m.name = n
    m.envMapIntensity = 1
    if (n === 'glass') {
      // kính: chỉ vẽ phần phản chiếu, còn lại nhìn xuyên qua
      m = new THREE.MeshStandardMaterial({
        name: 'glass',
        color: '#000',
        roughness: 0.04,
        metalness: 0,
        envMapIntensity: 1.15,
        depthWrite: false,
        transparent: true,
        side: 2,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      })
      m.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <opaque_fragment>',
          'gl_FragColor=vec4(vec3(dot(outgoingLight,vec3(.333)))*.2,.05+dot(outgoingLight,vec3(.333))*.16);',
        )
        // kính phủ gần hết khung hình nên bỏ phần tính đèn màu, mắt không thấy khác
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <lights_fragment_begin>',
          THREE.ShaderChunk.lights_fragment_begin.replace('NUM_POINT_LIGHTS > 0 )', 'NUM_POINT_LIGHTS > 99 )'),
        )
      }
    }
    if (/^net/.test(n)) {
      // lưới thép: ảnh lỗ trong suốt, nhìn xa tự mờ thành màng mỏng như lưới thật
      const t = new THREE.TextureLoader().load(`${TEXTURE_DIR}/${n}.png`, () => this.dirty())
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 8
      m = new THREE.MeshStandardMaterial({
        name: n,
        color: '#101013',
        roughness: 0.45,
        metalness: 0.35,
        alphaMap: t,
        transparent: true,
        opacity: 0.8,
        side: 2,
        depthWrite: false,
      })
    }
    if (n === 'rgb' || n === 'blade') {
      m = new THREE.MeshStandardMaterial({
        name: n,
        color: n === 'rgb' ? '#e9edf5' : '#dfe5ee',
        roughness: 0.35,
        side: 2,
      })
      m.defines = { STANDARD: '', USE_UV: '' }
      const u = this.u,
        k = n === 'rgb' ? '1.7' : '(.5+1.5*pow(1.-vUv.y,1.6))'
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u)
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;')
        sh.fragmentShader = sh.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nvarying vec3 vW;uniform float uT,uP,uK;uniform vec3 uC[4];\nvec3 pal(float h){h=fract(h)*4.;int i=int(h);return mix(uC[i],uC[(i+1)%4],smoothstep(0.,1.,fract(h)));}',
          )
          .replace(
            '#include <emissivemap_fragment>',
            `float on=smoothstep(0.,.12,uP*1.25-clamp(vW.y/4.7,0.,1.)*.95-.04);\ndiffuseColor.rgb*=mix(1.,.12,on);\ntotalEmissiveRadiance+=pal(vUv.x*.8+vW.y*.09+vW.x*.05-uT*.1)*on*uK*${k};${n === 'blade' ? 'totalEmissiveRadiance+=vec3(.9)*pow(1.-vUv.y,5.)*on*uK;' : 'totalEmissiveRadiance+=vec3(.04)*on*uK;'}`,
          )
      }
      m.customProgramCacheKey = () => n
    }
    if (/^(shell|inner|fanframe|capm|net.|sleeve.|tubem)$/.test(n)) this._grad(m, /^(sleeve|tube)/.test(n) ? 1 : 0)
    return (this.mats[n] = m)
  }
  // sơn chuyển màu: k = 0 theo cả thùng, k = 1 theo sợi dây (đổi màu nhanh hơn)
  _grad(m, k) {
    const g = (m.userData.g = { value: ['#fff', '#fff', '#fff'].map((x) => new THREE.Color(x)) })
    m.color.set('#fff')
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uG = g
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vG;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvG=(modelMatrix*vec4(transformed,1.)).xyz;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vG;uniform vec3 uG[3];')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
float gt=${k ? 'abs(fract(vG.x*.42+vG.y*.5)*2.-1.)' : '1.-clamp((vG.y/4.9)*.62+((vG.x+2.4)/4.8)*.38,0.,1.)'};
vec3 gc=gt<.5?mix(uG[0],uG[1],smoothstep(0.,1.,gt*2.)):mix(uG[1],uG[2],smoothstep(0.,1.,gt*2.-1.));
float gf=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.2);
diffuseColor.rgb*=mix(gc,uG[2],gf*${k ? '.2' : '.55'});`,
        )
    }
    m.customProgramCacheKey = () => 'grad' + k + m.name.slice(0, 3)
  }
  paint(n, cs, keep = 1, to = null) {
    const g = this.mats[n]?.userData.g
    if (g)
      g.value.forEach((c, i) => {
        c.set(cs[i])
        if (to) c.lerp(new THREE.Color(to), 1 - keep)
      })
  }
  now(g) {
    const T = { shell: SHELLS, light: LIGHTS, cable: CABLES }[g],
      k = this.look[g]
    return T[k] ? k : this.build?.mix?.[g] || { shell: 'den', light: 'keo', cable: 'keo' }[g]
  }
  setLook(l) {
    Object.assign(this.look, l)
    if (!this.scene) return
    const { colors: c, dark } = SHELLS[this.now('shell')],
      w = CABLES[this.now('cable')].colors,
      M = this.mats,
      set = (n, v) => M[n]?.color.set(v)
    this.paint('shell', c)
    this.paint('inner', c, dark ? 0.62 : 0.5, dark ? '#4a4b55' : '#eef3ff')
    this.paint('fanframe', c, dark ? 0.8 : 0.7, dark ? '#0e0f13' : '#ffffff')
    this.paint('capm', c)
    for (const k of 'ABC') this.paint('net' + k, c, dark ? 0.7 : 0.85, dark ? '#5a5c68' : '#ffffff')
    this.paint('sleeveA', w)
    this.paint('sleeveB', [w[2], w[0], w[1]], 0.3, '#ffffff')
    this.paint('ramcap', w)
    for (const n of ['shell', 'capm', 'inner', 'fanframe'])
      if (M[n]) {
        M[n].metalness = n === 'inner' ? 0.1 : 0.3
        M[n].roughness = n === 'inner' ? 0.5 : 0.3
      }
    this.paint('tubem', w, 0.42, '#ffffff')
    set('hubm', dark ? '#060609' : '#f4f6fb')
    M.hubm.metalness = dark ? 0.9 : 0.05
    M.hubm.roughness = dark ? 0.12 : 0.35
    set('fanoff', dark ? '#141519' : c[0])
    set('fanoffb', dark ? '#33353f' : '#f4f6ff')
    LIGHTS[this.now('light')].colors.forEach((v, i) => this.u.uC.value[i].set(v))
    this._partColors()
    this.dirty(false)
  }
  // màu riêng của từng món theo sản phẩm đang chọn
  _partColors() {
    const c = this.build?.colors || {},
      M = this.mats,
      set = (n, v) => v && M[n]?.color.set(v)
    set('ramshell', c.ram || '#dfe3ea')
    set('gpushell', c.gpu || '#dfe3ea')
    set('gpuacc', c.gpuAcc || '#8d8d8d')
    set('sink', c.board || '#c6c6c6')
    set('ssdlab', c.ssd || '#393939')
    set('finm', c.fin || '#b9bcc2')
    set('pipem', c.fin === '#1b1b1e' ? '#232327' : '#c9c6c0')
    set('towcap', '#161618')
    set('pumpm', '#141417')
    // RAM không có đèn thì nắp sơn cùng màu dây, không phát sáng
    for (const m of this.caps || []) m.userData.mat = c.ramGlow === false ? M.ramcap : M.rgb
    // quạt nào không có đèn thật thì để nhựa trơn
    const f = CASES[this.build?.case || 'xr'].fans,
      off = (n) =>
        /^ffan/.test(n) ? !f[0] : /^rfan/.test(n) ? !f[1] : /^(aio|tower)/.test(n) ? c.coolGlow === false : false
    for (const [m, o] of this.leds || []) {
      const x = off(m.userData.part) && !/^aio_g/.test(m.name)
      m.userData.mat = x ? (o.name === 'blade' ? M.fanoffb : M.fanoff) : o
    }
    for (const h of this.halos || []) h.userData.off = off(h.userData.part)
    if (this.meshes) this._ghosts()
  }
  setBuild(b, fly) {
    const old = this.build || {}
    this.build = { cooler: 'tower', gpu: 'gpu2', ram: 2, board: 'board', case: 'xr', ...b }
    if (!CASES[this.build.case]) this.build.case = 'xr'
    if (!this.scene) return
    const on = this.build,
      kc = on.case,
      C = CASES[kc],
      want = {
        board: on.board === 'board',
        boardm: on.board === 'boardm',
        tower: on.cooler === 'tower',
        tower2: on.cooler === 'tower2',
        aio: on.cooler === 'aio',
        gpu2: on.gpu === 'gpu2',
        gpu3: on.gpu === 'gpu3',
        ram2: on.ram > 1,
      }
    for (const [n, v] of Object.entries(want)) this.parts[n].want = v
    for (const n in this.parts) if (OWN.test(n)) this.parts[n].want = n.endsWith('_' + kc)
    // gốc mô hình là góc trên phía sau, nên thùng cao thấp dài ngắn thì dời cả máy cho chạm bàn và nằm giữa
    this.soft.scale.set(C.D * 1.62, C.W * 1.75, 1)
    const dual = /^(h9|y70|cubi2)$/.test(kc),
      y1 = kc === 'cubi2' ? 1.5 : dual ? 1.55 : 0.83
    this.root.position.set(2.35 - C.D / 2, C.H - 4.55, y1 - C.W / 2)
    const psu = this.parts.psu
    if (dual) {
      psu.base.set(-1.45, 4.55 - C.H + 1.75, -0.62)
      psu.q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
      psu.off = V(2.7, 3.1, -1.6)
    } else {
      psu.base.set(-1.52, 4.55 - C.H + C.ft + 0.93, 0.36)
      psu.q.setFromEuler(new THREE.Euler(Math.PI, 0, 0))
      psu.off = V(-1.2, -0.2, 3.4)
    }
    // góc vát của Cubi II hẹp nên tản nước lùi vào trong một chút
    const aio = this.parts.aio
    aio.b0 ||= aio.base.clone()
    aio.base.copy(aio.b0)
    if (kc === 'cubi2') aio.base.add(V(-0.07, 0, -0.07))
    // HYTE Y70: VGA dựng đứng sát kính, quạt quay ra ngoài
    for (const n of ['gpu2', 'gpu3']) {
      const p = this.parts[n]
      p.b0 ||= p.base.clone()
      p.q0 ||= p.q.clone()
      p.base.copy(p.b0)
      p.q.copy(p.q0)
      if (C.up) {
        p.base.set(p.b0.x + 0.06, 1.02, 0.62)
        p.q.identity()
      }
      p.o.traverse((m) => {
        if (/^sleeve/.test(m.userData.mat?.name || '')) m.visible = !C.up
      })
    }
    if (old.case !== kc || old.glow !== on.glow || !this.lk) {
      this.lk = 1
      this.setLook({})
    }
    for (const n in this.parts) this.parts[n].rej = 0
    const has = b.present,
      miss = (this.miss = new Set())
    if (has) {
      const no = (k, ...n) => {
        if (!has.includes(k)) n.forEach((x) => miss.add(x))
      }
      no('CPU', 'cpu')
      no('MAINBOARD', 'board', 'boardm')
      no('RAM', 'ram1', 'ram2')
      no('STORAGE', 'ssd')
      no('PSU', 'psu', 'cables')
      no('MAINBOARD', 'cables')
      no('GPU', 'gpu2', 'gpu3')
      no('COOLER', 'tower', 'tower2', 'aio')
      no('CASE', 'case_' + kc, 'rfan_' + kc, 'ffan_' + kc)
    }
    for (const n of ['glass_' + kc, 'front_' + kc]) this.parts[n].want = !miss.size
    this.onbuild?.(this.build)
    this._partColors()
    if (fly && !calm)
      for (const n of [].concat(fly)) {
        const p = this.parts[n]
        if (p) p.fly = 1
      }
    this.dirty()
  }
  // món không lắp được: đưa vào, chạm rồi bật ra, tô đỏ
  reject(names, b) {
    if (!this.scene) return
    this.setBuild(b)
    for (const n in this.parts) this.parts[n].rej = 0
    for (const n of names) if (this.parts[n] && !/^(glass|front|case)_/.test(n)) this.parts[n].rej = 1
    if (names.some((n) => /^(glass|front|case)/.test(n))) this.parts['case_' + this.build.case].rej = 1
    this._ghosts()
    this.dirty()
  }
  // món nào ứng với loại linh kiện nào
  names(k) {
    const b = this.build || {}
    return (
      {
        CPU: ['cpu'],
        MAINBOARD: [b.board],
        RAM: ['ram1', 'ram2'],
        GPU: [b.gpu],
        STORAGE: ['ssd'],
        PSU: ['psu'],
        COOLER: [b.cooler],
        CASE: ['case', 'glass', 'front', 'ffan', 'rfan'].map((n) => n + '_' + b.case),
      }[k] || []
    )
  }
  kind(n) {
    return /^(case|[fr]fan)_/.test(n) ? 'CASE' : PLAN.find((p) => p[0] === n)?.[2] || ''
  }
  // đang chiếu phim lắp ráp, đang bay món vào hoặc thanh kéo chưa tới cuối thì chờ xong mới làm nổi món được chỉ tới,
  // nếu không các món khác mờ đi giữa chừng
  setFocus(k) {
    this.nextFocus = k
    if (k && this.playing()) return
    if (this.focus === k) return
    this.focus = k
    if (this.scene) this._ghosts()
    this.dirty()
  }
  playing() {
    return Boolean(this.anim) || this.asm < 1 || Object.values(this.parts).some((p) => p.fly > 0 || p.rej > 0)
  }
  setSolo(k, inside) {
    this.solo = k
    this.inside = inside
    if (this.scene) this._ghosts()
    this.dirty()
  }
  _ghosts() {
    const on = this.focus && this.names(this.focus),
      solo = this.solo && this.names(this.solo)
    for (const m of this.meshes) {
      const hit =
        (on ? on.includes(m.userData.part) : solo && this.inside ? solo.includes(m.userData.part) : true) &&
        !(this.miss?.has(m.userData.part) && !solo)
      m.material = hit ? m.userData.mat : this.ghost
      m.castShadow = hit && !/^(glass|net)/.test(m.userData.mat.name)
    }
    for (const m of this.meshes)
      if (this.parts[m.userData.part].rej > 0) {
        m.material = this.badm
      }
    this.dimmed = !!(on || (solo && this.inside))
  }
  mount(box, opts = {}) {
    for (const n in this.parts) {
      this.parts[n].fly = 0
      this.parts[n].rej = 0
    }
    this.box = box
    this.opts = { yaw: 0.72, pitch: 0.2, fit: 1, ...opts }
    this.expTo = this.exp = this.expRaw = opts.exp || 0
    this.nextFocus = null
    this.focus = null
    this.solo = opts.solo || null
    this.inside = false
    this.yawTo = this.opts.yaw
    this.pitchTo = this.opts.pitch
    this.yaw = this.yawTo
    this.pitch = this.pitchTo
    this.zoomTo = this.zoom = 1
    return this.load().then(() => {
      if (this.box !== box || !box.isConnected) return false
      box.append(this.el)
      this.el.setAttribute('aria-label', opts.label || 'Máy tính 3D, dùng phím mũi tên trái phải để xoay')
      this.io.disconnect()
      this.io.observe(this.el)
      this.ro.disconnect()
      this.ro.observe(box)
      this.seen = true
      this._ghosts()
      this.size()
      this.frame(0, true)
      this.wake()
      return true
    })
  }
  size() {
    if (!this.box) return
    const w = this.box.clientWidth,
      h = this.box.clientHeight
    if (!w || !h) return
    this.inset = parseFloat(getComputedStyle(this.box).getPropertyValue('--inset')) || 0
    this.r.setPixelRatio(
      this.lite ? 0.8 : Math.min(devicePixelRatio || 1, SHARPNESS[this.level]),
    )
    this.r.setSize(w, h, false)
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
    this.dirty(false)
    if (!this.run) this.frame(0)
  }
  // vẽ lại. moved = false khi chỉ đổi màu hay góc nhìn: bóng đổ vẫn như cũ nên khỏi tính lại
  dirty(moved = true) {
    this.still = 0
    if (this.scene) {
      if (moved) this.r.shadowMap.needsUpdate = true
      this.touch()
    }
  }
  touch() {
    this.touched = performance.now()
    this.wake()
  }
  // ---- phim lắp ráp
  play(done) {
    this.anim = { t: 0, len: calm ? 0.01 : 5.2, done }
    this.power = 0
    this.wake()
  }
  setAsm(v) {
    this.anim = null
    this.asm = clamp(v)
    this.power = this.asm >= 1 && !this.miss?.size ? 1 : 0
    this.onasm?.(this.asm)
    this.dirty()
  }
  setPower(on) {
    this.powTo = on ? 1 : 0
    this.wake()
  }
  setDark(on) {
    this.darkTo = on ? 1 : 0
    this.wake()
  }
  setExplode(v) {
    this.expTo = v
    this.dirty()
  }
  order() {
    return PLAN.filter(([n]) => this.parts[n].want !== false).map((p) => p[0])
  }
  stepName(a = this.asm) {
    const o = this.order(),
      i = Math.min(o.length - 1, Math.floor(a * o.length))
    return a <= 0 ? null : a >= 1 ? 'xong' : base(o[i])
  }
  _input() {
    const c = this.el
    let d = null
    c.addEventListener('pointerdown', (e) => {
      d = { x: e.clientX, y: e.clientY, yaw: this.yawTo, p: this.pitchTo, mv: 0 }
      if (e.pointerType === 'mouse') {
        c.setPointerCapture(e.pointerId)
      }
      c.classList.add('is-grabbing')
    })
    addEventListener('pointermove', (e) => {
      if (!d) return
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y
      d.mv = Math.max(d.mv, Math.abs(dx) + Math.abs(dy))
      this.yawTo = this.solo && !this.inside ? d.yaw - dx * 0.009 : clamp(d.yaw - dx * 0.007, -1.05, 1.45)
      this.pitchTo = clamp(d.p + dy * 0.004, 0.02, 0.75)
      this.dirty(false)
    })
    const up = (e) => {
      if (d && d.mv < 6 && e.type === 'pointerup' && this.box?.contains(e.target)) this.opts.onpick?.(this.pick(e))
      d = null
      c.classList.remove('is-grabbing')
    }
    addEventListener('pointerup', up)
    addEventListener('pointercancel', () => {
      d = null
      c.classList.remove('is-grabbing')
    })
    c.addEventListener('pointermove', (e) => {
      if (d || e.pointerType !== 'mouse' || !this.opts.onhover || this.anim) return
      const k = this.pick(e)
      if (k !== this.hov) {
        this.hov = k
        c.style.cursor = k ? 'pointer' : ''
        this.opts.onhover(k)
      }
    })
    c.addEventListener('pointerleave', () => {
      if (this.hov) {
        this.hov = null
        this.opts.onhover?.(null)
      }
    })
    c.addEventListener('keydown', (e) => {
      const s = { ArrowLeft: -0.18, ArrowRight: 0.18 }[e.key]
      if (s) {
        e.preventDefault()
        this.yawTo = clamp(this.yawTo + s, -1.05, 1.45)
        this.dirty(false)
      }
    })
  }
  pick(e) {
    const b = this.el.getBoundingClientRect(),
      p = new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2)
    this.ray ||= new THREE.Raycaster()
    this.ray.setFromCamera(p, this.cam)
    const h = this.ray.intersectObjects(
      this.meshes.filter(
        (m) =>
          this.parts[m.userData.part].o.visible &&
          !/^(glass|net)/.test(m.userData.mat.name) &&
          !/^(cables)$/.test(m.userData.part),
      ),
      false,
    )[0]
    return h ? this.kind(h.object.userData.part) || null : null
  }
  // vị trí một món trên màn hình, tính theo % khung
  // Vị trí của một món trên khung, tính theo phần trăm. `lift` từ -1 (đáy món) tới 1 (đỉnh món).
  at(k, lift = 0) {
    const n = this.names(k)[0],
      p = this.parts[n]
    if (!p) return null
    if (!p.c) {
      const b = new THREE.Box3().setFromObject(p.o),
        top = b.getCenter(V(0, 0, 0)).setY(b.max.y)
      p.c = p.o.worldToLocal(b.getCenter(V(0, 0, 0)))
      p.up = p.o.worldToLocal(top).sub(p.c)
    }
    const v = p.o.localToWorld(p.c.clone().addScaledVector(p.up, lift)).project(this.cam)
    return [(v.x + 1) * 50, (1 - v.y) * 50]
  }
  wake() {
    if (this.run || !this.scene || !this.seen || document.hidden || !this.box?.isConnected) return
    this.run = true
    this.last = performance.now()
    this.t00 ||= this.last
    requestAnimationFrame((t) => this.loop(t))
  }
  loop(t) {
    if (!this.seen || document.hidden || !this.box?.isConnected) {
      this.run = false
      return
    }
    const next = () =>
      this.lite ? setTimeout(() => requestAnimationFrame((x) => this.loop(x)), 60) : requestAnimationFrame((x) => this.loop(x))
    if (this.drawn) this._pace(t - this.tick, t)
    this.tick = t
    this.drawn = false
    const since = t - this.last
    if (!this.lite && since < (this.moving ? BUSY_FRAME_MS : IDLE_FRAME_MS) - 4) {
      next()
      return
    }
    this.last = t
    const moving = (this.moving = this.frame(Math.min(this.lite ? 0.35 : 0.1, since / 1000)))
    this.drawn = true
    const alive = this.power > 0 && !calm && !this.lite && this.awake > 0
    if (moving || alive || (this.still = (this.still || 0) + 1) < 2) next()
    else this.run = this.drawn = false
  }
  // khung hình tới trễ nhiều lần liền thì giảm độ nét một bậc; máy không có card đồ họa thì bỏ luôn bóng đổ
  _pace(ms, t) {
    this.slow = (this.slow || 16) * 0.85 + Math.min(ms, 400) * 0.15
    if (!this.lite && t - this.t00 > 1500 && this.slow > 90) {
      this.lite = true
      this.key.castShadow = false
      this.halos.forEach((h) => {
        h.visible = false
      })
      this.size()
      return
    }
    this.lag = this.slow > SLOW_FRAME_MS ? (this.lag || 0) + 1 : 0
    if (this.lag > SLOW_FRAMES && this.level < SHARPNESS.length - 1) {
      this.level++
      this.lag = 0
      this.slow = 16
      this.size()
    }
  }
  frame(dt, snap) {
    const k = snap ? 1 : 1 - Math.exp(-dt * 7)
    let mv = false,
      moved = false // moved: có món đổi chỗ, phải tính lại bóng đổ
    const to = (a, b) => {
      const d = b - a
      if (Math.abs(d) < 0.0006) return b
      mv = true
      return a + d * k
    }
    if (this.anim) {
      const a = this.anim
      a.t += dt
      this.asm = clamp(a.t / a.len)
      mv = moved = true
      this.onasm?.(this.asm)
      if (this.asm >= 1) {
        this.anim = null
        this.powTo = this.miss?.size ? 0 : 1
        a.done?.()
      }
    }
    if (this.powTo != null) {
      const s = (dt / 1.3) * (this.powTo ? 1 : -2.2)
      this.power = clamp(this.power + (calm ? Math.sign(s) : s))
      if (this.power === this.powTo) this.powTo = null
      mv = true
    }
    if (this.expRaw !== this.expTo) {
      const s = calm || snap ? 1 : dt / EXPLODE_SECONDS
      this.expRaw = this.expTo > this.expRaw ? Math.min(this.expTo, this.expRaw + s) : Math.max(this.expTo, this.expRaw - s)
      this.exp = smooth(this.expRaw)
      mv = moved = true
    }
    if (this.nextFocus !== this.focus && !this.playing()) this.setFocus(this.nextFocus)
    this.dark = to(this.dark, this.darkTo)
    this.yaw = to(this.yaw, this.yawTo)
    this.pitch = to(this.pitch, this.pitchTo)
    // để yên thì quạt và đèn chậm dần rồi đứng, có thao tác lại chạy tiếp
    const rest = !this.anim && performance.now() - (this.touched ?? 0) > REST_AFTER_MS
    this.awake = clamp((this.awake ?? 1) + (rest ? -dt / 1.5 : dt / 0.6))
    this.t += dt * this.awake
    this.u.uT.value = calm ? 0 : this.t
    this.u.uP.value = this.power
    const white = this.now('light') === 'trang' ? 0.5 : 1
    this.u.uK.value = (1 + this.dark * 0.35) * (white < 1 ? 0.62 : 1)
    if (!calm) for (const s of this.spin) s.rotation.z += dt * 7 * this.power * this.awake
    // vị trí từng món
    const o = this.order(),
      N = o.length,
      solo = this.solo && !this.inside ? this.names(this.solo) : null
    for (const n in this.parts) {
      const p = this.parts[n]
      let q = 1
      const i = o.indexOf(n)
      if (/^case_/.test(n) && p.want === false) {
        p.o.visible = false
        continue
      }
      if (!/^case_/.test(n)) {
        if (i < 0) {
          p.o.visible = false
          continue
        }
        const w = 2.4 / N,
          s = (i / N) * (1 - w)
        q = ease(clamp((this.asm - s) / w))
      }
      let hit = null
      if (p.rej > 0) {
        p.rej = Math.max(0, p.rej - dt / (calm ? 0.9 : 1.7))
        mv = moved = true
        const r = 1 - p.rej
        hit = /^case_/.test(n) || calm ? 0 : r < 0.4 ? 1 - 0.7 * ease(r / 0.4) : 0.3 + 0.7 * ease((r - 0.4) / 0.6)
        if (!p.rej) {
          this.rejDone = true
        }
        q = 1
      }
      if (p.fly) {
        p.fly = Math.max(0, p.fly - dt / 0.85)
        q = Math.min(q, ease(1 - p.fly))
        mv = moved = true
      }
      // tách rời: món lắp sau cùng (kính, mặt trước) ra trước, mainboard ra sau cùng; ráp lại thì ngược lại
      const turn = N > 1 ? 1 - i / (N - 1) : 0,
        out = smooth(clamp((this.expRaw - turn * EXPLODE_STAGGER) / (1 - EXPLODE_STAGGER)))
      const f = hit ?? Math.max(1 - q, out * (/^(glass|front)/.test(n) ? 0.8 : 1))
      if (solo && solo.includes(n) && !OWN.test(n)) {
        p.o.quaternion.identity()
      } else p.o.quaternion.copy(p.q)
      p.o.visible = (solo ? solo.includes(n) : true) && q > 0
      p.o.position.copy(p.base)
      if (!solo) p.o.position.addScaledVector(p.off, f)
      else if (n === 'ram2') p.o.position.copy(this.parts.ram1.base).add(V(0.1, 0, -0.36))
    }
    if (this.rejDone) {
      this.rejDone = false
      const b = this.opts.build?.()
      if (b) this.onrejected?.()
      this._ghosts()
    }
    this.mats.sleeveA.visible = this.mats.sleeveB.visible = !solo
    const L = 1 - this.dark
    this.key.intensity = 0.1 + 1.75 * L
    this.rim.intensity = 0.05 + 0.95 * L
    this.scene.environmentIntensity = 0.1 + 0.5 * L
    this.floor.material.opacity = 0.06 + 0.08 * L
    this.ghost.color.set(this.dark > 0.5 ? '#ffffff' : '#2b4a73')
    this.soft.material.opacity =
      (solo && this.solo !== 'CASE') || this.miss?.has('case_' + this.build.case) ? 0 : 0.55 * (1 - 0.8 * this.exp)
    const C = this.u.uC.value,
      col = (h) => {
        h = (((h % 1) + 1) % 1) * 4
        const i = Math.floor(h)
        return new THREE.Color().lerpColors(C[i], C[(i + 1) % 4], h - i)
      }
    this.pl.forEach((l, i) => {
      l.color.copy(col(i * 0.3 - this.u.uT.value * 0.1))
      l.intensity = solo
        ? 0
        : white *
          this.power *
          ((SHELLS[this.now('shell')].dark ? 5.4 : this.now('light') === 'bien' ? 9 : 3.9) + this.dark * 11) *
          (this.dimmed ? 0.3 : 1)
    })
    this.halos.forEach((h, i) => {
      h.material.color.copy(col(i * 0.11 - this.u.uT.value * 0.1))
      h.material.opacity = this.dimmed || solo || h.userData.off ? 0 : this.power * (0.2 + 0.34 * this.dark)
    })
    this.pool.material.color.copy(col(0.4 - this.u.uT.value * 0.1))
    this.pool.material.opacity = solo || this.dimmed ? 0 : this.power * 0.55 * this.dark
    // máy quay
    const K = CASES[this.build.case]
    let tx = 0.05,
      ty = K.H / 2 - 0.03,
      tz = 0.1,
      hw = Math.max(3.05, K.D * 0.5 + K.W * 0.32),
      hh = K.H * 0.59
    if (solo) {
      const b = (this.sb ||= {})
      let q = b[this.solo + solo + this.build.case]
      if (!q) {
        const x = new THREE.Box3()
        // khung cha chưa vẽ lần nào thì matrixWorld còn cũ, hộp bị lệch và món hiện lệch khỏi khung
        this.scene.updateMatrixWorld()
        solo.forEach((n) => this.parts[n].o.visible && x.expandByObject(this.parts[n].o))
        const c = x.getCenter(V(0, 0, 0)),
          z = x.getSize(V(0, 0, 0))
        q = b[this.solo + solo + this.build.case] = [c, Math.hypot(z.x, z.z) / 2, z.length() / 2, x.min.y]
      }
      tx = q[0].x
      ty = q[0].y
      tz = q[0].z
      hw = Math.max(q[1], q[2]) * 1.1
      hh = q[2] * 1.02
      this.floor.position.y = this.solo === 'CASE' ? -0.01 : q[3] - 0.02
    } else this.floor.position.y = -0.01
    const e = this.exp
    hw += e * (this.box?.clientWidth > 640 ? 4.4 : 2.5)
    hh += e * 1.75
    tz += e * 1.2
    ty += e * 0.62
    const tan = Math.tan((this.cam.fov * Math.PI) / 360),
      // máy nguyên nằm trong phần khung còn trống (CSS chừa `--inset` bên trái cho chữ), tách ra thì dùng cả khung
      inset = this.inset * (1 - e),
      d = (Math.max(hh / tan, hw / (tan * this.cam.aspect * (1 - inset))) * 1.06) / this.opts.fit + (solo ? 0.2 : 1.4),
      y =
        this.yaw +
        (this.opts.sway && !calm ? Math.sin(this.t * 0.35) * 0.07 : 0) +
        (solo && !calm && this.opts.spin ? this.t * 0.35 : 0),
      h = this.pitch
    this.cam.position.set(tx + Math.sin(y) * Math.cos(h) * d, ty + Math.sin(h) * d, tz + Math.cos(y) * Math.cos(h) * d)
    this.cam.lookAt(tx, ty, tz)
    const { clientWidth: bw, clientHeight: bh } = this.box
    if (inset > 0) this.cam.setViewOffset(bw, bh, (-inset / 2) * bw, 0, bw, bh)
    else if (this.cam.view?.enabled) this.cam.clearViewOffset()
    if (moved) this.r.shadowMap.needsUpdate = true
    this.r.render(this.scene, this.cam)
    this.opts.onframe?.(this)
    return mv
  }
}
