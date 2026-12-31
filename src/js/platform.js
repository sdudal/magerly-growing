// "ios", "android" or "desktop"
export function detectPlatform() {
  const { userAgent, maxTouchPoints } = navigator;
  // An iPad says it is a Mac, but no Mac has a touch screen
  if (/iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'ios';
  return /android/i.test(userAgent) ? 'android' : 'desktop';
}
