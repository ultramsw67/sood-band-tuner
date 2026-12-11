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
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return ios
      ? "마이크가 있어야 음을 들을 수 있어요. 주소창 왼쪽 아이콘에서 마이크를 허용해 주세요. 아이폰은 보안 연결(HTTPS)에서만 마이크를 열 수 있어요."
      : "마이크가 있어야 음을 들을 수 있어요. 주소창의 자물쇠를 눌러 마이크를 허용해 주세요."
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "마이크를 찾을 수 없어요."
  if (name === "NotReadableError" || name === "TrackStartError") return "다른 앱이 마이크를 쓰고 있어요."
  if (name === "SecurityError") return "마이크는 보안 연결(HTTPS)에서만 쓸 수 있어요."
  return "마이크를 열지 못했어요. 한 번 더 눌러 주세요."
}
