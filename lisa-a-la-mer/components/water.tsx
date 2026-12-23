'use client'

import { useEffect, useRef } from 'react'

const FRAG = `precision mediump float;uniform vec2 r;uniform float t;uniform vec3 c;
void main(){vec2 p=gl_FragCoord.xy/r.y*6.2831*1.1-250.;vec2 i=p;float k=1.,s=.005;
for(int n=0;n<5;n++){float T=t*(1.-3.5/float(n+1));i=p+vec2(cos(T-i.x)+sin(T+i.y),sin(T-i.y)+cos(T+i.x));k+=1./length(vec2(p.x/(sin(i.x+T)/s),p.y/(cos(i.y+T)/s)));}
k=1.17-pow(k/5.,1.4);float v=clamp(pow(abs(k),9.),0.,1.);gl_FragColor=vec4(c*v,v);}`

/** Sunlight moving through shallow water. Decorative; pauses off screen and holds still for reduced motion. */
export function Water({ className = '', color = [0.86, 0.91, 0.83] }: { className?: string; color?: [number, number, number] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [cr, cg, cb] = color
  useEffect(() => {
    const el = ref.current
    const gl = el?.getContext('webgl', { premultipliedAlpha: false, antialias: false, powerPreference: 'low-power' })
    if (!el || !gl) return
    const shader = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s }
    const prog = gl.createProgram()!
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'))
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const at = (n: string) => gl.getUniformLocation(prog, n)
    gl.uniform3f(at('c'), cr, cg, cb)
    const time = at('t'), res = at('r')
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0, last = 0, visible = false
    const draw = (now: number) => {
      gl.uniform1f(time, 23 + now * 0.00032)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const loop = (now: number) => {
      if (now - last > 40) { last = now; draw(now) } // ~24 fps is plenty for light on water
      frame = visible ? requestAnimationFrame(loop) : 0
    }
    const size = () => {
      const w = Math.max(1, Math.round(el.clientWidth / 2.5)), h = Math.max(1, Math.round(el.clientHeight / 2.5))
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h }
      gl.viewport(0, 0, w, h); gl.uniform2f(res, w, h); draw(last)
    }
    const ro = new ResizeObserver(size); ro.observe(el)
    const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible && !still && !frame) frame = requestAnimationFrame(loop) })
    io.observe(el)
    return () => { visible = false; cancelAnimationFrame(frame); ro.disconnect(); io.disconnect() }
  }, [cr, cg, cb])
  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />
}
