const PRIVATE_WORKER_URL = "https://family-private.yunxingzhuang.workers.dev";
const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRJXf1RxXY4AAIEiygeOFjoK7fSFqWHkq3RxFJS1hbv5yCBNdbcXpjXfv1xD5IhFkKHEg8LqBkejeRN/pub?gid=0&single=true&output=csv";

let WORKS_GROUPS = [];
let showPrivateOnly = false;
let familyPassword = sessionStorage.getItem("family_pw") || "";
let currentLightboxPhotos = [];
let currentLightboxIndex = 0;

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

// 在右上角自動加上「🔒 私人專區」切換按鈕（不用改 index.html）
const headerActions = document.querySelector(".header-actions");
const privateBtn = document.createElement("button");
privateBtn.id = "privateToggle";
privateBtn.className = "btn-icon";
privateBtn.style.width = "auto";
privateBtn.style.padding = "0 14px";
privateBtn.style.fontSize = "0.9rem";
privateBtn.style.marginRight = "8px";
privateBtn.textContent = "🔒 私人專區";
headerActions.insertBefore(privateBtn, themeToggle);

// 在燈箱圖片上加上左右切換按鈕（不用改 index.html / style.css）
const lightboxWrap = document.querySelector(".lightbox-image-wrap");
const prevBtn = document.createElement("button");
const nextBtn = document.createElement("button");
const counterBadge = document.createElement("span");

[prevBtn, nextBtn].forEach((btn, idx) => {
  btn.textContent = idx === 0 ? "‹" : "›";
  btn.style.cssText = `
    position: absolute; top: 50%; transform: translateY(-50%);
    ${idx === 0 ? "left: 12px;" : "right: 12px;"}
    background: rgba(0,0,0,0.55); color: #fff; border: none;
    width: 44px; height: 44px; border-radius: 50%;
    font-size: 26px; cursor: pointer; z-index: 5; display: none;
  `;
  lightboxWrap.appendChild(btn);
});

counterBadge.style.cssText = `
  position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%);
  background: rgba(0,0,0,0.65); color: #fff; padding: 4px 12px;
  border-radius: 999px; font-size: 0.85rem; display: none;
`;
lightboxWrap.appendChild(counterBadge);

// 組合圖片網址（私人照片自動走 Cloudflare Worker 並帶上密碼）
function resolveImageUrl(rawUrl, visibility) {
  if (!rawUrl) return "";
  if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
    return rawUrl;
  }
  if (visibility === "私人" && familyPassword) {
    const cleanKey = rawUrl.replace(/^\/+/, "");
    return `${PRIVATE_WORKER_URL}/${cleanKey}?pw=${encodeURIComponent(familyPassword)}`;
  }
  return rawUrl;
}

// 解析 CSV
function parseCSV(text) {
  const rows = [];
  let row = [], val = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (ch === '"' && inQuotes && next === '"') { val += '"'; i++; }
    else if (ch === '"') { inQuotes = !inQuotes; }
    else if (ch === ',' && !inQuotes) { row.push(val.trim()); val = ""; }
    else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      row.push(val.trim());
      if (row.some(c => c !== "")) rows.push(row);
      row = []; val = "";
    } else { val += ch; }
  }
  if (val !== "" || row.length > 0) {
    row.push(val.trim());
    if (row.some(c => c !== "")) rows.push(row);
  }
  return rows;
}

// 讀取試算表並合併同系列照片
async function loadWorksFromSheet() {
  try {
    const res = await fetch(SHEET_CSV_URL + "&t=" + Date.now());
    const csvText = await res.text();
    const rows = parseCSV(csvText);
    if (rows.length < 2) { WORKS_GROUPS = []; renderGallery(); return; }

    const headers = rows[0].map(h => h.trim().toLowerCase());
    const getCol = (r, name) => {
      const idx = headers.indexOf(name);
      return idx >= 0 && r[idx] ? r[idx].trim() : "";
    };

    const items = rows.slice(1).map(r => {
      const originalUrl = getCol(r, "original_url");
      const thumbUrl = getCol(r, "thumbnail_url") || originalUrl;
      const tagsRaw = getCol(r, "tags");
      const rawTitle = getCol(r, "title") || "未命名作品";
      // 去掉尾巴的 (1)、(2)、(4) 作為同組名稱
      const groupTitle = rawTitle.replace(/\s*\(\d+\)\s*$/, "").trim();
      return {
        work_id: getCol(r, "work_id"),
        title: rawTitle,
        group_title: groupTitle,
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

    // 依「組名 + 上傳者 + 日期 + 公開/私人」合併成一個格子
    const groupMap = new Map();
    items.forEach(item => {
      const key = `${item.group_title}|${item.creator}|${item.created_at}|${item.visibility}`;
      if (!groupMap.has(key)) {
        groupMap.set(key, {
          ...item,
          title: item.group_title,
          photos: [item]
        });
      } else {
        groupMap.get(key).photos.push(item);
      }
    });

    WORKS_GROUPS = Array.from(groupMap.values());
    initCreators();
    renderGallery();
  } catch (err) {
    console.error("讀取試算表失敗：", err);
    emptyState.textContent = "目前無法讀取相簿資料，請稍後再試。";
    emptyState.classList.remove("hidden");
  }
}

function initCreators() {
  creatorFilter.innerHTML = '<option value="all">所有家人</option>';
  const creators = [...new Set(WORKS_GROUPS.map(w => w.creator))];
  creators.forEach(name => {
    const opt = document.createElement("option");
    opt.value = name; opt.textContent = name;
    creatorFilter.appendChild(opt);
  });
}

function renderGallery() {
  const keyword = searchInput.value.trim().toLowerCase();
  const typeVal = typeFilter.value;
  const catVal = categoryFilter.value;
  const creatorVal = creatorFilter.value;
  const sortVal = sortOrder.value;

  let filtered = WORKS_GROUPS.filter(item => {
    const matchVis = showPrivateOnly ? item.visibility === "私人" : item.visibility !== "私人";
    const matchType = typeVal === "all" || item.content_type === typeVal;
    const matchCat = catVal === "all" || item.category === catVal;
    const matchCreator = creatorVal === "all" || item.creator === creatorVal;
    const textPool = `${item.title} ${item.description} ${item.location} ${item.creator} ${item.tags.join(" ")}`.toLowerCase();
    const matchKeyword = !keyword || textPool.includes(keyword);
    return matchVis && matchType && matchCat && matchCreator && matchKeyword;
  });

  filtered.sort((a, b) => {
    const da = a.created_at ? new Date(a.created_at) : new Date(0);
    const db = b.created_at ? new Date(b.created_at) : new Date(0);
    return sortVal === "newest" ? db - da : da - db;
  });

  totalCount.textContent = filtered.length;
  grid.innerHTML = "";

  if (filtered.length === 0) {
    emptyState.textContent = showPrivateOnly ? "私人專區目前沒有已發布的照片。" : "找不到符合條件的作品。";
    emptyState.classList.remove("hidden");
    return;
  }
  emptyState.classList.add("hidden");

  filtered.forEach(item => {
    const count = item.photos.length;
    const thumbSrc = resolveImageUrl(item.thumbnail_url, item.visibility);
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <div class="card-img-wrap">
        <img src="${thumbSrc}" alt="${item.title}" loading="lazy" />
        ${item.visibility === "私人" ? `<span class="badge-private">🔒 私人</span>` : ""}
        ${count > 1 ? `<span class="badge-private" style="left:10px; right:auto; background:rgba(0,0,0,0.68);">📷 共 ${count} 張</span>` : ""}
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

function updateLightboxImage() {
  const photo = currentLightboxPhotos[currentLightboxIndex];
  lightboxImg.src = resolveImageUrl(photo.original_url, photo.visibility);
  lightboxImg.alt = photo.title;
  const multi = currentLightboxPhotos.length > 1;
  prevBtn.style.display = multi ? "block" : "none";
  nextBtn.style.display = multi ? "block" : "none";
  counterBadge.style.display = multi ? "inline-block" : "none";
  counterBadge.textContent = `${currentLightboxIndex + 1} / ${currentLightboxPhotos.length}`;
}

function openLightbox(item) {
  currentLightboxPhotos = item.photos;
  currentLightboxIndex = 0;
  updateLightboxImage();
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

prevBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  currentLightboxIndex = (currentLightboxIndex - 1 + currentLightboxPhotos.length) % currentLightboxPhotos.length;
  updateLightboxImage();
});

nextBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  currentLightboxIndex = (currentLightboxIndex + 1) % currentLightboxPhotos.length;
  updateLightboxImage();
});

// 切換公開 / 私人專區（加入密碼驗證）
privateBtn.addEventListener("click", async () => {
  if (showPrivateOnly) {
    showPrivateOnly = false;
    privateBtn.textContent = "🔒 私人專區";
    renderGallery();
    return;
  }

  // 如果還沒輸入過密碼，跳出輸入框
  let pw = familyPassword;
  if (!pw) {
    pw = prompt("請輸入家庭私人專區密碼：");
    if (!pw) return;
  }

  try {
    // 向 Cloudflare Worker 驗證密碼
    const res = await fetch(`${PRIVATE_WORKER_URL}/private/test.jpg?pw=${encodeURIComponent(pw)}`);
    if (res.status === 401) {
      alert("密碼錯誤，請再試一次！");
      familyPassword = "";
      sessionStorage.removeItem("family_pw");
      return;
    }
    familyPassword = pw;
    sessionStorage.setItem("family_pw", pw);
    showPrivateOnly = true;
    privateBtn.textContent = "🏡 返回公開相簿";
    renderGallery();
  } catch (err) {
    // 若遇 CORS 或網路錯誤，仍先存入密碼讓圖片標籤直接帶 pw 讀取
    familyPassword = pw;
    sessionStorage.setItem("family_pw", pw);
    showPrivateOnly = true;
    privateBtn.textContent = "🏡 返回公開相簿";
    renderGallery();
  }
});

// 深色 / 淺色模式切換
themeToggle.addEventListener("click", () => {
  const html = document.documentElement;
  const isDark = html.getAttribute("data-theme") === "dark";
  html.setAttribute("data-theme", isDark ? "light" : "dark");
  themeToggle.textContent = isDark ? "🌙" : "☀️";
});

[searchInput, typeFilter, categoryFilter, creatorFilter, sortOrder].forEach(el => {
  el.addEventListener("input", renderGallery);
  el.addEventListener("change", renderGallery);
});

lightboxClose.addEventListener("click", closeLightbox);
lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
document.addEventListener("keydown", (e) => {
  if (lightbox.classList.contains("hidden")) return;
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowLeft" && currentLightboxPhotos.length > 1) prevBtn.click();
  if (e.key === "ArrowRight" && currentLightboxPhotos.length > 1) nextBtn.click();
});

loadWorksFromSheet();
