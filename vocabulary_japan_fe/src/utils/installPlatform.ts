export type InstallPlatform = 'ios-safari' | 'chromium' | 'unsupported';

interface Device {
  userAgent: string;
  maxTouchPoints: number;
  /** Trình duyệt có sự kiện beforeinstallprompt. */
  hasInstallPrompt: boolean;
}

/** Trình duyệt này cài app bằng cách nào (FR-092). iPad mới tự nhận là Macintosh nên xét thêm cảm ứng. */
export function installPlatform({ userAgent, maxTouchPoints, hasInstallPrompt }: Device): InstallPlatform {
  const isIos = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  // Trình duyệt khác và trình duyệt trong app (Zalo, Facebook) trên iOS không có dạng "Version/… Safari/".
  if (isIos) {
    const isSafari = /Version\/.*Safari\//.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA|Zalo|FBAN|FBAV/.test(userAgent);
    return isSafari ? 'ios-safari' : 'unsupported';
  }
  return hasInstallPrompt ? 'chromium' : 'unsupported';
}

export function currentInstallPlatform(): InstallPlatform {
  return installPlatform({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    hasInstallPrompt: 'onbeforeinstallprompt' in window,
  });
}
