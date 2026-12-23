// The real constellation, projected from catalog positions (RA hours, Dec degrees, magnitude).
const STARS = {
  algedi: [20.301, -12.54, 3.6], dabih: [20.35, -14.78, 3.1], rho: [20.481, -17.81, 4.8], psi: [20.768, -25.27, 4.1],
  omega: [20.863, -26.92, 4.1], a24: [21.119, -25.01, 4.5], zeta: [21.444, -22.41, 3.7], epsilon: [21.618, -19.47, 4.5],
  deneb: [21.784, -16.13, 2.8], nashira: [21.668, -16.66, 3.7], iota: [21.371, -16.83, 4.3], theta: [21.099, -17.23, 4.1],
} as const
const PATH = ['algedi', 'dabih', 'rho', 'psi', 'omega', 'a24', 'zeta', 'epsilon', 'deneb', 'nashira', 'iota', 'theta', 'dabih'] as const

const project = ([ra, dec]: readonly number[]) => [-(ra - 21.04) * 15 * Math.cos((dec * Math.PI) / 180), -(dec + 19.7)] as const

/** Stars and connecting line inside a 100 × 70 box. */
export const stars = Object.entries(STARS).map(([name, s]) => {
  const [x, y] = project(s)
  return { name, x: +(50 + x * 3.9).toFixed(2), y: +(35 + y * 3.9).toFixed(2), r: +(2.1 - s[2] * 0.33).toFixed(2) }
})
export const line = PATH.map((n, i) => { const s = stars.find((x) => x.name === n)!; return `${i ? 'L' : 'M'}${s.x} ${s.y}` }).join('')

export const constellationSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 70" width="1000" height="700"><path d="${line}" fill="none" stroke="${color}" stroke-width=".35" opacity=".6"/>${stars.map((s) => `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${color}"/>`).join('')}</svg>`
