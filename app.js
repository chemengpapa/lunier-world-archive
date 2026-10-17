/*
 * リユニエ世界図書館
 * One controller for browsing, search, world exploration and accessible dialogs.
 * The published setting data stays in data.js; interface settings stay on device.
 */
(() => {
  "use strict";

  const items = typeof archiveItems !== "undefined" ? archiveItems : [];
  const artworks = typeof illustrations !== "undefined" ? illustrations : [];
  const regions = typeof districts !== "undefined" ? districts : [];
  const config = typeof siteConfig !== "undefined" ? siteConfig : {};
  const $ = (selector, root = document) => root?.querySelector(selector) || null;
  const $$ = (selector, root = document) => root ? [...root.querySelectorAll(selector)] : [];
  const text = value => String(value ?? "");
  const escapeHtml = value => text(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
  const normalize = value => text(value).normalize("NFKC").toLocaleLowerCase("ja").trim();
  const modeMaxSpoiler = { reader: 1, part1: 3, author: 4 };
  const modeLabels = { reader: "はじめての方", part1: "第一部を読了した方", author: "すべての設定" };
  const modeDescriptions = {
    reader: "物語の入口となる紹介を表示しています。展開の詳細は伏せています。",
    part1: "第一部の結末に触れる内容を含みます。",
    author: "第一部の結末と、その先の構想に触れる設定を含みます。"
  };
  const categoryLabels = {
    all: "すべて", character: "人物", spirit: "精霊", luminia: "ルミナ",
    district: "地区", city: "都市", term: "用語"
  };
  const pageSize = { archive: 18, gallery: 12 };
  const state = {
    category: "all", query: "", mode: "reader", gallery: "all",
    district: regions[0]?.id ?? "", city: regions[0]?.cities?.[0]?.id ?? "",
    archiveLimit: pageSize.archive, galleryLimit: pageSize.gallery
  };
  const elements = Object.fromEntries([
    "cardsGrid", "galleryGrid", "emptyState", "searchInput", "detailDialog", "dialogContent",
    "closeDialog", "themeToggle", "readingSize", "archiveResultCount", "galleryResultCount",
    "archiveModeLabel", "filterSummary", "clearFilters", "archiveMore", "galleryMore",
    "districtButtons", "districtStage", "districtVisual", "districtMap", "districtSubtitle",
    "districtName", "districtCopy", "districtDescription", "districtSister", "districtLuminia",
    "districtSpirit", "districtKeywords", "cityFocus", "cityFocusName", "cityFocusSummary",
    "cityFocusRelated", "openCityCardBtn", "searchCityRelatedBtn", "filterDistrictBtn"
  ].map(id => [id, document.getElementById(id)]));
  const sisterIntros = {
    axion: { role: "問い、祈り、そして決断。", description: "言葉を大切にしながら、二人とともに進むアクシオン。三姉妹の長姉です。" },
    ordina: { role: "まっすぐな情熱で、前へ。", description: "ためらいながらも、自分の足で踏み出すオルディナ。三姉妹の次女です。" },
    logos: { role: "観察の先に、道を見つける。", description: "静かに世界を見つめ、手がかりを探すロゴス。三姉妹の末妹です。" }
  };
  let previousFocus = null;
  let dialogIsOpen = false;

  function readSetting(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function saveSetting(key, value) {
    try { localStorage.setItem(key, value); } catch { /* Browsing works without storage. */ }
  }

  function setText(id, value) {
    const node = document.getElementById(id);
    if (node) node.textContent = text(value);
  }

  function publicCopy(value) {
    // Omit editing notes from the original archive without changing its source data.
    const sentences = text(value).match(/[^。]+。?|。/g) || [];
    return sentences.filter(sentence => !/星環写本本文の精密項|今後[^。]*(?:詳細化|追加できます|拡張予定)/.test(sentence)).join("").trim();
  }

  function externalUrl(value) {
    try {
      const url = new URL(text(value));
      return url.protocol === "https:" ? url.href : "";
    } catch { return ""; }
  }

  function assetUrl(value) {
    const source = text(value).trim();
    if (/^\.\/assets\/[a-zA-Z0-9_./-]+\.(?:png|jpe?g|webp|svg)$/i.test(source) && !source.includes("..")) return source;
    return externalUrl(source);
  }

  function optimizedSource(source, width) {
    const match = text(source).match(/^\.\/assets\/illustrations\/([a-zA-Z0-9_-]+)\.(?:png|jpe?g)$/i);
    return match ? `./assets/optimized/${match[1]}-${width}.webp` : source;
  }

  function imageDimensions(source) {
    const stem = text(source).match(/\/([a-zA-Z0-9_-]+)\.(?:png|jpe?g)$/i)?.[1];
    const dimensions = stem && window.LunierImageSizes?.[stem];
    return Array.isArray(dimensions) && dimensions.every(value => Number.isFinite(value) && value > 0) ? dimensions : null;
  }

  function responsiveSources(source) {
    const dimensions = imageDimensions(source);
    if (!dimensions || optimizedSource(source, 480) === source) return "";
    const seenWidths = new Set();
    return [480, 960, 1440].flatMap(size => {
      const actualWidth = Math.min(size, dimensions[0]);
      if (seenWidths.has(actualWidth)) return [];
      seenWidths.add(actualWidth);
      return [`${optimizedSource(source, size)} ${actualWidth}w`];
    }).join(", ");
  }

  function imageMarkup(source, alt, { className = "", size = 480, sizes = "(max-width: 640px) 45vw, 320px", eager = false } = {}) {
    const original = assetUrl(source);
    if (!original) return "";
    const optimized = optimizedSource(original, size);
    const sources = responsiveSources(original);
    const responsive = sources ? ` srcset="${escapeHtml(sources)}" sizes="${escapeHtml(sizes)}"` : "";
    const dimensions = imageDimensions(original);
    const dimensionAttributes = dimensions ? ` width="${dimensions[0]}" height="${dimensions[1]}"` : "";
    return `<img class="${escapeHtml(className)}" src="${escapeHtml(optimized)}"${responsive}${dimensionAttributes} data-original-src="${escapeHtml(original)}" alt="${escapeHtml(alt)}" loading="${eager ? "eager" : "lazy"}" decoding="async" />`;
  }

  function attachImageFallbacks(root = document) {
    $$("img[data-original-src]", root).forEach(image => {
      image.addEventListener("error", () => {
        const original = image.dataset.originalSrc;
        image.removeAttribute("srcset");
        image.removeAttribute("sizes");
        if (!image.dataset.fallback) {
          image.dataset.fallback = "original";
          image.src = original;
        } else if (image.dataset.fallback === "original") {
          image.dataset.fallback = "placeholder";
          image.src = "./assets/illustrations/placeholder-missing.svg";
        }
      });
    });
  }

  function imageForItem(item) {
    if (!item) return null;
    return artworks.find(art => normalize(art.character) === normalize(item.name))
      || artworks.find(art => normalize(art.title) === normalize(item.name))
      || artworks.find(art => normalize(art.id).replace(/-art$/, "") === normalize(item.id))
      || null;
  }

  function canRead(item) {
    return Boolean(item) && Number(item.spoilerLevel ?? 0) <= modeMaxSpoiler[state.mode];
  }

  function visibleItemCopy(item) {
    const intro = state.mode === "reader" ? sisterIntros[item.id] : null;
    const summary = intro?.description || publicCopy(item.summary);
    return {
      subtitle: intro?.role || publicCopy(item.subtitle),
      summary,
      detail: state.mode === "reader" ? summary : publicCopy(item.detail || item.summary),
      tags: state.mode === "reader" && intro ? ["三姉妹", text(item.fields?.["ルミナ系統"])] : (item.tags || [])
    };
  }

  function searchableText(item) {
    const copy = visibleItemCopy(item);
    const fields = state.mode === "reader" ? [] : Object.values(item.fields || {}).map(publicCopy);
    return normalize([item.name, copy.subtitle, copy.summary, copy.detail, item.badge, ...copy.tags, ...fields].join(" "));
  }

  function itemMatches(item, category = state.category) {
    return canRead(item)
      && (category === "all" || item.category === category)
      && (!normalize(state.query) || searchableText(item).includes(normalize(state.query)));
  }

  function tagsMarkup(tags, limit = Infinity) {
    return tags.filter(Boolean).slice(0, limit).map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
  }

  function renderCard(item) {
    const copy = visibleItemCopy(item);
    const art = ["character", "spirit"].includes(item.category) ? imageForItem(item) : null;
    return `<button type="button" class="card ${escapeHtml(item.category)}${art ? " has-portrait" : ""}" data-id="${escapeHtml(item.id)}" aria-haspopup="dialog" aria-label="${escapeHtml(item.name)}の紹介を読む">
      ${art ? imageMarkup(art.src, item.name, { className: "card-portrait", sizes: "(max-width: 640px) 90vw, (max-width: 960px) 45vw, 320px" }) : ""}
      <span class="card-copy">
        <span class="card-top"><span class="badge">${escapeHtml(item.badge || categoryLabels[item.category] || "資料")}</span><span class="card-open-label" aria-hidden="true">読む ↗</span></span>
        <span class="card-title">${escapeHtml(item.name)}</span>
        <span class="card-subtitle">${escapeHtml(copy.subtitle)}</span>
        <span class="card-summary">${escapeHtml(copy.summary)}</span>
        <span class="tags">${tagsMarkup(copy.tags, 3)}</span>
      </span>
    </button>`;
  }

  function updateCategoryButtons() {
    $$(".tab[data-category]").forEach(button => {
      const category = button.dataset.category;
      const count = items.filter(item => itemMatches(item, category)).length;
      const active = category === state.category;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.type = "button";
      button.innerHTML = `<span>${escapeHtml(categoryLabels[category] || category)}</span><span class="filter-count" aria-hidden="true">${count}</span>`;
      button.setAttribute("aria-label", `${categoryLabels[category] || category} ${count}件`);
    });
    $$(".tabs[role='tablist']").forEach(group => group.setAttribute("role", "group"));
  }

  function renderCards() {
    const matches = items.filter(item => itemMatches(item));
    const visible = matches.slice(0, state.archiveLimit);
    if (elements.cardsGrid) {
      elements.cardsGrid.innerHTML = visible.map(renderCard).join("");
      elements.cardsGrid.dataset.resultCount = String(matches.length);
      attachImageFallbacks(elements.cardsGrid);
    }
    if (elements.emptyState) elements.emptyState.hidden = matches.length !== 0;
    setText("archiveResultCount", `${matches.length}件のうち${visible.length}件を表示`);
    const summary = [modeLabels[state.mode], categoryLabels[state.category], state.query.trim() ? `「${state.query.trim()}」` : ""].filter(Boolean).join(" · ");
    setText("filterSummary", summary);
    const hasFilters = state.category !== "all" || Boolean(state.query.trim());
    if (elements.clearFilters) {
      elements.clearFilters.hidden = !hasFilters;
      elements.clearFilters.disabled = !hasFilters;
    }
    if (elements.archiveMore) {
      elements.archiveMore.hidden = visible.length >= matches.length;
      elements.archiveMore.textContent = `続きを見る（残り${matches.length - visible.length}件）`;
    }
    updateCategoryButtons();
  }

  function galleryMatches(art, filter = state.gallery) {
    if (filter === "all") return true;
    if (filter === "精霊") return (art.tags || []).some(tag => text(tag).includes("精霊"));
    return (art.tags || []).includes(filter) || normalize(art.character).includes(normalize(filter));
  }

  function artworkDescription(art) {
    if (state.mode !== "reader") return publicCopy(art.description);
    const sister = items.find(item => sisterIntros[item.id] && normalize(item.name) === normalize(art.character));
    return sister ? sisterIntros[sister.id].description : "『三姉妹とリユニエの星環』の世界を描いた公開イラスト。";
  }

  function renderGallery() {
    const matches = artworks.filter(art => galleryMatches(art));
    const visible = matches.slice(0, state.galleryLimit);
    if (elements.galleryGrid) {
      elements.galleryGrid.innerHTML = visible.map(art => `<button type="button" class="gallery-card${(art.tags || []).includes("地区") ? " landscape" : ""}" data-illustration-id="${escapeHtml(art.id)}" aria-haspopup="dialog" aria-label="${escapeHtml(art.title)}のイラストを大きく見る">
        ${imageMarkup(art.src, art.title, { sizes: "(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 280px" })}
        <span class="gallery-text"><span class="badge">${escapeHtml((art.tags || []).find(tag => !text(tag).includes("ビジュアル")) || "イラスト")}</span><span class="gallery-title">${escapeHtml(art.title)}</span><span class="gallery-description">大きく見る <span aria-hidden="true">↗</span></span></span>
      </button>`).join("");
      elements.galleryGrid.dataset.resultCount = String(matches.length);
      attachImageFallbacks(elements.galleryGrid);
    }
    setText("galleryResultCount", `${matches.length}点のうち${visible.length}点を表示`);
    if (elements.galleryMore) {
      elements.galleryMore.hidden = visible.length >= matches.length;
      elements.galleryMore.textContent = `続きを見る（残り${matches.length - visible.length}点）`;
    }
    $$(".gallery-tab[data-gallery]").forEach(button => {
      const active = button.dataset.gallery === state.gallery;
      const count = artworks.filter(art => galleryMatches(art, button.dataset.gallery)).length;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.type = "button";
      button.setAttribute("aria-label", `${button.dataset.gallery === "all" ? "すべて" : button.dataset.gallery} ${count}点`);
    });
  }

  function getCurrentDistrict() {
    return regions.find(region => region.id === state.district) || regions[0];
  }

  function getCurrentCity() {
    const district = getCurrentDistrict();
    return district?.cities?.find(city => city.id === state.city) || district?.cities?.[0];
  }

  function getCityItem(city) {
    if (!city) return null;
    const aliases = { sena: "wolf-forest-noagriff" };
    const id = aliases[city.id] || city.id;
    return items.find(item => item.id === id && item.category === "city") || null;
  }

  function renderCityFocus() {
    const city = getCurrentCity();
    if (!city) return;
    setText("cityFocusName", city.name);
    setText("cityFocusSummary", publicCopy(city.summary));
    const item = getCityItem(city);
    const related = [...new Set([...(city.related || []), ...(item?.tags || []).slice(0, 3)])];
    if (elements.cityFocusRelated) elements.cityFocusRelated.innerHTML = tagsMarkup(related, 6);
    if (elements.openCityCardBtn) elements.openCityCardBtn.textContent = "この街の紹介を読む";
    $$("[data-city-id]", elements.districtMap || document).forEach(button => {
      const active = button.dataset.cityId === city.id;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  function renderDistrictExplorer() {
    const district = getCurrentDistrict();
    if (!district) return;
    if (!district.cities.some(city => city.id === state.city)) state.city = district.cities[0]?.id || "";
    if (elements.districtButtons) {
      elements.districtButtons.innerHTML = regions.map(region => `<button type="button" class="district-btn${region.id === district.id ? " active" : ""}" data-district="${escapeHtml(region.id)}" aria-pressed="${region.id === district.id}" aria-controls="districtStage">${escapeHtml(region.name)}</button>`).join("");
      elements.districtButtons.setAttribute("role", "group");
      elements.districtButtons.setAttribute("aria-label", "探索する地区");
    }
    if (elements.districtStage) {
      elements.districtStage.classList.remove("tone-life", "tone-logic", "tone-meaning");
      if (["life", "logic", "meaning"].includes(district.tone)) elements.districtStage.classList.add(`tone-${district.tone}`);
    }
    // Prefer the public landscape illustration over the older diagram placeholder.
    const artwork = artworks.find(art => art.id === `${district.id}-art`);
    const image = assetUrl(artwork?.src || district.image);
    if (elements.districtVisual && image) {
      elements.districtVisual.classList.add("has-image");
      elements.districtVisual.style.setProperty("--district-image", `url("${optimizedSource(image, 960)}")`);
    }
    const info = {
      districtSubtitle: district.subtitle, districtName: district.name, districtCopy: district.copy,
      districtDescription: district.description, districtSister: district.sister,
      districtLuminia: district.luminia, districtSpirit: district.greatSpirit
    };
    Object.entries(info).forEach(([id, value]) => setText(id, publicCopy(value)));
    if (elements.districtKeywords) elements.districtKeywords.innerHTML = tagsMarkup(district.keywords || []);
    if (elements.districtMap) {
      elements.districtMap.setAttribute("role", "group");
      elements.districtMap.setAttribute("aria-label", `${district.name}の都市`);
      elements.districtMap.innerHTML = district.cities.map((city, index) => `<button type="button" class="city-node${city.id === state.city ? " active" : ""}" data-city-id="${escapeHtml(city.id)}" aria-pressed="${city.id === state.city}" aria-controls="cityFocus"><span class="city-number" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span><span><strong>${escapeHtml(city.name)}</strong><small>${escapeHtml(publicCopy(city.summary))}</small></span><span class="city-arrow" aria-hidden="true">→</span></button>`).join("");
    }
    renderCityFocus();
  }

  function scrollToSection(id) {
    const section = document.getElementById(id);
    if (!section) return;
    const reduceMotion = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.scrollIntoView?.({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  function applyArchiveSearch(query) {
    state.query = text(query);
    state.category = "all";
    state.archiveLimit = pageSize.archive;
    if (elements.searchInput) elements.searchInput.value = state.query;
    renderCards();
    scrollToSection("archive");
  }

  function clearFilters() {
    state.query = "";
    state.category = "all";
    state.archiveLimit = pageSize.archive;
    if (elements.searchInput) elements.searchInput.value = "";
    renderCards();
    elements.searchInput?.focus({ preventScroll: true });
  }

  function setMode(mode) {
    if (!(mode in modeMaxSpoiler)) return;
    state.mode = mode;
    state.archiveLimit = pageSize.archive;
    $$(".mode-btn[data-mode]").forEach(button => {
      const active = button.dataset.mode === mode;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.type = "button";
    });
    setText("archiveModeLabel", modeDescriptions[mode]);
    renderCards();
    renderGallery();
  }

  function showDialog(markup) {
    const dialog = elements.detailDialog;
    if (!dialog || !elements.dialogContent) return;
    if (!dialogIsOpen) previousFocus = document.activeElement;
    elements.dialogContent.innerHTML = markup;
    attachImageFallbacks(elements.dialogContent);
    dialog.setAttribute("aria-labelledby", "dialogTitle");
    dialog.setAttribute("aria-modal", "true");
    if (!dialogIsOpen) {
      if (typeof dialog.showModal === "function") {
        try { dialog.showModal(); } catch { dialog.setAttribute("open", ""); }
      } else {
        dialog.setAttribute("open", "");
        dialog.setAttribute("role", "dialog");
        dialog.classList.add("dialog-fallback");
      }
    }
    dialogIsOpen = true;
    document.body.classList.add("dialog-open");
    elements.dialogContent.scrollTop = 0;
    dialog.scrollTop = 0;
    elements.closeDialog?.focus({ preventScroll: true });
  }

  function finishDialogClose() {
    if (!dialogIsOpen) return;
    dialogIsOpen = false;
    document.body.classList.remove("dialog-open");
    if (previousFocus?.isConnected && typeof previousFocus.focus === "function") previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  function hideDialog() {
    const dialog = elements.detailDialog;
    if (!dialog) return;
    if (typeof dialog.close === "function" && dialog.hasAttribute("open")) dialog.close();
    else dialog.removeAttribute("open");
    finishDialogClose();
  }

  function paragraphMarkup(value) {
    return publicCopy(value).split(/\n+/).filter(Boolean).map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join("");
  }

  function openArchiveDialog(id) {
    const item = items.find(candidate => candidate.id === id);
    if (!item) return;
    if (!canRead(item)) {
      showDialog(`<div class="dialog-inner"><p class="section-kicker">物語を大切に読むために</p><h2 id="dialogTitle">この紹介は、物語の先で。</h2><p>この項目は第一部の展開に触れるため、いまの表示範囲では詳しい紹介を伏せています。</p><p>第一部を読み終えたら、資料庫の表示範囲を切り替えてお楽しみください。</p><button type="button" class="primary-link button-like" data-close-dialog>紹介へ戻る</button></div>`);
      return;
    }
    const copy = visibleItemCopy(item);
    const art = imageForItem(item);
    const fields = Object.entries(item.fields || {}).filter(([key, value]) => {
      if (!value || /今後|準備中|未設定/.test(text(value))) return false;
      return state.mode !== "reader" || ["ルミナ系統", "象徴色", "地区"].includes(key);
    });
    showDialog(`<div class="dialog-inner${art ? " dialog-with-image" : ""}">
      ${art ? imageMarkup(art.src, item.name, { className: "dialog-image", size: 1440, sizes: "(max-width: 640px) 94vw, 860px", eager: true }) : ""}
      <div class="dialog-reading"><p class="section-kicker">${escapeHtml(item.badge || categoryLabels[item.category] || "資料")}</p><h2 id="dialogTitle">${escapeHtml(item.name)}</h2><p class="dialog-subtitle">${escapeHtml(copy.subtitle)}</p><div class="dialog-meta">${tagsMarkup(copy.tags, 6)}</div>${paragraphMarkup(copy.detail || copy.summary)}
      ${fields.length ? `<dl class="detail-list">${fields.map(([key, value]) => `<div><dt>${escapeHtml(key)}</dt><dd>${escapeHtml(publicCopy(value))}</dd></div>`).join("")}</dl>` : ""}
      ${state.mode === "reader" ? '<p class="dialog-reader-note">はじめての方への紹介です。物語の先は、本編でお楽しみください。</p>' : ""}</div>
    </div>`);
  }

  function openCityDialog() {
    const city = getCurrentCity();
    const district = getCurrentDistrict();
    if (!city || !district) return;
    const item = getCityItem(city);
    if (item) return openArchiveDialog(item.id);
    showDialog(`<div class="dialog-inner"><p class="section-kicker">${escapeHtml(district.name)}</p><h2 id="dialogTitle">${escapeHtml(city.name)}</h2>${paragraphMarkup(city.summary)}<div class="dialog-meta">${tagsMarkup(city.related || [])}</div><button type="button" class="primary-link button-like" data-city-search="${escapeHtml(city.name)}">関連する紹介を探す</button></div>`);
  }

  function openIllustrationDialog(id) {
    const art = artworks.find(candidate => candidate.id === id);
    if (!art) return;
    const related = artworks.filter(candidate => galleryMatches(candidate));
    const index = related.indexOf(art);
    const previous = related[(index - 1 + related.length) % related.length];
    const next = related[(index + 1) % related.length];
    showDialog(`<div class="dialog-inner illustration-detail">
      ${imageMarkup(art.src, art.title, { className: "dialog-image", size: 1440, sizes: "(max-width: 640px) 94vw, 1100px", eager: true })}
      <div class="dialog-reading"><p class="section-kicker">イラスト</p><h2 id="dialogTitle">${escapeHtml(art.title)}</h2><div class="dialog-meta">${tagsMarkup(art.tags || [])}</div>${paragraphMarkup(artworkDescription(art))}
      ${related.length > 1 && index >= 0 ? `<div class="gallery-dialog-nav"><button type="button" class="ghost-button" data-illustration-id="${escapeHtml(previous.id)}" aria-label="前のイラスト：${escapeHtml(previous.title)}">← 前のイラスト</button><span class="gallery-position" aria-label="${index + 1}点目、全${related.length}点">${index + 1} / ${related.length}</span><button type="button" class="ghost-button" data-illustration-id="${escapeHtml(next.id)}" aria-label="次のイラスト：${escapeHtml(next.title)}">次のイラスト →</button></div>` : ""}</div>
    </div>`);
  }

  function renderConfiguration() {
    if (config.title) setText("siteTitle", config.title);
    setText("siteTagline", config.tagline || "");
    setText("storySynopsis", publicCopy(config.synopsis || ""));
    setText("authorName", config.author?.name || "ケミパパ");
    setText("authorBio", publicCopy(config.author?.bio || ""));
    const hero = $("#mainVisual");
    if (hero && assetUrl(config.mainVisual)) {
      const original = assetUrl(config.mainVisual);
      hero.src = optimizedSource(original, 960);
      const sources = responsiveSources(original);
      if (sources) {
        hero.srcset = sources;
        hero.sizes = "(max-width: 760px) 94vw, 50vw";
      }
      const dimensions = imageDimensions(original);
      if (dimensions) { hero.width = dimensions[0]; hero.height = dimensions[1]; }
      hero.dataset.originalSrc = original;
      hero.decoding = "async";
      hero.fetchPriority = "high";
    }
    const themeChips = $("#themeChips");
    if (themeChips) themeChips.innerHTML = (config.themes || []).map(theme => `<span class="theme-chip">${escapeHtml(theme)}</span>`).join("");
    const readLinks = $("#readLinksGrid");
    const publicLinks = (config.readLinks || []).filter(link => externalUrl(link.url));
    if (readLinks && publicLinks.length) readLinks.innerHTML = publicLinks.map(link => `<article class="read-link-card"><span class="link-status">${text(link.label).includes("note") ? "物語と制作の記録" : "本編を読む"}</span><h3>${escapeHtml(link.label)}</h3><p><strong>${escapeHtml(link.role)}</strong></p><p>${escapeHtml(publicCopy(link.description))}</p><a class="enabled" href="${escapeHtml(externalUrl(link.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}で開く <span aria-hidden="true">↗</span><span class="sr-only">（新しいタブ）</span></a></article>`).join("");
    const spotlight = $("#characterSpotlight");
    if (spotlight) spotlight.innerHTML = ["axion", "ordina", "logos"].map(id => {
      const item = items.find(candidate => candidate.id === id);
      if (!item) return "";
      const intro = sisterIntros[id];
      const art = imageForItem(item);
      return `<button type="button" class="character-spotlight-card ${id}" data-character-id="${id}" aria-haspopup="dialog" aria-label="${escapeHtml(item.name)}の紹介を読む">${art ? imageMarkup(art.src, item.name, { className: "character-portrait", sizes: "(max-width: 640px) 90vw, 33vw" }) : ""}<span class="character-copy"><span class="character-subtitle">${escapeHtml(intro.role)}</span><span class="character-name">${escapeHtml(item.name)}</span><span class="character-description">${escapeHtml(intro.description)}</span><span class="character-open-label" aria-hidden="true">三姉妹に出会う ↗</span></span></button>`;
    }).join("");
    const authorLinks = $("#authorLinks");
    if (authorLinks) authorLinks.innerHTML = (config.author?.links || []).filter(link => externalUrl(link.url)).map(link => `<a class="enabled" href="${escapeHtml(externalUrl(link.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)} <span aria-hidden="true">↗</span><span class="sr-only">（新しいタブ）</span></a>`).join("");
    attachImageFallbacks(document);
  }

  function applyTheme(theme) {
    const light = theme === "light";
    document.body.classList.toggle("light", light);
    document.documentElement.dataset.theme = light ? "light" : "dark";
    if (!elements.themeToggle) return;
    elements.themeToggle.textContent = light ? "☾" : "☀";
    const label = light ? "夜の配色に切り替える" : "明るい配色に切り替える";
    elements.themeToggle.setAttribute("aria-label", label);
    elements.themeToggle.setAttribute("title", label);
    elements.themeToggle.setAttribute("aria-pressed", String(!light));
    $("meta[name='theme-color']")?.setAttribute("content", light ? "#f7f4ed" : "#101725");
  }

  function applyReadingSize(size) {
    const large = size === "large";
    document.body.classList.toggle("large-text", large);
    document.body.dataset.reading = large ? "large" : "comfortable";
    if (!elements.readingSize) return;
    elements.readingSize.setAttribute("aria-pressed", String(large));
    const label = large ? "文字を標準に戻す" : "文字を大きくする";
    elements.readingSize.setAttribute("aria-label", label);
    elements.readingSize.setAttribute("title", label);
    elements.readingSize.innerHTML = `<span aria-hidden="true">Aa</span><span class="utility-label">${large ? "標準へ" : "文字"}</span>`;
  }

  function closeSiteMenu(event) {
    if (event.target.closest("#siteMenu a[href]")) {
      const menu = $("#siteMenu");
      if (menu) menu.open = false;
    }
  }

  function bindEvents() {
    document.addEventListener("click", event => {
      const button = event.target.closest("button");
      closeSiteMenu(event);
      if (!button) return;
      if (button.matches(".tab[data-category]")) {
        state.category = button.dataset.category in categoryLabels ? button.dataset.category : "all";
        state.archiveLimit = pageSize.archive;
        renderCards();
      } else if (button.matches(".mode-btn[data-mode]")) setMode(button.dataset.mode);
      else if (button.matches(".gallery-tab[data-gallery]")) {
        state.gallery = button.dataset.gallery;
        state.galleryLimit = pageSize.gallery;
        renderGallery();
      } else if (button.matches("[data-clear-filters], #clearFilters")) clearFilters();
      else if (button.matches("[data-close-dialog], #closeDialog")) hideDialog();
      else if (button.matches("[data-character-id]")) openArchiveDialog(button.dataset.characterId);
      else if (button.matches("[data-id]")) openArchiveDialog(button.dataset.id);
      else if (button.matches("[data-illustration-id]")) openIllustrationDialog(button.dataset.illustrationId);
      else if (button.matches("[data-district]")) {
        state.district = button.dataset.district;
        state.city = getCurrentDistrict()?.cities?.[0]?.id || "";
        renderDistrictExplorer();
      } else if (button.matches("[data-city-id]")) {
        state.city = button.dataset.cityId;
        renderCityFocus();
      } else if (button.matches("[data-map-filter]")) applyArchiveSearch(button.dataset.mapFilter);
      else if (button.matches("#openCityCardBtn")) openCityDialog();
      else if (button.matches("#searchCityRelatedBtn")) applyArchiveSearch(getCurrentCity()?.name || "");
      else if (button.matches("#filterDistrictBtn")) applyArchiveSearch((getCurrentDistrict()?.name || "").replace("地区", ""));
      else if (button.matches("[data-city-search]")) {
        const query = button.dataset.citySearch;
        hideDialog();
        applyArchiveSearch(query);
      } else if (button.matches("#archiveMore")) {
        state.archiveLimit += pageSize.archive;
        const previousCount = $$(".card", elements.cardsGrid).length;
        renderCards();
        $$(".card", elements.cardsGrid)[previousCount]?.focus({ preventScroll: true });
      } else if (button.matches("#galleryMore")) {
        state.galleryLimit += pageSize.gallery;
        const previousCount = $$(".gallery-card", elements.galleryGrid).length;
        renderGallery();
        $$(".gallery-card", elements.galleryGrid)[previousCount]?.focus({ preventScroll: true });
      } else if (button.matches("#themeToggle")) {
        const theme = document.body.classList.contains("light") ? "dark" : "light";
        applyTheme(theme);
        saveSetting("lunier-theme", theme);
      } else if (button.matches("#readingSize")) {
        const size = document.body.classList.contains("large-text") ? "comfortable" : "large";
        applyReadingSize(size);
        saveSetting("lunier-reading-size", size);
      }
    });
    elements.searchInput?.addEventListener("input", event => {
      state.query = event.target.value;
      state.archiveLimit = pageSize.archive;
      renderCards();
    });
    elements.searchInput?.addEventListener("search", event => {
      state.query = event.target.value;
      state.archiveLimit = pageSize.archive;
      renderCards();
    });
    elements.detailDialog?.addEventListener("close", finishDialogClose);
    elements.detailDialog?.addEventListener("cancel", event => { event.preventDefault(); hideDialog(); });
    elements.detailDialog?.addEventListener("click", event => {
      if (event.target !== elements.detailDialog) return;
      const rect = elements.detailDialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) hideDialog();
    });
    document.addEventListener("keydown", event => {
      if (!dialogIsOpen) return;
      if (event.key === "Escape") { event.preventDefault(); hideDialog(); return; }
      if (event.key !== "Tab") return;
      const focusable = $$("button:not([disabled]), a[href], input:not([disabled]), [tabindex='0']", elements.detailDialog).filter(node => !node.hidden);
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (!first) return;
      if (event.shiftKey && (document.activeElement === first || !elements.detailDialog.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    });
    window.addEventListener("storage", event => {
      if (event.key === "lunier-theme") applyTheme(event.newValue === "light" ? "light" : "dark");
      if (event.key === "lunier-reading-size") applyReadingSize(event.newValue);
    });
  }

  function observeSections() {
    // Content remains visible even if this enhancement or its API is unavailable.
    $$(".reveal").forEach(node => node.classList.add("is-visible"));
    if (typeof IntersectionObserver !== "function") return;
    const sectionLinks = $$("[data-section-link]");
    const sections = sectionLinks.map(link => document.getElementById(link.hash?.slice(1))).filter(Boolean);
    if (!sections.length) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        sectionLinks.forEach(link => {
          const active = link.hash === `#${entry.target.id}`;
          link.classList.toggle("active", active);
          if (active) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-15% 0px -55% 0px", threshold: 0 });
    [...new Set(sections)].forEach(section => observer.observe(section));
  }

  renderConfiguration();
  renderDistrictExplorer();
  setMode("reader");
  applyTheme(readSetting("lunier-theme") === "light" ? "light" : "dark");
  applyReadingSize(readSetting("lunier-reading-size"));
  bindEvents();
  observeSections();

  // Small public interface for direct links and regression checks; every route is gated.
  window.LunierArchive = Object.freeze({ openArchiveDialog, openIllustrationDialog });
})();
