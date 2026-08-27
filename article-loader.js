/* ==========================================================================
   Sparkline — dynamic article loader
   Reads ?id=<slug> from the URL, looks up which category file that id
   lives in (data/index.json), fetches only that category's JSON
   (data/<category>.json), and injects the article into the page.

   Data layout:
     /data/index.json        { "slug": "categorySlug", ... }  — small, always fetched
     /data/education.json    { "slug": { title, dek, ... }, ... }
     /data/productivity.json { ... }
     /data/fitness.json      { ... }
     /data/hobbies.json      { ... }

   Add a new article by adding one entry to the matching category file
   and one line to index.json. No other code changes needed.
   ========================================================================== */

(function () {
  const DATA_DIR = "data";

  async function loadArticle() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");

    if (!id) {
      showNotFound("No article was specified.");
      return;
    }

    try {
      const index = await fetchJSON(`${DATA_DIR}/index.json`);
      const categorySlug = index[id];

      if (!categorySlug) {
        showNotFound(`We couldn't find an article called "${id}".`);
        return;
      }

      const categoryData = await fetchJSON(`${DATA_DIR}/${categorySlug}.json`);
      const article = categoryData[id];

      if (!article) {
        showNotFound(`We couldn't find an article called "${id}".`);
        return;
      }

      renderArticle(id, article);
      renderRelated(id, categoryData);
    } catch (err) {
      console.error("Article failed to load:", err);
      showNotFound("Something went wrong loading this article.");
    }
  }

  async function fetchJSON(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Failed to fetch ${path}: ${res.status}`);
    return res.json();
  }

  function renderArticle(id, article) {
    // Tab title + meta description
    document.title = `${article.title} — Sparkline`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", article.dek || "");

    // Breadcrumbs
    const crumbCategory = document.getElementById("breadcrumbCategory");
    if (crumbCategory) {
      crumbCategory.textContent = article.category;
      crumbCategory.href = `${article.categorySlug}.html`;
    }
    const crumbSubtag = document.getElementById("breadcrumbSubtag");
    if (crumbSubtag) crumbSubtag.textContent = article.subtag || article.category;

    // Header
    setText("articleTag", `${article.category} · ${article.subtag || ""}`);
    setText("articleTitle", article.title);
    setText("articleDek", article.dek);
    setText("articleAvatar", article.authorInitials);
    setText("articleAuthor", `Written by ${article.author}`);
    setText("articleDate", `Published ${article.date}`);
    setText("articleReadTime", article.readTime);

    // Body
    const bodyEl = document.getElementById("articleBody");
    if (bodyEl) bodyEl.innerHTML = article.bodyHTML || "<p>This article doesn't have content yet.</p>";

    // Table of contents — built from whatever h2[id] elements the body contains
    buildTOC();

    // Tags
    const tagRow = document.getElementById("articleTags");
    if (tagRow && Array.isArray(article.tags)) {
      tagRow.innerHTML = article.tags.map(t => `<a href="#">${escapeHTML(t)}</a>`).join("");
    }

    // Author card
    setText("authorAvatar", article.authorInitials);
    setText("authorName", article.author);
    setText("authorBio", article.authorBio);

    // Reveal the page now that it's populated
    document.getElementById("articleContent")?.classList.remove("is-hidden");
  }

  function buildTOC() {
    const tocList = document.getElementById("tocList");
    if (!tocList) return;
    const headings = document.querySelectorAll("#articleBody h2[id]");
    if (!headings.length) {
      document.getElementById("articleToc")?.classList.add("is-hidden");
      return;
    }
    tocList.innerHTML = Array.from(headings)
      .map(h => `<li><a href="#${h.id}">${h.textContent}</a></li>`)
      .join("");
    initScrollSpy(headings);
  }

  function initScrollSpy(headings) {
    const tocLinks = document.querySelectorAll("#tocList a");
    const setActive = () => {
      let currentId = "";
      headings.forEach(sec => {
        if (sec.getBoundingClientRect().top < 140) currentId = sec.id;
      });
      tocLinks.forEach(link => {
        link.classList.toggle("active", link.getAttribute("href") === "#" + currentId);
      });
    };
    document.addEventListener("scroll", setActive);
    setActive();
  }

  function renderRelated(currentId, categoryData) {
    const grid = document.getElementById("relatedGrid");
    const heading = document.getElementById("relatedHeading");
    if (!grid) return;

    const others = Object.entries(categoryData)
      .filter(([slug]) => slug !== currentId)
      .slice(0, 3);

    if (!others.length) {
      document.getElementById("relatedSection")?.classList.add("is-hidden");
      return;
    }

    const categoryName = others[0][1].category;
    if (heading) heading.textContent = `More for ${categoryName.toLowerCase()}`;

    grid.innerHTML = others.map(([slug, art]) => `
      <a href="article.html?id=${encodeURIComponent(slug)}" class="post-card">
        <div class="post-thumb" data-tag="${escapeHTML(art.category)}"></div>
        <div class="post-body">
          <span class="post-meta">${escapeHTML((art.subtag || art.category).toUpperCase())} · ${escapeHTML(art.readTime || "")}</span>
          <h3>${escapeHTML(art.title)}</h3>
          <p>${escapeHTML(art.dek || "")}</p>
          <span class="post-link">Read the guide →</span>
        </div>
      </a>
    `).join("");
  }

  function showNotFound(message) {
    document.getElementById("articleContent")?.classList.add("is-hidden");
    document.getElementById("relatedSection")?.classList.add("is-hidden");
    const notFound = document.getElementById("notFound");
    if (notFound) {
      notFound.classList.remove("is-hidden");
      const msgEl = document.getElementById("notFoundMessage");
      if (msgEl) msgEl.textContent = message;
    }
    document.title = "Article not found — Sparkline";
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text || "";
  }

  function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  document.addEventListener("DOMContentLoaded", loadArticle);
})();
