// 새 버전 알림: 쓰는 중에 저절로 새로 고치지 않고, 「새 버전이 있어요」 안내를 띄운다
import { registerSW } from "virtual:pwa-register"

let ready = false
let doUpdate: ((reload?: boolean) => Promise<void>) | null = null
const listeners = new Set<() => void>()

export function startUpdates(): void {
  doUpdate = registerSW({
    immediate: true,
    onNeedRefresh() {
      ready = true
      for (const listener of listeners) listener()
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return
      // 홈 화면 앱을 오래 켜 둘 때도 새 버전을 찾도록: 앱으로 돌아올 때와 1시간마다 확인
      const check = () => void registration.update().catch(() => undefined)
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check()
      })
      window.setInterval(check, 60 * 60 * 1000)
    },
  })
}

export function onUpdateReady(listener: () => void): () => void {
  listeners.add(listener)
  if (ready) listener()
  return () => listeners.delete(listener)
}

export function applyUpdate(): void {
  if (doUpdate) void doUpdate(true)
  else window.location.reload()
}
