const PRIVATE_WORKER_URL = "https://family-private.yunxingzhuang.workers.dev";
const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRJXf1RxXY4AAIEiygeOFjoK7fSFqWHkq3RxFJS1hbv5yCBNdbcXpjXfv1xD5IhFkKHEg8LqBkejeRN/pub?gid=0&single=true&output=csv";

let WORKS_DATA = [];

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

// 解析 CSV（支援欄位內含逗號或換行）
function parseCSV(text) {
  const rows = [];
  let row = [];
  let val = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '"' && inQuotes && next === '"') {
      val += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      row.push(val.trim());
      val = "";
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      row.push(val.trim());
      if (row.some(cell => cell !== "")) rows.push(row);
      row = [];
      val = "";
    } else {
      val += ch;
    }
  }
  if (val !== "" || row.length > 0) {
    row.push(val.trim());
    if (row.some(cell => cell !== "")) rows.push(row);
  }
  return rows;
}

// 從 Google 試算表載入資料
async function loadWorksFromSheet() {
  try {
    const res = await fetch(SHEET_CSV_URL + "&t=" + Date.now());
    const csvText = await res.text();
    const rows = parseCSV(csvText);

    if (rows.length < 2) {
      WORKS_DATA = [];
      renderGallery();
      return;
    }

    const headers = rows[0].map(h => h.trim().toLowerCase());
    const getCol = (r, name) => {
      const idx = headers.indexOf(name);
      return idx >= 0 && r[idx] ? r[idx].trim() : "";
    };

    WORKS_DATA = rows.slice(1).map(r => {
      const originalUrl = getCol(r, "original_url");
      const thumbUrl = getCol(r, "thumbnail_url") || originalUrl;
      const tagsRaw = getCol(r, "tags");
      return {
        work_id: getCol(r, "work_id"),
        title: getCol(r, "title") || "未命名作品",
        category: getCol(r, "category") || "其他",
        content_type: getCol(r, "content_type") || "照片典藏",
        creator: getCol(r, "creator") || "家人",
        created_at: getCol(r, "created_at") || "",
        description: getCol(r, "description") || "",
        location: getCol(r, "location") || "",
        tags: tagsRaw ? tagsRaw.split(/[,，\s]+/).filter(Boolean) : [],
        original_url: originalUrl,
        thumbnail_url: thumbUrl,
        status: getCol(r, "status"),
        visibility: getCol(r, "visibility") || "公開"
      };
    }).filter(item => item.status === "已發布" && item.original_url);

    initCreators();
    renderGallery();
  } catch (err) {
    console.error("讀取試算表失敗：", err);
    emptyState.textContent = "目前無法讀取相簿資料，請稍後再試。";
    emptyState.classList.remove("hidden");
  }
}

// 初始化上傳者下拉選單
function initCreators() {
  creatorFilter.innerHTML = '<option value="all">所有家人</option>';
  const creators = [...new Set(WORKS_DATA.map(w => w.creator))];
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

  let filtered = WORKS_DATA.filter(item => {
    const matchType = typeVal === "all" || item.content_type === typeVal;
    const matchCat = catVal === "all" || item.category === catVal;
    const matchCreator = creatorVal === "all" || item.creator === creatorVal;
    const textPool = `${item.title} ${item.description} ${item.location} ${item.creator} ${item.tags.join(" ")}`.toLowerCase();
    const matchKeyword = !keyword || textPool.includes(keyword);
    return matchType && matchCat && matchCreator && matchKeyword;
  });

  filtered.sort((a, b) => {
    const da = a.created_at ? new Date(a.created_at) : new Date(0);
    const db = b.created_at ? new Date(b.created_at) : new Date(0);
    return sortVal === "newest" ? db - da : da - db;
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

// 開啟燈箱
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
loadWorksFromSheet();
