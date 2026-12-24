const PRIVATE_WORKER_URL = "https://family-private.yunxingzhuang.workers.dev";
// Phase 1 測試用假資料（之後在 Phase 4/5 會改接 Google Sheets 與 Cloudflare Worker）
const MOCK_WORKS = [
  {
    work_id: "FAM-2026-0001",
    title: "阿里山清晨的雲海",
    content_type: "照片典藏",
    category: "攝影作品",
    creator: "爸爸",
    created_at: "2026-11-12",
    location: "嘉義縣阿里山",
    description: "天還沒亮就出門等日出，運氣非常好遇到整片翻湧的雲海，金黃色的陽光灑下來超感動。",
    tags: ["日出", "旅遊", "風景"],
    thumbnail_url: "https://picsum.photos/id/1018/600/420",
    original_url: "https://picsum.photos/id/1018/1600/1120",
    visibility: "公開"
  },
  {
    work_id: "FAM-2026-0002",
    title: "阿嬤的陽台小花園",
    content_type: "家庭時光",
    category: "日常生活",
    creator: "媽媽",
    created_at: "2026-10-05",
    location: "高雄三民區家裡",
    description: "阿嬤每天早上都要澆水照顧的盆栽，這陣子九重葛開得特別茂盛，整個陽台都亮起來了。",
    tags: ["花草", "日常", "陽台"],
    thumbnail_url: "https://picsum.photos/id/106/600/800",
    original_url: "https://picsum.photos/id/106/1200/1600",
    visibility: "公開"
  },
  {
    work_id: "FAM-2026-0003",
    title: "中秋節頂樓烤肉大合照",
    content_type: "家庭時光",
    category: "家庭聚會",
    creator: "姊姊",
    created_at: "2026-09-25",
    location: "外婆家頂樓",
    description: "今年大家難得都回來團圓，姑姑準備了超好吃的醃肉，小朋友玩仙女棒玩到不想睡。",
    tags: ["中秋", "聚會", "團圓"],
    thumbnail_url: "https://picsum.photos/id/429/600/450",
    original_url: "https://picsum.photos/id/429/1600/1200",
    visibility: "私人"
  },
  {
    work_id: "FAM-2026-0004",
    title: "水彩練習：夕陽下的老街",
    content_type: "創作展示",
    category: "手繪作品",
    creator: "弟弟",
    created_at: "2026-08-18",
    location: "家裡書房",
    description: "暑假週末在家畫的水彩作品，試著用暖色系表現傍晚的光線變化。",
    tags: ["水彩", "手繪", "夕陽"],
    thumbnail_url: "https://picsum.photos/id/1043/600/750",
    original_url: "https://picsum.photos/id/1043/1200/1500",
    visibility: "公開"
  },
  {
    work_id: "FAM-2026-0005",
    title: "海邊散步與海風",
    content_type: "家庭時光",
    category: "旅遊紀錄",
    creator: "爸爸",
    created_at: "2026-07-04",
    location: "西子灣",
    description: "週末傍晚全家一起去看海吃冰，風很大但非常舒服，拍到了很漂亮的海岸線。",
    tags: ["海邊", "散步", "夏天"],
    thumbnail_url: "https://picsum.photos/id/1041/600/400",
    original_url: "https://picsum.photos/id/1041/1600/1066",
    visibility: "公開"
  },
  {
    work_id: "FAM-2026-0006",
    title: "未來感的森林樹屋（AI 繪圖）",
    content_type: "創作展示",
    category: "AI 創作",
    creator: "姊姊",
    created_at: "2026-12-01",
    location: "線上創作",
    description: "用文字描述想像中全家人一起住在森林裡的樣子，AI 生成出來的光影非常有童話感。",
    tags: ["AI", "森林", "概念圖"],
    thumbnail_url: "https://picsum.photos/id/1039/600/720",
    original_url: "https://picsum.photos/id/1039/1200/1440",
    visibility: "公開"
  }
];

// 取得 DOM 元素
const grid = document.getElementById("masonryGrid");
const emptyState = document.getElementById("emptyState");
const totalCount = document.getElementById("totalCount");
const searchInput = document.getElementById("searchInput");
const typeFilter = document.getElementById("typeFilter");
const categoryFilter = document.getElementById("categoryFilter");
const creatorFilter = document.getElementById("creatorFilter");
const sortOrder = document.getElementById("sortOrder");
const themeToggle = document.getElementById("themeToggle");

// Lightbox 元素
const lightbox = document.getElementById("lightbox");
const lightboxClose = document.getElementById("lightboxClose");
const lightboxImg = document.getElementById("lightboxImg");
const lightboxBadge = document.getElementById("lightboxBadge");
const lightboxType = document.getElementById("lightboxType");
const lightboxCategory = document.getElementById("lightboxCategory");
const lightboxTitle = document.getElementById("lightboxTitle");
const lightboxDesc = document.getElementById("lightboxDesc");
const lightboxCreator = document.getElementById("lightboxCreator");
const lightboxDate = document.getElementById("lightboxDate");
const lightboxLocation = document.getElementById("lightboxLocation");
const lightboxTags = document.getElementById("lightboxTags");

// 初始化上傳者下拉選單
function initCreators() {
  const creators = [...new Set(MOCK_WORKS.map(w => w.creator))];
  creators.forEach(name => {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    creatorFilter.appendChild(opt);
  });
}

// 渲染瀑布流卡片
function renderGallery() {
  const keyword = searchInput.value.trim().toLowerCase();
  const typeVal = typeFilter.value;
  const catVal = categoryFilter.value;
  const creatorVal = creatorFilter.value;
  const sortVal = sortOrder.value;

  let filtered = MOCK_WORKS.filter(item => {
    const matchType = typeVal === "all" || item.content_type === typeVal;
    const matchCat = catVal === "all" || item.category === catVal;
    const matchCreator = creatorVal === "all" || item.creator === creatorVal;
    const textPool = `${item.title} ${item.description} ${item.location} ${item.creator} ${item.tags.join(" ")}`.toLowerCase();
    const matchKeyword = !keyword || textPool.includes(keyword);
    return matchType && matchCat && matchCreator && matchKeyword;
  });

  filtered.sort((a, b) => {
    return sortVal === "newest"
      ? new Date(b.created_at) - new Date(a.created_at)
      : new Date(a.created_at) - new Date(b.created_at);
  });

  totalCount.textContent = filtered.length;
  grid.innerHTML = "";

  if (filtered.length === 0) {
    emptyState.classList.remove("hidden");
    return;
  }
  emptyState.classList.add("hidden");

  filtered.forEach(item => {
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <div class="card-img-wrap">
        <img src="${item.thumbnail_url}" alt="${item.title}" loading="lazy" />
        ${item.visibility === "私人" ? `<span class="badge-private">🔒 私人</span>` : ""}
      </div>
      <div class="card-body">
        <h3 class="card-title">${item.title}</h3>
        <div class="card-meta">
          <span>${item.creator} · ${item.created_at}</span>
          <span class="tag tag-accent">${item.category}</span>
        </div>
      </div>
    `;
    card.addEventListener("click", () => openLightbox(item));
    grid.appendChild(card);
  });
}

// 開啟燈箱（點擊後載入高畫質原圖）
function openLightbox(item) {
  lightboxImg.src = item.original_url;
  lightboxImg.alt = item.title;
  lightboxType.textContent = item.content_type;
  lightboxCategory.textContent = item.category;
  lightboxTitle.textContent = item.title;
  lightboxDesc.textContent = item.description || "暫無描述";
  lightboxCreator.textContent = item.creator;
  lightboxDate.textContent = item.created_at;
  lightboxLocation.textContent = item.location || "未填寫";
  lightboxTags.textContent = item.tags.length ? item.tags.map(t => `#${t}`).join(" ") : "無";
  lightboxBadge.classList.toggle("hidden", item.visibility !== "私人");
  lightbox.classList.remove("hidden");
}

function closeLightbox() {
  lightbox.classList.add("hidden");
  lightboxImg.src = "";
}

// 深色 / 淺色模式切換
themeToggle.addEventListener("click", () => {
  const html = document.documentElement;
  const isDark = html.getAttribute("data-theme") === "dark";
  html.setAttribute("data-theme", isDark ? "light" : "dark");
  themeToggle.textContent = isDark ? "🌙" : "☀️";
});

// 綁定事件
[searchInput, typeFilter, categoryFilter, creatorFilter, sortOrder].forEach(el => {
  el.addEventListener("input", renderGallery);
  el.addEventListener("change", renderGallery);
});

lightboxClose.addEventListener("click", closeLightbox);
lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox) closeLightbox();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeLightbox();
});

// 啟動
initCreators();
renderGallery();
