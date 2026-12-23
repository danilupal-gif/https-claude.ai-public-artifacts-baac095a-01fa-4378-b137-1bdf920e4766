'use client'

import { useEffect, useRef } from 'react'

const FRAG = `precision highp float;varying vec2 v;uniform sampler2D s;uniform vec2 o,k;uniform float a;uniform vec3 p[8];
void main(){vec2 d=vec2(0.);float l=0.;float water=smoothstep(.485,.56,o.y+v.y*k.y);
for(int i=0;i<8;i++){if(p[i].z<0.)continue;vec2 q=vec2((v.x-p[i].x)*a,(v.y-p[i].y)*2.7);float r=length(q)+1e-4,f=r-p[i].z*.30,e=exp(-f*f*130.)*exp(-p[i].z*1.15);d+=q/r*sin(f*58.)*e;l+=cos(f*58.)*e;}
vec2 u=o+(v+d*water*vec2(.020/a,.014))*k;vec3 c=texture2D(s,u).rgb;gl_FragColor=vec4(c*(1.+l*water*.75)+vec3(.20,.09,.06)*max(l,0.)*water*.5,1.);}`
const LIFE = 3.4

/** A picture of the bay whose water answers to touch. Without WebGL, or with reduced motion, it is simply the picture. */
export function RippleImage({ src, className = '' }: { src: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const wrap = box.current!
    const area = wrap.parentElement!
    const img = wrap.querySelector('img')!
    const canvas = wrap.querySelector('canvas')!
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let gl: WebGLRenderingContext | null = null
    let at: Record<string, WebGLUniformLocation | null> = {}
    let frame = 0, lastDrop = 0, next = 0
    const drops = Array.from({ length: 8 }, () => ({ x: 0, y: 0, t: -1e9 }))

    const setup = () => {
      if (gl || !img.complete || !img.naturalWidth) return !!gl
      gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
      if (!gl) return false
      const g = gl
      const shader = (type: number, text: string) => { const x = g.createShader(type)!; g.shaderSource(x, text); g.compileShader(x); return x }
      const prog = g.createProgram()!
      g.attachShader(prog, shader(g.VERTEX_SHADER, 'attribute vec2 q;varying vec2 v;void main(){v=vec2(q.x*.5+.5,.5-q.y*.5);gl_Position=vec4(q,0.,1.);}'))
      g.attachShader(prog, shader(g.FRAGMENT_SHADER, FRAG))
      g.linkProgram(prog)
      if (!g.getProgramParameter(prog, g.LINK_STATUS)) { gl = null; return false }
      g.useProgram(prog)
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer())
      g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
      g.enableVertexAttribArray(0)
      g.bindAttribLocation(prog, 0, 'q')
      g.vertexAttribPointer(g.getAttribLocation(prog, 'q'), 2, g.FLOAT, false, 0, 0)
      g.bindTexture(g.TEXTURE_2D, g.createTexture())
      g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, img)
      for (const [k, val] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, val)
      at = Object.fromEntries(['o', 'k', 'a', 'p'].map((n) => [n, g.getUniformLocation(prog, n)]))
      return true
    }
    const draw = () => {
      if (!gl) return
      const now = performance.now() / 1000
      if (drops.every((d) => now - d.t > LIFE)) { frame = 0; canvas.style.opacity = '0'; return }
      const w = wrap.offsetWidth, h = wrap.offsetHeight, scale = Math.min(1.5, devicePixelRatio)
      if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) { canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale) }
      gl.viewport(0, 0, canvas.width, canvas.height)
      // the same crop as object-fit: cover
      const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((n) => parseFloat(n) / 100)
      const fit = Math.max(w / img.naturalWidth, h / img.naturalHeight)
      const kx = w / (img.naturalWidth * fit), ky = h / (img.naturalHeight * fit)
      gl.uniform2f(at.k, kx, ky); gl.uniform2f(at.o, (1 - kx) * px, (1 - ky) * py); gl.uniform1f(at.a, w / h)
      gl.uniform3fv(at.p, drops.flatMap((d) => [d.x, d.y, now - d.t > LIFE ? -1 : now - d.t]))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      canvas.style.opacity = '1'
      frame = requestAnimationFrame(draw)
    }
    const drop = (x: number, y: number) => {
      if (!setup()) return
      drops[next] = { x, y, t: performance.now() / 1000 }
      next = (next + 1) % drops.length
      if (!frame) frame = requestAnimationFrame(draw)
    }
    const touch = (e: PointerEvent) => {
      const now = performance.now()
      if (e.type === 'pointermove' && now - lastDrop < 130) return
      lastDrop = now
      const r = wrap.getBoundingClientRect()
      drop((e.clientX - r.left) / r.width, Math.max(0.56, (e.clientY - r.top) / r.height))
    }
    // one drop as the bay comes into view, so people discover it
    const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { io.disconnect(); setTimeout(() => drop(0.62, 0.68), 500) } }, { threshold: 0.55 })
    io.observe(area)
    area.addEventListener('pointerdown', touch, { passive: true })
    area.addEventListener('pointermove', touch, { passive: true })
    return () => { io.disconnect(); cancelAnimationFrame(frame); area.removeEventListener('pointerdown', touch); area.removeEventListener('pointermove', touch); gl?.getExtension('WEBGL_lose_context')?.loseContext() }
  }, [])
  return (
    <div ref={box} className="slow-zoom absolute inset-0">
      <img src={src} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover ${className}`} />
      <canvas aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-0" />
    </div>
  )
}
