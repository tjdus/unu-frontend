const SAME_ORIGIN_BASE = "https://same-origin.invalid";

/**
 * 로그인 후 돌아갈 경로를 같은 사이트 안의 경로로만 제한한다.
 * "/\evil.com"처럼 브라우저가 "//evil.com"(다른 사이트)으로 해석하는 값을 막기 위해
 * 문자열 검사만 하지 않고 실제 URL로 해석해 origin을 비교한다.
 */
export function toSafeRedirect(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/")) return null;
  // 역슬래시와 제어문자(탭·줄바꿈 등)는 브라우저가 무시하거나 "/"로 바꿔 해석하므로 거부한다.
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;

  try {
    const url = new URL(value, SAME_ORIGIN_BASE);
    if (url.origin !== SAME_ORIGIN_BASE) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
