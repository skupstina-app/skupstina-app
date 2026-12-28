// Which "add to home screen" card a phone gets (js/74-install-card.js), pasted into the page at /*@instalacija*/ by build.mjs, tested in test/instalacija.test.mjs.

/** "ios": the Share steps | "chrome": this browser installs a real app (one tap when it offered its prompt, else the menu steps) |
    "go": it would only leave a shortcut that opens in the browser, so send the person to Chrome | "": no card.
    On Android only Chrome, and Samsung Internet on Samsung phones, install a site as an app. Edge, Opera, Firefox, Brave, Mi Browser and
    the browsers inside Instagram, Facebook... don't, even when they fire `beforeinstallprompt`. Samsung Internet counts only when it
    offered the prompt itself (`prompt`): it doesn't on other phones. */
export function installKind(ua, { mac = false, brave = false, prompt = false } = {}) {
  ua = String(ua || "");
  const inapp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|LinkedInApp|TikTok|musical_ly|BytedanceWebview|Snapchat|Viber|; wv\)/.test(ua);
  if (/iP(hone|ad|od)/.test(ua) || mac) return inapp ? "" : "ios";
  if (!/Android/.test(ua)) return "";
  if (inapp || brave) return "go";
  if (/SamsungBrowser\//.test(ua)) return prompt ? "chrome" : "go";
  if (!/Chrome\/\d/.test(ua) || /EdgA?\/|OPR\/|OPT\/|OPX\/|Opera|Firefox|Brave|Vivaldi|YaBrowser|UCBrowser|DuckDuckGo|Ddg\/|MiuiBrowser|HuaweiBrowser|HeyTapBrowser|VivoBrowser|Whale\/|Puffin|Version\/\d/.test(ua)) return "go";
  return "chrome";
}

/** Android link that opens the site in Chrome itself; ?a2hs shows the card there right away. */
export const chromeLink = (host) => `intent://${host}/?a2hs#Intent;scheme=https;package=com.android.chrome;end`;
