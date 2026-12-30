// Slugs identify topics, not publication status. Resolve both the link and
// current title against the public card index used by the article listing.
const guides = {
  "advance-vs-same-day-booking-strategy": ["booking-time-location-communication-guide", "holiday-opening-hours-checklist", "fixed-location-vs-delivery-service-guide"],
  "after-work-digital-break-guide": ["focus-mode-notification-settings", "after-work-relaxation-wellness-guide"],
  "after-work-relaxation-wellness-guide": ["healthy-relaxation-rhythm-guide", "after-work-digital-break-guide"],
  "ai-answer-fact-check-guide": ["online-review-evaluation-guide", "google-reverse-image-search"],
  "booking-privacy-payment-safety-checklist": ["game-points-refund-scam", "safety-and-privacy-guide"],
  "booking-time-location-communication-guide": ["advance-vs-same-day-booking-strategy", "fixed-location-vs-delivery-service-guide", "smooth-booking-master-guide"],
  "first-relaxation-planning-guide": ["first-time-service-selection-checklist", "ultimate-relaxation-guide"],
  "first-time-service-selection-checklist": ["first-relaxation-planning-guide", "online-review-evaluation-guide"],
  "fixed-location-vs-delivery-service-guide": ["first-time-service-selection-checklist", "online-contact-privacy-payment-safety"],
  "focus-mode-notification-settings": ["after-work-relaxation-wellness-guide", "lost-phone-lock-account-checklist"],
  "friends-dinner-bill-split": ["qr-code-scam-checklist", "public-wifi-safety-checklist"],
  "game-points-refund-scam": ["booking-privacy-payment-safety-checklist", "line-verification-code-account-safety"],
  "google-reverse-image-search": ["photo-sharing-privacy-checklist", "ai-answer-fact-check-guide"],
  "healthy-relaxation-rhythm-guide": ["ultimate-relaxation-guide", "after-work-relaxation-wellness-guide"],
  "high-speed-rail-tra-station-transfer": ["holiday-opening-hours-checklist", "public-wifi-safety-checklist"],
  "holiday-opening-hours-checklist": ["high-speed-rail-tra-station-transfer", "online-review-evaluation-guide"],
  "hotel-outcall-privacy-safety-checklist": ["online-contact-privacy-payment-safety", "booking-privacy-payment-safety-checklist"],
  "hotel-relaxation-before-after-guide": ["healthy-relaxation-rhythm-guide", "after-work-relaxation-wellness-guide"],
  "line-verification-code-account-safety": ["lost-phone-lock-account-checklist", "qr-code-scam-checklist"],
  "lost-phone-lock-account-checklist": ["line-verification-code-account-safety", "photo-sharing-privacy-checklist"],
  "online-contact-privacy-payment-safety": ["safety-and-privacy-guide", "game-points-refund-scam"],
  "online-review-evaluation-guide": ["holiday-opening-hours-checklist", "google-reverse-image-search"],
  "photo-sharing-privacy-checklist": ["google-reverse-image-search", "safety-and-privacy-guide"],
  "public-wifi-safety-checklist": ["qr-code-scam-checklist", "lost-phone-lock-account-checklist"],
  "qr-code-scam-checklist": ["public-wifi-safety-checklist", "game-points-refund-scam"],
  "safe-meeting-guide": ["booking-privacy-payment-safety-checklist", "hotel-outcall-privacy-safety-checklist"],
  "safety-and-privacy-guide": ["photo-sharing-privacy-checklist", "line-verification-code-account-safety"],
  "smooth-booking-master-guide": ["booking-time-location-communication-guide", "safe-meeting-guide"],
  "taipei-delivery-booking-process-guide": ["advance-vs-same-day-booking-strategy", "booking-time-location-communication-guide"],
  "ultimate-relaxation-guide": ["hotel-relaxation-before-after-guide", "healthy-relaxation-rhythm-guide"],
};

const contextPages = {
  "fixed-location-vs-delivery-service-guide": { href: "/services/outing-companion", label: "了解外送安排的基本流程與服務方式" },
  "taipei-delivery-booking-process-guide": { href: "/regions/north/taipei", label: "瀏覽台北地區公開資訊" },
  "hotel-outcall-privacy-safety-checklist": { href: "/services/profile-consultation", label: "先了解公開資訊與諮詢方式" },
  "hotel-relaxation-before-after-guide": { href: "/services/booking-time", label: "安排適合自己的時段與行程" },
};

/** @typedef {{slug:string, title:string, category:string | null}} Card */
/** @template T @param {Record<string,T>} entries @param {string} key */
function lookup(entries, key) {
  return Object.hasOwn(entries, key) ? entries[key] : undefined;
}

/**
 * @template {Card} T
 * @param {Card} current
 * @param {T[]} cards Published cards only.
 */
export function articleLinks(current, cards) {
  /** @type {Map<string,T>} */
  const available = new Map();
  for (const card of cards) {
    if (card.slug !== current.slug && card.title && /^[a-z0-9-]+$/.test(card.slug)) available.set(card.slug, card);
  }
  const page = lookup(contextPages, current.slug);
  const contextual = page ? [page] : [];
  for (const slug of lookup(guides, current.slug) ?? []) {
    const target = available.get(slug);
    if (!target) continue;
    contextual.push({ href: "/articles/" + slug, label: target.title });
    available.delete(slug);
  }
  const related = [...available.values()]
    .sort((a, b) => Number(b.category === current.category) - Number(a.category === current.category))
    .slice(0, 3);
  return { contextual, related };
}

// Match only the references reviewed for these articles, never arbitrary
// pasted URLs. Several entries were written as a homepage + document ID.
const sources = [
  { href: "https://support.apple.com/zh-tw/guide/iphone/-iphd6288a67f/ios", label: "Apple：設定專注模式" },
  { href: "https://help.line.me/line/?contentId=20000293&lang=zh-Hant", label: "LINE：如何防止帳號被盜用" },
  { href: "https://help.line.me/line/smartphone?contentId=20000438&lang=zh-Hant", label: "LINE：防止非法登入及處理方法" },
  { href: "https://help2.line.me/line/smartphone?contentId=20000293&content_id=20010776&lang=zh-Hant", label: "LINE：帳號安全說明" },
  { href: "https://support.apple.com/zh-tw/guide/personal-safety/ips0d7a5df82/web", label: "Apple：管理照片位置資訊" },
  { href: "https://support.google.com/accounts/answer/6294825?hl=zh-Hant", label: "Google：保護遭盜用的帳戶" },
  { href: "https://support.google.com/websearch/answer/12719076?hl=zh-Hant", label: "Google：移除搜尋結果中的個人資訊" },
  { href: "https://www.post.gov.tw/post/internet/Anti-Fraud/anti_form.jsp", label: "中華郵政：防制詐騙專區" },
];

const documents = [
  { origin: "https://support.google.com", marker: "文件編號：7400114",
    href: "https://support.google.com/contributionpolicy/answer/7400114?hl=zh-Hant", label: "Google 地圖評論政策" },
  { origin: "https://support.google.com", marker: "文件編號：6230175",
    href: "https://support.google.com/maps/answer/6230175?hl=zh-Hant", label: "Google 地圖評論說明" },
  { origin: "https://support.google.com", marker: "文件編號：16011537",
    href: "https://support.google.com/websearch/answer/16011537?hl=zh-Hant", label: "Google 搜尋 AI 模式說明" },
  { origin: "https://www.staysafeonline.org", marker: "文件：Public Computers and Public Wi-Fi: How to Stay Safe Out and About",
    href: "https://www.staysafeonline.org/articles/public-computers-and-public-wi-fi-how-to-stay-safe-out-and-about", label: "NCA：公共電腦與 Wi-Fi 安全（英文）" },
  { origin: "https://www.fbi.gov", marker: "文件：Unsolicited Packages Containing QR Codes Used to Initiate Fraud Schemes",
    href: "https://www.ic3.gov/PSA/2025/PSA250731", label: "FBI IC3：包裹條碼詐騙警示（英文）" },
  { origin: "https://support.apple.com", marker: "文件編號：105112",
    href: "https://support.apple.com/zh-tw/105112", label: "Apple：iPhone 勿擾模式" },
  { origin: "https://support.apple.com", marker: "文件編號：108274",
    href: "https://support.apple.com/zh-tw/108274", label: "Apple：iPhone 與 Apple Watch 通知" },
  { origin: "https://support.apple.com", marker: "文件編號：102680",
    href: "https://support.apple.com/zh-tw/102680", label: "Apple：掃描行動條碼" },
  { origin: "https://support.google.com", marker: "文件編號：9069335",
    href: "https://support.google.com/android/answer/9069335?hl=zh-Hant", label: "Google：Android 零打擾模式" },
  { origin: "https://consumer.ftc.gov", marker: "文件：How To Evaluate Online Reviews",
    href: "https://consumer.ftc.gov/articles/how-evaluate-online-reviews", label: "FTC：判斷網路評價（英文）" },
  { origin: "https://consumer.ftc.gov", marker: "文件：Scammers hide harmful links in QR codes to steal your information",
    href: "https://consumer.ftc.gov/consumer-alerts/2023/12/scammers-hide-harmful-links-qr-codes-steal-your-information", label: "FTC：行動條碼詐騙警示（英文）" },
  { origin: "https://consumer.ftc.gov", marker: "文件：Are Public Wi-Fi Networks Safe? What You Need To Know",
    href: "https://consumer.ftc.gov/articles/are-public-wi-fi-networks-safe-what-you-need-know", label: "FTC：公共 Wi-Fi 安全（英文）" },
];

const additionalSources = {
  "google-reverse-image-search": [
    { href: "https://support.google.com/websearch/answer/1325808?hl=zh-Hant", label: "Google：透過圖片搜尋" },
  ],
  "game-points-refund-scam": [
    { href: "https://moda.gov.tw/ADI/antifraud/af-third-case/19858", label: "數位產業署：假客服退款與點數詐騙案例" },
  ],
  "lost-phone-lock-account-checklist": [
    { href: "https://support.apple.com/zh-tw/108794", label: "Apple：iPhone 與 iPad 啟用鎖定" },
    { href: "https://support.google.com/android/answer/6160491?hl=zh-Hant", label: "Google：尋找及鎖定遺失的 Android 裝置" },
  ],
  "holiday-opening-hours-checklist": [
    { href: "https://support.google.com/business/answer/6303076?hl=zh-Hant", label: "Google 商家檔案：特殊營業時間的設定方式" },
  ],
  "high-speed-rail-tra-station-transfer": [
    { href: "https://www.thsrc.com.tw/ArticleContent/3301e395-46b8-47aa-aa37-139e15708779", label: "台灣高鐵：台中站轉乘資訊" },
    { href: "https://www.thsrc.com.tw/ArticleContent/a7a04c89-900b-4798-95a3-c01c455622f4", label: "台灣高鐵：新竹站轉乘資訊" },
    { href: "https://www.thsrc.com.tw/ArticleContent/e6e26e66-7dc1-458f-b2f3-71ce65fdc95f", label: "台灣高鐵：板橋站轉乘資訊" },
  ],
};

/** @param {string} slug */
export function articleSources(slug) {
  return lookup(additionalSources, slug) ?? [];
}

/** @param {string} text @param {Card[]} cards */
export function articleTextParts(text, cards) {
  if (!text.includes("https://")) return [text];
  const lines = text.split(/\r?\n/);
  /** @type {(string | {href:string, label:string})[]} */
  const parts = [];
  for (const [index, line] of lines.entries()) {
    if (index) parts.push("\n");
    const match = /^([^<>/]*?)(https:\/\/\S+)\s*$/.exec(line);
    if (!match) {
      parts.push(line);
      continue;
    }
    const [, prefix, url] = match;
    const next = lines[index + 1]?.trim() ?? "";
    let link = sources.find(item => item.href === url);
    if (prefix.trim() === "官方入口：") {
      link ??= documents.find(item => item.origin === url &&
        (next === item.marker || next.startsWith(item.marker + "；")));
      if (url === "https://sexytw.cc") {
        const card = cards.find(item => next === "站內文章：" + item.title && /^[a-z0-9-]+$/.test(item.slug));
        if (card) link = { href: "/articles/" + card.slug, label: card.title };
      }
    }
    if (link) parts.push(prefix, link);
    else parts.push(line);
  }
  return parts;
}
