// Articles on the booking page (carousel + searchable list) and the owner's
// publishing form. Uses api() from app.js.
const CAROUSEL_SIZE = 5;
const CAROUSEL_INTERVAL_MS = 6000;
const MAX_IMAGE_WIDTH = 1400;

let articles = [];
let currentSlide = 0;
let editingArticle = null; // the article being edited, or null for a new one

function articleUrl(article) {
  return `article.html?id=${encodeURIComponent(article.id)}`;
}

function formatArticleDate(iso) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// --- Loading ---
async function loadArticles() {
  try {
    articles = await api("/api/articles"); // newest first
  } catch {
    articles = []; // never let articles get in the way of booking
  }
  document.getElementById("articlesPanel").style.display = articles.length ? "" : "none";
  renderCarousel();
  renderArticleResults();
  renderOwnerArticles();
}

// --- Carousel ---
function renderCarousel() {
  const carousel = document.getElementById("articleCarousel");
  const dots = document.getElementById("carouselDots");
  carousel.innerHTML = "";
  dots.innerHTML = "";

  const recent = articles.slice(0, CAROUSEL_SIZE);
  recent.forEach((article, i) => {
    const slide = document.createElement("a");
    slide.className = "carousel-slide";
    slide.href = articleUrl(article);
    const img = document.createElement("img");
    img.src = article.imageUrl;
    img.alt = "";
    const title = document.createElement("span");
    title.textContent = article.title;
    slide.append(img, title);
    carousel.appendChild(slide);

    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", `Show article ${i + 1}: ${article.title}`);
    dot.onclick = () => showSlide(i);
    dots.appendChild(dot);
  });

  dots.style.visibility = recent.length > 1 ? "" : "hidden";
  if (recent.length) showSlide(0);
}

function showSlide(index) {
  currentSlide = index;
  document.querySelectorAll(".carousel-slide").forEach((s, i) => s.classList.toggle("active", i === index));
  document.querySelectorAll("#carouselDots button").forEach((d, i) => d.classList.toggle("active", i === index));
}

function startCarousel() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const panel = document.getElementById("articlesPanel");
  setInterval(() => {
    const count = Math.min(articles.length, CAROUSEL_SIZE);
    // Hold still while someone is reading or using the panel
    const inUse = panel.matches(":hover") || panel.contains(document.activeElement);
    if (count > 1 && !inUse) showSlide((currentSlide + 1) % count);
  }, CAROUSEL_INTERVAL_MS);
}

// --- All articles dropdown ---
function renderArticleResults() {
  const words = document.getElementById("articleSearch").value.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = articles.filter((a) => {
    const text = `${a.title} ${a.body}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });

  const results = document.getElementById("articleResults");
  results.innerHTML = "";
  if (matches.length === 0) {
    results.innerHTML = "<p>No articles found.</p>";
    return;
  }
  matches.forEach((article) => {
    const link = document.createElement("a");
    link.href = articleUrl(article);
    link.textContent = article.title;
    const date = document.createElement("small");
    date.textContent = formatArticleDate(article.created);
    link.appendChild(date);
    results.appendChild(link);
  });
}

const articleMenu = document.getElementById("articleMenu");
document.getElementById("articleSearch").addEventListener("input", renderArticleResults);
articleMenu.addEventListener("toggle", () => {
  if (articleMenu.open) document.getElementById("articleSearch").focus();
});
articleMenu.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  articleMenu.open = false;
  articleMenu.querySelector("summary").focus();
});
document.addEventListener("click", (e) => {
  if (!articleMenu.contains(e.target)) articleMenu.open = false;
});

// --- Owner: publish, edit, delete ---
function previewArticleImage() {
  const file = document.getElementById("aImage").files[0];
  const preview = document.getElementById("aPreview");
  if (preview.src.startsWith("blob:")) URL.revokeObjectURL(preview.src);
  // With no new file chosen, an article being edited keeps its current photo
  const src = file ? URL.createObjectURL(file) : editingArticle?.imageUrl;
  preview.style.display = src ? "" : "none";
  if (src) preview.src = src;
  else preview.removeAttribute("src");
}

// Set the form up for editing `article`, or for a new one when omitted
function resetArticleForm(article = null) {
  editingArticle = article;
  document.getElementById("articleForm").reset();
  if (article) {
    document.getElementById("aTitle").value = article.title;
    document.getElementById("aBody").value = article.body;
  }
  document.getElementById("aImage").required = !article;
  document.getElementById("aImageLabel").textContent = article ? "Replace image (optional)" : "Image *";
  document.getElementById("articleFormTitle").textContent = article ? "Edit article" : "New article";
  document.getElementById("aPublish").textContent = article ? "Save changes" : "Publish";
  document.getElementById("aCancel").style.display = article ? "" : "none";
  document.getElementById("articleError").textContent = "";
  document.getElementById("articleSaved").style.display = "none";
  previewArticleImage();
}

function editArticle(article) {
  resetArticleForm(article);
  document.getElementById("articleForm").scrollIntoView({ block: "center" });
  document.getElementById("aTitle").focus({ preventScroll: true });
}

async function deleteArticle(article) {
  if (!confirm(`Delete "${article.title}"? This can't be undone.`)) return;
  try {
    await api(`/api/articles/${article.id}`, { method: "DELETE" });
    if (editingArticle?.id === article.id) resetArticleForm();
    document.getElementById("articleSaved").style.display = "none";
    loadArticles();
  } catch (err) {
    alert("Error: " + err.message);
  }
}

function renderOwnerArticles() {
  const list = document.getElementById("ownerArticles");
  list.innerHTML = articles.length ? "" : '<p class="empty">No articles yet.</p>';
  articles.forEach((article) => {
    const card = document.createElement("div");
    card.className = "booking-card";
    card.innerHTML = `
      <img class="owner-article-thumb" alt="">
      <div class="booking-info">
        <strong></strong>
        <div class="detail">${formatArticleDate(article.created)}</div>
      </div>
      <div class="booking-actions">
        <button class="btn btn-sm">Edit</button>
        <button class="btn btn-reject">Delete</button>
      </div>`;
    card.querySelector("img").src = article.imageUrl;
    card.querySelector("strong").textContent = article.title;
    card.querySelector(".btn-sm").onclick = () => editArticle(article);
    card.querySelector(".btn-reject").onclick = () => deleteArticle(article);
    list.appendChild(card);
  });
}

// Shrink large photos and convert to JPEG so pages stay fast
async function prepareImage(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That image can't be read. Please use a JPG or PNG.");
  }
  const scale = Math.min(1, MAX_IMAGE_WIDTH / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white"; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
}

async function uploadArticleImage(file) {
  const image = await prepareImage(file);
  const res = await fetch("/api/article-images", {
    method: "POST",
    headers: { Authorization: `Bearer ${authToken}`, "Content-Type": "image/jpeg" },
    body: image,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Image upload failed");
  return data.imageUrl;
}

async function publishArticle(e) {
  e.preventDefault();
  const buttons = [document.getElementById("aPublish"), document.getElementById("aCancel")];
  const editing = editingArticle;
  document.getElementById("articleError").textContent = "";
  document.getElementById("articleSaved").style.display = "none";
  buttons.forEach((b) => (b.disabled = true));

  try {
    const file = document.getElementById("aImage").files[0];
    const imageUrl = file ? await uploadArticleImage(file) : editing.imageUrl;
    const article = await api(editing ? `/api/articles/${editing.id}` : "/api/articles", {
      method: editing ? "PUT" : "POST",
      body: {
        title: document.getElementById("aTitle").value,
        body: document.getElementById("aBody").value,
        imageUrl,
      },
    });
    resetArticleForm();
    document.getElementById("articleSavedText").textContent = editing ? "Changes saved!" : "Published!";
    document.getElementById("articleSavedLink").href = articleUrl(article);
    document.getElementById("articleSaved").style.display = "";
    loadArticles();
  } catch (err) {
    document.getElementById("articleError").textContent = err.message;
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}

loadArticles();
startCarousel();
