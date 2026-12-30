const guides = {
  "advance-vs-same-day-booking-strategy": {
    title: "提前問、當天問，還是先改期？",
    items: [
      ["提前詢問", "只有一個時段能配合？先問最晚確認時間，再決定是否安排交通。"],
      ["當天詢問", "說明最早能到、最晚要離開的時間。約好回覆期限，沒收到確認就先別出發。"],
      ["臨時改期", "先確認原時段能否取消、是否收費。請對方把原時段和新時段一起寫在回覆裡，避免保留兩筆。"],
    ],
  },
  "booking-time-location-communication-guide": {
    title: "出發前，把這三件事問清楚",
    items: [
      ["1｜核對時間", "「週五」是哪一天？用月、日和起訖時間確認，跨午夜的安排要寫出兩個日期。"],
      ["2｜保留隱私", "先說行政區和公共地標即可。若用截圖補充路線，請遮住住家標記、定位和通知。"],
      ["3｜確認取消條件", "直接問：「最晚何時可以更改？晚到或取消會不會收費？」保留雙方確認的文字回覆。"],
    ],
  },
};

export default function BookingQuickGuide({ slug }: { slug: string }) {
  if (!Object.hasOwn(guides, slug)) return null;
  const guide = guides[slug as keyof typeof guides];
  return (
    <section className="booking-quick-guide" aria-labelledby="quick-guide-title">
      <h2 id="quick-guide-title">{guide.title}</h2>
      <dl>{guide.items.map(([label, text]) =>
        <div key={label}><dt>{label}</dt><dd>{text}</dd></div>
      )}</dl>
      <small>速查表更新：<time dateTime="2026-12-30">2026-12-30</time></small>
    </section>
  );
}
