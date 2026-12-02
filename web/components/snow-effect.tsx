"use client"

import { useEffect, useRef } from "react"

interface Flake {
  x: number
  y: number
  r: number
  speed: number
  drift: number
  phase: number
  opacity: number
}

export default function SnowEffect() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // 접근성: 움직임 줄이기 설정 시 애니메이션 비활성화
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    let width = 0
    let height = 0
    let flakes: Flake[] = []
    let raf = 0

    const makeFlake = (initial: boolean): Flake => ({
      x: Math.random() * width,
      y: initial ? Math.random() * height : -10,
      r: Math.random() * 2.5 + 1,
      speed: Math.random() * 0.8 + 0.4,
      drift: Math.random() * 0.6 + 0.2,
      phase: Math.random() * Math.PI * 2,
      opacity: Math.random() * 0.5 + 0.4,
    })

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.min(120, Math.floor(width / 12))
      flakes = Array.from({ length: count }, () => makeFlake(true))
    }

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height)
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]
        f.y += f.speed
        f.x += Math.sin(t / 1000 + f.phase) * f.drift
        if (f.y > height + 10) flakes[i] = makeFlake(false)
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        // 흰 배경에서도 보이도록 은은한 테두리/그림자
        ctx.fillStyle = `rgba(255,255,255,${f.opacity})`
        ctx.shadowColor = "rgba(120,160,210,0.6)"
        ctx.shadowBlur = 3
        ctx.fill()
      }
      raf = requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener("resize", resize)
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40"
    />
  )
}
