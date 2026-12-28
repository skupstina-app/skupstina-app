// Which "add to home screen" card a phone gets (js/74-install-card.js), pasted into the page at /*@instalacija*/ by build.mjs, tested in test/instalacija.test.mjs.

/** "ios": the Share steps | "chrome": Google Chrome, whose menu steps we know | "other": another Android browser, look for "Instaliraj" in
    its menu, else Google Chrome | "inapp": inside Instagram, Facebook..., only Google Chrome helps | "": no card.
    Any Android browser that offers its own prompt (`beforeinstallprompt`: Chrome, Brave, Samsung Internet...) gets one tap instead of steps. */
export function installKind(ua, { mac = false, brave = false } = {}) {
  ua = String(ua || "");
  const inapp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|LinkedInApp|TikTok|musical_ly|BytedanceWebview|Snapchat|Viber|; wv\)/.test(ua);
  if (/iP(hone|ad|od)/.test(ua) || mac) return inapp ? "" : "ios";
  if (!/Android/.test(ua)) return "";
  if (inapp) return "inapp";
  if (brave || !/Chrome\/\d/.test(ua) || /SamsungBrowser|EdgA?\/|OPR\/|OPT\/|OPX\/|Opera|Firefox|Brave|Vivaldi|YaBrowser|UCBrowser|DuckDuckGo|Ddg\/|MiuiBrowser|HuaweiBrowser|HeyTapBrowser|VivoBrowser|Whale\/|Puffin|Version\/\d/.test(ua)) return "other";
  return "chrome";
}

/** Android link that opens the site in Google Chrome; ?a2hs=1 shows the card there right away, already past "Kako?". */
export const chromeLink = (host) => `intent://${host}/?a2hs=1#Intent;scheme=https;package=com.android.chrome;end`;
