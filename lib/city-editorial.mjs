// Render-only: the CMS remains authoritative for visibility and editorial changes.
// Match the old repeated copy per field, not whole rows or partial keywords.
function legacy(name) {
  return {
    page_title: `${name}地區定點及外約資訊`,
    seo_title: `${name}外送茶及定點｜LINE預約｜全套服務`,
    seo_description: `${name}外送茶首選，嚴選真人實照高評價優質外送，告別網路照騙。提供快速、安全保密的線上預約服務，價格透明、滿意再消費。現在聯繫享首次預約推薦優惠，體驗專屬私密兩人時光，定點及外約全台都有！`,
    summary: `${name}找茶怕踩雷？免額外房費、省時免久等，優質定點與外送茶一次到位！線上預約方便保密，人氣嚴選、真人實照絕無照騙，價格透明公開，堅持滿意才消費。我們的${name}外送茶用真實口碑說話，讓您看滿意、聊得來再消費，享受最安心的真實體驗！`,
    gallery_description: `瀏覽${name}地區定點茶與外送茶介紹；若需確認當日可預約狀況或實際內容，歡迎私訊 LINE 線上預約，由專人為您保密安排。`,
  };
}

const thsr = (station, id) => ({ label: `台灣高鐵｜${station}站`, href: `https://www.thsrc.com.tw/ArticleContent/${id}` });
const shuttle = (route, id) => ({ label: `台灣好行｜${route}`, href: `https://www.taiwantrip.com.tw/Frontend/Route/Select_p?RouteID=${id}` });

// The places below are public transit references, not availability or coverage claims.
const pages = {
  taipei: {
    name: "台北",
    page_title: "台北定點與外約形象清單",
    seo_title: "台北定點與外約資訊｜看形象、核對地區與聯絡方式",
    seo_description: "瀏覽台北公開形象，從個人頁查看介紹與聯絡方式。詢問定點或外約時，怎麼用行政區與鄰近地標說明範圍，又能保留個人隱私？",
    gallery_description: "點開台北形象卡查看完整介紹。若遇到同名人物，請用個人頁連結指明想詢問的資料，不必傳送自己的定位。",
    summary: "詢問台北的定點或外約資訊時，先分清楚哪一區、哪個時段。以「北車附近」為例，台北車站大廳和市民大道上的台北轉運站是兩個不同地點。初次聯絡說明大致方位即可，不必提供住址或工作地點。",
    source: thsr("台北", "977abb69-413a-4ccf-a109-0272c24fd490"),
  },
  "new-taipei": {
    name: "新北",
    page_title: "新北形象清單與分區諮詢",
    seo_title: "新北定點與外約｜如何確認形象資料適用的行政區？",
    seo_description: "查閱新北地區公開形象與個人介紹。從板橋到樹林、鶯歌，同一份清單可能涵蓋不同區域，詢問前先確認所指的行政區與時段。",
    gallery_description: "新北清單不按距離排列。想了解特定區域，請附上形象頁連結與行政區名稱，確認介紹中的適用範圍。",
    summary: "「新北」是頁面分類，不表示每一區都能安排。若在板橋轉車去樹林或鶯歌，抵達板橋和抵達目的地的時間不同。詢問時寫下最終停留的行政區，避免把轉車地點誤認為想了解的地區。",
    source: thsr("板橋", "e6e26e66-7dc1-458f-b2f3-71ce65fdc95f"),
  },
  keelung: {
    name: "基隆",
    page_title: "基隆定點資訊與公開形象",
    seo_title: "基隆形象清單｜定點與外約的地點怎麼確認？",
    seo_description: "從基隆形象頁查看個人介紹及公開資訊，了解地點還沒確定時要問什麼，以及如何用區域和公共地標減少溝通落差。",
    gallery_description: "瀏覽基隆定點與外約資訊時，請以個人頁的文字說明為準，不要從照片背景推測所在地。",
    summary: "基隆市區常用「車站旁」描述位置，但火車站分南站與北站，附近另有基隆轉運站。若回覆只提到車站，可再確認是哪一側的公共地標。地點與時段都清楚後，再決定是否符合自己的需求。",
    source: { label: "基隆市政府｜基隆轉運站資訊", href: "https://www.klcg.gov.tw/tw/tourism/2624-287263.html" },
  },
  taoyuan: {
    name: "桃園",
    page_title: "桃園形象清單與彈性時段詢問",
    seo_title: "桃園定點與外約資訊｜行程未定，怎麼詢問時段？",
    seo_description: "想查看桃園形象資料，但不確定何時方便？先比較個人介紹，以大致區域和時間範圍詢問，抵達後再確認，不需提供機票或訂房資料。",
    gallery_description: "在桃園短暫停留，先收藏想看的形象頁網址。行程可能延後時，可先詢問可選的時間範圍，不必把預計抵達當作確定時間。",
    summary: "桃園地區的定點與外約資訊需要分開確認。若在機捷沿線，說明鄰近站碼就能區分範圍，例如 A12、A13 是航廈，A18 是高鐵桃園站。用公開地標代替登機證照片，也能避免透露姓名和航班資訊。",
    source: { label: "桃園捷運｜A18 高鐵桃園站", href: "https://www-u.tymetro.com.tw/tymetro-new/tw/_pages/travel-guide/A18" },
  },
  hsinchu: {
    name: "新竹",
    page_title: "新竹縣市形象與定點資訊",
    seo_title: "新竹定點與外約清單｜竹北或新竹市，如何問清範圍？",
    seo_description: "瀏覽新竹地區形象介紹，了解新竹市與竹北的範圍差異。個人頁未列出確切區域時，可用縣市與鄉鎮名稱確認，避免只用同名地標。",
    gallery_description: "「新竹」可能指縣也可能指市。點開形象卡後，先看介紹是否有註明範圍，未寫明的部分請另外確認。",
    summary: "若想了解的是新竹市區，詢問時可直接寫「新竹市」；在竹北則寫「新竹縣竹北市」。例如高鐵新竹站就在竹北，與市區的新竹火車站不同。清單只提供公開資料，不能據此判斷人物目前的位置。",
    source: thsr("新竹", "a7a04c89-900b-4798-95a3-c01c455622f4"),
  },
  miaoli: {
    name: "苗栗",
    page_title: "苗栗形象清單與跨鄉鎮詢問",
    seo_title: "苗栗定點與外約資訊｜竹南、苗栗市和三義怎麼區分？",
    seo_description: "查看苗栗形象與個人頁，先釐清是苗栗市還是縣內其他鄉鎮。如果一天內跨區移動，可分別詢問不同地點的適用時段。",
    gallery_description: "在苗栗查看個人介紹時，請把地區名稱和日期一起看。若白天在竹南、傍晚在三義，詢問時也要分清是哪一段時間。",
    summary: "同在苗栗縣，竹南和三義卻位在台鐵豐富站的不同方向。查看定點與外約資訊時，若只寫「苗栗附近」，可進一步確認指的是苗栗市區或其他鄉鎮，避免把跨區移動的時間漏算進去。",
    source: thsr("苗栗", "e8fc2123-2aaf-46ff-ad79-51d4002a1ef3"),
  },
  taichung: {
    name: "台中",
    question: {
      title: "票上寫「台中」，是指市區的台中車站嗎？",
      answer: "先看車票上的運輸公司。高鐵台中站在烏日，與台鐵台中站不同。還沒決定怎麼進市區時，可先寫「抵達高鐵台中站，轉乘時間待確認」，不用傳含有票號或條碼的車票照片。",
      date: "2026-12-30",
    },
    page_title: "台中定點與外約資訊一覽",
    seo_title: "台中形象清單｜定點、外約與當日時間確認",
    seo_description: "瀏覽台中公開形象與個人介紹，了解詢問當日安排時如何說明地點和時間。從烏日進市區，先確認可到時段，再核對想看的形象頁。",
    gallery_description: "想問台中當天的安排？先點選形象卡，複製個人頁網址，連同預計停留的區域與可配合的時間一起詢問。",
    summary: "台中清單顯示的是公開形象，不是當日空檔。若預計從高鐵台中站進市區，出站後還要從新烏日站轉往台中車站。說明「何時能到市區」會比只說「幾點到台中」更清楚，實際安排仍需等候回覆。",
    source: thsr("台中", "3301e395-46b8-47aa-aa37-139e15708779"),
  },
  changhua: {
    name: "彰化",
    page_title: "彰化形象介紹與地區確認",
    seo_title: "彰化定點與外約清單｜詢問前先確認縣市和鄉鎮",
    seo_description: "查看彰化地區的公開形象。想了解的是彰化市、員林市還是田中鎮？從個人介紹和鄉鎮名稱核對範圍，避免誤認為名單都在市區。",
    gallery_description: "下方形象資料按彰化地區整理。若只想了解特定鄉鎮，可先記下該地名稱，對照個人頁的地區說明。",
    summary: "詢問彰化定點資訊時，「彰化市」和「彰化縣」會讓人理解成不同範圍。例如高鐵彰化站其實在田中鎮，並非彰化市。若預計停留在員林，直接寫「員林市」比泛稱「彰化附近」更能表達需求。",
    source: thsr("彰化", "38b8c40b-aef0-4d66-b257-da96ec51620e"),
  },
  nantou: {
    name: "南投",
    page_title: "南投形象清單與短時段安排",
    seo_title: "南投定點與外約資訊｜停留時間有限，該先問什麼？",
    seo_description: "瀏覽南投地區形象，了解停留時間有限時怎麼確認地點、開始時間和最晚離開時間。埔里和日月潭的行程應分開估算。",
    gallery_description: "只在南投停留半天？看完形象介紹後，可先說明最晚離開的時間，確認實際能安排的時段再決定。",
    summary: "在南投詢問定點與外約，建議同時說明停留地和時間上限。例如日月潭線經過埔里和水社，只有部分班次再到向山。若還要趕回程車，先按實際上車地點查班次，別把整段停留時間都算成空檔。",
    source: shuttle("日月潭線", "R0005"),
  },
  yunlin: {
    name: "雲林",
    page_title: "雲林定點與跨區外約資訊",
    seo_title: "雲林形象清單｜虎尾、斗六兩地的時段如何詢問？",
    seo_description: "查看雲林公開形象和個人頁，了解一天往返虎尾、斗六時，如何分別說明希望詢問的地區、日期與可配合時段。",
    gallery_description: "若當天有兩個可選的時間，詢問雲林形象資料時可把時間和地點配成一組，例如上午虎尾、下午斗六。",
    summary: "「上午或下午皆可」容易讓人以為兩個時段都在同一地區。高鐵雲林站在虎尾，往斗六另有接駁路程。跨區時列出各自的時間範圍，並確認回覆指的是哪一組條件，才不會把兩個選項混在一起。",
    source: thsr("雲林", "5f4c7bb0-c676-4e39-8d3c-f12fc188ee5f"),
  },
  chiayi: {
    name: "嘉義",
    page_title: "嘉義縣市形象清單與諮詢",
    seo_title: "嘉義定點與外約資訊｜市區和太保的範圍如何確認？",
    seo_description: "查閱嘉義公開形象資料，辨認介紹裡的縣市和區域。若行程要從太保進嘉義市，詢問時可明確說明希望了解哪一地的安排。",
    gallery_description: "嘉義縣、市共用這個瀏覽入口。對照個人頁時，請留意「市區」是指嘉義市，還是你所在鄉鎮的中心。",
    summary: "若想詢問嘉義市的定點資訊，可直接說明「嘉義市區」，不要只提「嘉義站」。高鐵嘉義站設在嘉義縣太保市，與嘉義市的火車站並非同一地點。若對方回覆的區域不同，先核對再討論時間。",
    source: thsr("嘉義", "60831846-f0e4-47f6-9b5b-46323ebdcef7"),
  },
  tainan: {
    name: "台南",
    question: {
      title: "行程從沙崙改到永康，要重新確認哪些事？",
      answer: "先註明原本的日期和時段，再說明目的地已改為永康、最晚能停留到幾點。若舊安排已確認，先問能否變更、取消期限及費用；收到回覆前，不要把備選時段當成已改期。",
      date: "2026-12-30",
    },
    page_title: "台南定點與外約時段詢問",
    seo_title: "台南形象清單｜如何確認當天安排與備選時段？",
    seo_description: "瀏覽台南公開形象，查看個人介紹與聯絡方式。若從沙崙往台南市區或永康，先釐清停留地，再詢問當天可行時間和備選方案。",
    gallery_description: "想看台南當天有哪些選擇，可先點開感興趣的形象頁。名單順序不代表可安排的先後，請另行確認時段。",
    summary: "詢問台南地區的外約資訊時，可提出一個首選時段和一個備選時段。若要從高鐵台南站經沙崙轉往台南車站或永康，請依實際到達目的地的時間提問。收到回覆後，記得核對最後確認的是哪個選項。",
    source: thsr("台南", "9c5ac6ca-ec89-48f8-aab0-41b738cb1814"),
  },
  kaohsiung: {
    name: "高雄",
    page_title: "高雄形象清單與地點核對",
    seo_title: "高雄定點與外約資料｜同名人物和相近地點怎麼辨認？",
    seo_description: "查看高雄公開形象時，遇到相同名字，可用個人頁網址核對。詢問地區與時段時，則用完整地名辨別左營和高雄市區。",
    gallery_description: "高雄清單中看到相同的名字，不代表是同一筆資料。請點進個人頁查看介紹，聯絡時可附上該頁網址，避免只憑照片辨識。",
    summary: "核對高雄的定點或外約，可先確認是哪一筆形象資料，再對照地區。地標也可能相似，例如高鐵左營站銜接的是台鐵新左營站，與高雄車站不同。說清楚完整名稱，比傳送含個資的票券截圖更合適。",
    source: thsr("左營", "f2519629-5973-4d08-913b-479cce78a356"),
  },
  pingtung: {
    name: "屏東",
    page_title: "屏東地區形象與外約範圍",
    seo_title: "屏東定點與外約清單｜市區、恆春半島分區詢問",
    seo_description: "瀏覽屏東公開形象，確認個人介紹的地區範圍。從屏東市到恆春半島，地點和日期改變時，請重新確認原來的安排是否仍適用。",
    gallery_description: "這裡是屏東地區的形象資料，並非人物所在位置。若要了解恆春半島的安排，請先說明鄉鎮，不要直接套用市區的回覆。",
    summary: "即使都在屏東，行程從市區改到恆春，也要重新確認地區和時間。以墾丁快線為例，枋寮、恆春、南灣是不同的停靠點。若暫時還沒決定在哪裡停留，可先保存形象連結，等地點確定後再詢問。",
    source: shuttle("墾丁快線", "R0011"),
  },
  yilan: {
    name: "宜蘭",
    page_title: "宜蘭定點資訊與形象瀏覽",
    seo_title: "宜蘭形象清單｜宜蘭市或羅東，外約前要核對哪些資訊？",
    seo_description: "查看宜蘭定點與外約介紹，從行政區、公共地標和日期核對聯絡內容。在宜蘭市或羅東停留，初次詢問不必提交住宿或票券資料。",
    gallery_description: "想詢問宜蘭的形象資料，可以先提供個人頁網址和大致停留地。只需說明宜蘭市或羅東等範圍，不必附訂房畫面。",
    summary: "核對羅東地區的時間時，可用附近的公共地標說明方位。例如羅東火車站旁就是客運轉運站，兩者相近卻有不同的候車處。若收到的回覆只寫「宜蘭」，還要分清是泛指縣內還是特指宜蘭市。",
    source: { label: "台灣好行｜羅東火車站", href: "https://www.taiwantrip.com.tw/Frontend/Attractions/TripSpecialp/S11546" },
  },
  hualien: {
    name: "花蓮",
    page_title: "花蓮形象清單與改期詢問",
    seo_title: "花蓮定點與外約資訊｜臨時更改地區或時間怎麼辦？",
    seo_description: "查看花蓮地區形象介紹與聯絡資訊。若從新城回市區的行程有變，先說明原來確認的時段，再詢問能否改期，避免雙方理解不同。",
    gallery_description: "瀏覽花蓮的個人介紹後，若已經詢問過某筆資料，改期時可沿用原本的對話，並附上同一個形象頁網址。",
    summary: "從新城、七星潭返回市區時，可查往花蓮轉運站的實際班次。若遇到延誤，請把原本的約定與希望調整的時間分開寫清楚，並等候對方確認。送出改期訊息，不表示新的時間已經成立。",
    source: shuttle("太魯閣線", "R0071"),
  },
  taitung: {
    name: "台東",
    page_title: "台東定點與外約確認清單",
    seo_title: "台東形象介紹｜怎麼核對地區、時間與回覆內容？",
    seo_description: "從台東形象頁選取想了解的資料，確認回覆所指的是哪個地點、日期和時段。若往返東海岸，請特別留意不同的抵達地點。",
    gallery_description: "在台東詢問時，建議把想看的形象、日期和地區放在同一則訊息。收到回覆後，對照這三項是否一致。",
    summary: "台東火車站與台東轉運站在東部海岸線的時刻表上分列兩站。如果回覆只提到「台東站」，可先釐清對方的意思。時間也盡量寫明日期與上午或下午，尤其是隔天才讀到訊息時，別直接沿用「今天」。",
    source: { label: "台灣好行｜東部海岸線時刻表", href: "https://www.taiwantrip.com.tw/Frontend/Bustime/TimeTable/R0073" },
  },
  penghu: {
    name: "澎湖",
    page_title: "澎湖形象與離島地區詢問",
    seo_title: "澎湖定點與外約資訊｜馬公和離島的安排如何確認？",
    seo_description: "查看澎湖公開形象資料。馬公和離島的安排須分開確認，若船班異動，了解怎麼更新停留地點和可配合的時間，避免誤會。",
    gallery_description: "澎湖清單上的形象不代表每座島都有相同安排。詢問時請先說明所在島嶼或鄉市，還沒確定回程也可以先註明。",
    summary: "若要了解馬公的定點資訊，請分清回航地點與預計停留地。南海遊客中心在馬公，北海與東海的乘船處則分別在白沙鄉赤崁和岐頭。船班受天候影響時，先確認新的回航時間，再詢問原本的時段是否仍適合。",
    source: { label: "澎湖國家風景區管理處｜離島船班", href: "https://www.penghu-nsa.gov.tw/ChiHoOneLer/transport/Traffic/IslandHoppingTraffic/IHT02.htm" },
  },
};

function matchCity(city) {
  if (!city || !Object.hasOwn(pages, city.slug)) return null;
  const entry = pages[city.slug];
  return entry.name === city.name ? entry : null;
}

/**
 * @template T
 * @param {T} city
 * @returns {T}
 */
export function withCityEditorial(city) {
  const entry = matchCity(city);
  if (!entry) return city;
  const result = { ...city };
  for (const [field, previous] of Object.entries(legacy(entry.name))) {
    if (result[field] === previous) result[field] = entry[field];
  }
  return result;
}

// Only cite the transit note we wrote, never a subsequent CMS replacement.
export function cityEditorialSource(city) {
  const entry = matchCity(city);
  return entry && city.summary === entry.summary ? { ...entry.source } : null;
}

export function cityQuestion(city) {
  const entry = matchCity(city);
  return entry && city.summary === entry.summary && "question" in entry ? entry.question : null;
}
