export function openMicrophone(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return Promise.reject(new DOMException("마이크를 사용할 수 없어요.", "SecurityError"))
  }
  const preferred: MediaStreamConstraints = {
    audio: {
      echoCancellation: { ideal: false },
      noiseSuppression: { ideal: false },
      autoGainControl: { ideal: false },
      channelCount: { ideal: 1 },
    },
    video: false,
  }
  return navigator.mediaDevices.getUserMedia(preferred).catch((error: unknown) => {
    if (error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError")) {
      throw error
    }
    return navigator.mediaDevices.getUserMedia({ audio: true, video: false })
  })
}

export function describeMicError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ""
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  const homeApp =
    window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    if (homeApp) {
      return ios
        ? "마이크가 있어야 음을 들을 수 있어요. 앱을 완전히 닫았다 다시 열고 마이크 「허용」을 눌러 주세요. 계속 안 되면 설정 › Safari › 마이크 를 「확인」 또는 「허용」으로 바꿔 주세요."
        : "마이크가 있어야 음을 들을 수 있어요. 휴대폰 설정 › 애플리케이션 › 수드 밴드 튜너(또는 Chrome) › 권한 › 마이크 를 허용해 주세요."
    }
    return ios
      ? "마이크가 있어야 음을 들을 수 있어요. 주소창 왼쪽 아이콘에서 마이크를 허용해 주세요. 아이폰은 보안 연결(HTTPS)에서만 마이크를 열 수 있어요."
      : "마이크가 있어야 음을 들을 수 있어요. 주소창의 자물쇠를 눌러 마이크를 허용해 주세요."
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "마이크를 찾을 수 없어요."
  if (name === "NotReadableError" || name === "TrackStartError") return "다른 앱이 마이크를 쓰고 있어요."
  if (name === "SecurityError") return "마이크는 보안 연결(HTTPS)에서만 쓸 수 있어요."
  return "마이크를 열지 못했어요. 한 번 더 눌러 주세요."
}
