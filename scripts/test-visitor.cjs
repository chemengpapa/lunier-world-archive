#!/usr/bin/env node
"use strict";

// DOM integration checks, not a substitute for browser/mobile layout QA.
// Run: npm install --prefix /tmp/lunier-test jsdom
//      node scripts/test-visitor.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require("jsdom"));
} catch {
  try {
    ({ JSDOM, VirtualConsole } = require("/tmp/lunier-test/node_modules/jsdom"));
  } catch {
    console.error("Install test dependency: npm install --prefix /tmp/lunier-test jsdom");
    process.exit(1);
  }
}

const root = path.resolve(__dirname, "..");
const source = name => fs.readFileSync(path.join(root, name), "utf8");
const dataContext = {};
vm.createContext(dataContext);
vm.runInContext(source("data.js") + ";globalThis.testData={siteConfig,archiveItems,illustrations,districts};", dataContext);
const data = JSON.parse(JSON.stringify(dataContext.testData));
let passed = 0;
async function check(label, task) {
  await task();
  passed += 1;
  console.log(`PASS ${label}`);
}

async function boot(options = {}) {
  const errors = [];
  const storage = new Map(Object.entries(options.storage || {}));
  const consoleBridge = new VirtualConsole();
  consoleBridge.on("jsdomError", error => errors.push(error));
  const scripts = [];
  let html = source(options.entry || "index.html").replace(/<script\b([^>]*?)src=["']([^"']+)["']([^>]*)><\/script>/gi, (tag, before, src, after) => {
    if (/^(https?:)?\/\//.test(src)) return "";
    const local = path.resolve(root, src);
    assert(local.startsWith(root + path.sep), `Script must stay inside repository: ${src}`);
    assert(fs.existsSync(local), `Script is missing: ${src}`);
    let script = fs.readFileSync(local, "utf8");
    if (path.basename(local) === "data.js" && options.dataAppend) script += `\n${options.dataAppend}`;
    scripts.push(`<script>${script.replace(/<\/script/gi, "<\\/script")}</script>`);
    return "";
  });
  // Classic deferred scripts execute after parsing, including scripts in visitor.html's head.
  html = html.replace(/<\/body>/i, () => scripts.join("\n") + "</body>");
  const dom = new JSDOM(html, {
    url: `https://example.test/lunier-world-archive/${options.entry || "index.html"}`,
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole: consoleBridge,
    beforeParse(window) {
      window.IntersectionObserver = class {
        observe(target) { target.classList.add("is-visible"); }
        unobserve() {}
        disconnect() {}
      };
      window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
      window.HTMLElement.prototype.scrollIntoView = function () {};
      window.scrollTo = function () {};
      window.HTMLDialogElement.prototype.showModal = options.unsupportedDialog ? undefined : function () {
        this.open = true;
        this.querySelector("[autofocus], button, a[href], [tabindex]")?.focus();
      };
      window.HTMLDialogElement.prototype.close = options.unsupportedDialog ? undefined : function () {
        this.open = false;
        this.dispatchEvent(new window.Event("close"));
      };
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          if (options.deniedStorage) throw new window.DOMException("Storage denied", "SecurityError");
          return {
            getItem: key => storage.has(key) ? storage.get(key) : null,
            setItem: (key, value) => {
              if (options.fullStorage) throw new window.DOMException("Storage full", "QuotaExceededError");
              storage.set(key, String(value));
            },
            removeItem: key => storage.delete(key),
            clear: () => storage.clear(),
          };
        },
      });
    },
  });
  await new Promise(resolve => {
    if (dom.window.document.readyState === "complete") resolve();
    else dom.window.addEventListener("load", resolve, { once: true });
  });
  const window = dom.window;
  return {
    dom, window, document: window.document, errors, storage,
    click(selector) {
      const node = window.document.querySelector(selector);
      assert(node, `Missing clickable element: ${selector}`);
      node.click();
      return node;
    },
    search(value) {
      const input = window.document.querySelector("#searchInput");
      input.value = value;
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    },
    close() { dom.window.close(); },
  };
}

function expandResults(app, selector) {
  let remaining = 100;
  let more = app.document.querySelector(selector);
  while (more && !more.hidden && !more.disabled) {
    assert(remaining-- > 0, `${selector} never finished loading results`);
    more.click();
    more = app.document.querySelector(selector);
  }
}

function renderedCardIds(app, expand = true) {
  if (expand) expandResults(app, "#archiveMore");
  return [...app.document.querySelectorAll("#cardsGrid [data-id]")].map(node => node.dataset.id).sort();
}

function assertNativeButton(node, label) {
  assert(node, `Missing ${label}`);
  assert.equal(node.tagName, "BUTTON", `${label} must support native keyboard activation`);
  assert(node.textContent.trim() || node.getAttribute("aria-label"), `${label} needs an accessible name`);
  assert.notEqual(node.type, "submit", `${label} must not accidentally submit a form`);
}

const pageFragments = new Map();
function localPageFragments(filename) {
  if (!pageFragments.has(filename)) {
    const page = new JSDOM(source(filename));
    const ids = [...page.window.document.querySelectorAll("[id]")].map(node => node.id);
    assert.equal(new Set(ids).size, ids.length, `Duplicate IDs in ${filename}`);
    pageFragments.set(filename, new Set(ids));
    page.window.close();
  }
  return pageFragments.get(filename);
}

function assertLocalLinks(app) {
  const current = app.document;
  const entry = app.window.location.href;
  for (const anchor of current.querySelectorAll("a[href]")) {
    const raw = anchor.getAttribute("href");
    const url = new URL(raw, entry);
    assert(["https:", "mailto:"].includes(url.protocol), `Unsafe link protocol: ${raw}`);
    if (url.origin !== new URL(entry).origin) continue;
    const filename = path.basename(url.pathname) || "index.html";
    assert(["index.html", "visitor.html"].includes(filename), `Unexpected local page: ${raw}`);
    assert(fs.existsSync(path.join(root, filename)), `Missing local page: ${raw}`);
    if (!url.hash) continue;
    const id = decodeURIComponent(url.hash.slice(1));
    const onCurrentPage = filename === "index.html" && current.getElementById("cardsGrid") || filename === "visitor.html" && current.getElementById("visitorApp");
    assert(onCurrentPage ? current.getElementById(id) : localPageFragments(filename).has(id), `Broken local fragment: ${raw}`);
  }
}

function expectedCardIds({ category = "all", maxSpoiler = 1, query = "" } = {}) {
  return data.archiveItems.filter(item => {
    if ((item.spoilerLevel ?? 0) > maxSpoiler) return false;
    if (category !== "all" && item.category !== category) return false;
    return [item.name, item.subtitle, item.summary, item.detail, item.badge, ...(item.tags || []), ...Object.values(item.fields || {})]
      .join(" ").toLowerCase().includes(query.toLowerCase().trim());
  }).map(item => item.id).sort();
}

function assertNoErrors(app) {
  assert.equal(app.errors.length, 0, app.errors.map(error => error.stack || error.message).join("\n"));
}

let imageManifest;
function assertResponsiveAssets(app) {
  if (!imageManifest) {
    const manifestPath = path.join(root, "assets/optimized/manifest.json");
    assert(fs.existsSync(manifestPath), "Optimized public image manifest is missing");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    imageManifest = new Map(manifest.flatMap(original => original.variants.map(variant => [`./assets/optimized/${variant.file}`, { ...variant, originalWidth: original.width }])));
  }
  for (const image of app.document.querySelectorAll("img[srcset]")) {
    const candidates = image.getAttribute("srcset").split(",").map(candidate => candidate.trim().split(/\s+/));
    const seenWidths = new Set();
    assert(image.getAttribute("sizes")?.trim(), "Responsive images need an intended display size");
    for (const [asset, descriptor] of candidates) {
      const variant = imageManifest.get(asset);
      assert(variant, `Unknown optimized image: ${asset}`);
      assert(fs.existsSync(path.resolve(root, asset)), `Missing srcset asset: ${asset}`);
      assert.equal(descriptor, `${variant.width}w`, `Srcset width must match the generated image: ${asset}`);
      assert(variant.width <= variant.originalWidth, `Image was unnecessarily enlarged: ${asset}`);
      assert(!seenWidths.has(descriptor), `Duplicate srcset descriptor: ${descriptor}`);
      seenWidths.add(descriptor);
    }
  }
}

async function regression() {
  const app = await boot();
  let readerSearchIndex;
  const visibleReaderMatches = query => [...readerSearchIndex].filter(([, text]) => text.includes(query.toLowerCase())).map(([id]) => id).sort();
  try {
    await check("archive pagination keeps the page bounded and exposes all matching records", () => {
      const total = expectedCardIds().length;
      const firstPage = renderedCardIds(app, false);
      assert.equal(firstPage.length, Math.min(total, 18));
      assert.equal(new Set(firstPage).size, firstPage.length);
      assert.match(app.document.querySelector("#archiveResultCount").textContent, new RegExp(`${total}件`));
      assert.deepEqual(renderedCardIds(app), expectedCardIds());
      readerSearchIndex = new Map([...app.document.querySelectorAll("#cardsGrid [data-id]")].map(card => {
        const item = data.archiveItems.find(record => record.id === card.dataset.id);
        // Public tags remain searchable even when the compact card shows only a few.
        const publicTags = ["axion", "ordina", "logos"].includes(item.id) ? [] : item.tags || [];
        return [item.id, `${card.textContent} ${publicTags.join(" ")}`.toLowerCase()];
      }));
      assert.equal(app.document.querySelector("#archiveMore").hidden, true);
      assert.equal(app.document.querySelector("#archiveResultCount").getAttribute("role"), "status");
    });
    await check("initial archive, synopsis, three sisters and public read links", () => {
      assertNoErrors(app);
      assert.deepEqual(renderedCardIds(app), expectedCardIds());
      assert.equal(app.document.querySelector("#storySynopsis").textContent, data.siteConfig.synopsis);
      assert.equal(app.document.querySelectorAll("#characterSpotlight [data-character-id]").length, 3);
      assert.equal(app.document.querySelectorAll("#readLinksGrid a.enabled").length, data.siteConfig.readLinks.filter(link => link.url).length);
      assert([...app.document.querySelectorAll('a[href]')].some(link => link.href === data.siteConfig.primaryRead.url));
    });
    await check("archive search, no results and category tabs", () => {
      app.search("ロゴス");
      assert.deepEqual(renderedCardIds(app), visibleReaderMatches("ロゴス"));
      app.search("no-such-lunier-card-987654321");
      assert.equal(renderedCardIds(app).length, 0);
      assert.equal(app.document.querySelector("#emptyState").hidden, false);
      assert.match(app.document.querySelector("#archiveResultCount").textContent, /0件/);
      assert.equal(app.document.querySelector("#archiveMore").hidden, true);
      app.search("");
      app.click('.tab[data-category="character"]');
      assert.deepEqual(renderedCardIds(app), expectedCardIds({ category: "character" }));
      app.click('.tab[data-category="all"]');
    });
    await check("filter reset recovers from no results and preserves the selected spoiler mode", () => {
      app.click('.mode-btn[data-mode="part1"]');
      app.click('.tab[data-category="spirit"]');
      app.search("no-results-987654321");
      app.click("#emptyState [data-clear-filters]");
      assert.equal(app.document.querySelector("#searchInput").value, "");
      assert.equal(app.document.querySelector('.tab[data-category="all"]').getAttribute("aria-pressed"), "true");
      assert.equal(app.document.querySelector('.mode-btn[data-mode="part1"]').getAttribute("aria-pressed"), "true");
      assert.deepEqual(renderedCardIds(app), expectedCardIds({ maxSpoiler: 3 }));
      app.search("ロゴス");
      app.click("#clearFilters");
      assert.deepEqual(renderedCardIds(app), expectedCardIds({ maxSpoiler: 3 }));
      app.click('.mode-btn[data-mode="reader"]');
    });
    await check("reader / completed part one / author modes still filter spoilers", () => {
      for (const [mode, maxSpoiler] of [["part1", 3], ["author", 4], ["reader", 1]]) {
        app.click(`.mode-btn[data-mode="${mode}"]`);
        assert.deepEqual(renderedCardIds(app), expectedCardIds({ maxSpoiler }));
      }
    });
    await check("archive dialog, sister spotlight and gallery dialog", () => {
      const first = app.click("#cardsGrid [data-id]");
      assert.equal(app.document.querySelector("#detailDialog").open, true);
      const item = data.archiveItems.find(item => item.id === first.dataset.id);
      assert.equal(app.document.querySelector("#dialogContent h2").textContent, item.name);
      app.click("#closeDialog");
      assert.equal(app.document.querySelector("#detailDialog").open, false);
      app.click('#characterSpotlight [data-character-id="logos"]');
      assert.match(app.document.querySelector("#dialogContent").textContent, /ロゴス/);
      app.click("#closeDialog");
      app.click('.gallery-tab[data-gallery="三姉妹"]');
      assert(app.document.querySelectorAll("#galleryGrid .gallery-card").length > 0);
      app.click("#galleryGrid .gallery-card");
      assert.equal(app.document.querySelector("#detailDialog").open, true);
      app.click("#closeDialog");
      app.click('.gallery-tab[data-gallery="all"]');
      expandResults(app, "#galleryMore");
      assert.equal(app.document.querySelectorAll("#galleryGrid .gallery-card").length, data.illustrations.length);
    });
    await check("record and gallery cards expose native keyboard controls and dialog focus returns to the opener", () => {
      const triggers = ["#cardsGrid [data-id]", "#characterSpotlight [data-character-id]", "#galleryGrid [data-illustration-id]"];
      for (const selector of triggers) {
        const trigger = app.document.querySelector(selector);
        assertNativeButton(trigger, selector);
        trigger.focus();
        trigger.click();
        const modal = app.document.querySelector("#detailDialog");
        assert.equal(modal.open, true);
        assert(modal.contains(app.document.activeElement), "Opening a dialog must move keyboard focus inside it");
        const heading = app.document.getElementById(modal.getAttribute("aria-labelledby"));
        assert(heading?.textContent.trim(), "The dialog must have a named heading");
        app.click("#closeDialog");
        assert.equal(app.document.activeElement, trigger, "Closing a dialog must return focus to its opener");
      }
    });
    await check("gallery reading navigation stays within its filter and closing returns to the original image", () => {
      app.click('.gallery-tab[data-gallery="三姉妹"]');
      expandResults(app, "#galleryMore");
      const gallery = [...app.document.querySelectorAll("#galleryGrid [data-illustration-id]")];
      assert(gallery.length > 1, "The selected gallery must have multiple illustrations for navigation");
      const titleFor = node => data.illustrations.find(art => art.id === node.dataset.illustrationId).title;
      const opener = gallery[0];
      opener.focus();
      opener.click();
      app.click('#dialogContent [aria-label^="次のイラスト"]');
      assert.equal(app.document.querySelector("#dialogTitle").textContent, titleFor(gallery[1]));
      app.click('#dialogContent [aria-label^="前のイラスト"]');
      assert.equal(app.document.querySelector("#dialogTitle").textContent, titleFor(opener));
      app.click('#dialogContent [aria-label^="前のイラスト"]');
      assert.equal(app.document.querySelector("#dialogTitle").textContent, titleFor(gallery.at(-1)));
      assertResponsiveAssets(app);
      app.click("#closeDialog");
      assert.equal(app.document.activeElement, opener);
      app.click('.gallery-tab[data-gallery="all"]');
    });
    await check("direct detail requests cannot bypass the selected spoiler level", () => {
      const hidden = data.archiveItems.find(item => (item.spoilerLevel ?? 0) > 1);
      assert(hidden, "The archive must contain a spoiler-gated regression case");
      const loreSentence = hidden.detail.split("。")[0];
      app.window.LunierArchive.openArchiveDialog(hidden.id);
      const modal = app.document.querySelector("#detailDialog");
      assert(!modal.open || !app.document.querySelector("#dialogContent").textContent.includes(loreSentence), "Direct detail access exposed restricted text");
      if (modal.open) app.click("#closeDialog");
      app.click('.mode-btn[data-mode="author"]');
      app.window.LunierArchive.openArchiveDialog(hidden.id);
      assert.equal(modal.open, true);
      assert(app.document.querySelector("#dialogContent").textContent.includes(loreSentence));
      app.click("#closeDialog");
      app.click('.mode-btn[data-mode="reader"]');
    });
    await check("district and city focus, related filter and world ring", () => {
      for (const district of data.districts) {
        app.click(`[data-district="${district.id}"]`);
        assert.equal(app.document.querySelector("#districtName").textContent, district.name);
        assert.equal(app.document.querySelectorAll("#districtMap [data-city-id]").length, district.cities.length);
        assert.equal(app.document.querySelector("#cityFocusName").textContent, district.cities[0].name);
        for (const city of district.cities) {
          const node = app.document.querySelector(`#districtMap [data-city-id="${city.id}"]`);
          assertNativeButton(node, city.name);
          node.click();
          assert.equal(app.document.querySelector("#cityFocusName").textContent, city.name);
          assert.equal(node.getAttribute("aria-pressed"), "true");
          assert.equal(app.document.querySelector("#detailDialog").open, false, "Selecting a city should leave its map context visible");
          app.click("#openCityCardBtn");
          const item = data.archiveItems.find(item => item.id === city.id && item.category === "city");
          assert.equal(app.document.querySelector("#detailDialog").open, true);
          const title = app.document.querySelector("#dialogContent h2").textContent;
          if (item) assert.equal(title, item.name);
          else {
            // The source map's sena ID collides with a character ID; it must still open a city.
            assert(title.includes(district.name.replace("地区", "")), `Wrong detail for ${city.name}: ${title}`);
            assert.notEqual(title, data.archiveItems.find(record => record.id === city.id)?.name);
          }
          app.click("#closeDialog");
        }
        app.click("#filterDistrictBtn");
        assert.equal(app.document.querySelector("#searchInput").value, district.name.replace("地区", ""));
      }
      app.click('[data-map-filter="論理"]');
      assert.equal(app.document.querySelector("#searchInput").value, "論理");
      assert.deepEqual(renderedCardIds(app), visibleReaderMatches("論理"));
      app.search("");
    });
    await check("theme toggles and persists", () => {
      const before = app.document.body.classList.contains("light");
      app.click("#themeToggle");
      assert.equal(app.document.body.classList.contains("light"), !before);
      assert.equal(app.storage.get("lunier-theme"), before ? "dark" : "light");
      assertNoErrors(app);
    });
    await check("reading size changes are exposed, persisted and leave all archive functions usable", () => {
      assertNativeButton(app.document.querySelector("#readingSize"), "reading size control");
      app.click("#readingSize");
      assert.equal(app.document.body.classList.contains("large-text"), true);
      assert.equal(app.document.querySelector("#readingSize").getAttribute("aria-pressed"), "true");
      assert.equal(app.storage.get("lunier-reading-size"), "large");
      app.search("ロゴス");
      assert.deepEqual(renderedCardIds(app), visibleReaderMatches("ロゴス"));
      app.search("");
      app.click("#readingSize");
      assert.equal(app.document.body.classList.contains("large-text"), false);
      assert.equal(app.storage.get("lunier-reading-size"), "comfortable");
    });
    await check("all rendered anchors, local images and referenced public assets exist", () => {
      assertLocalLinks(app);
      assertResponsiveAssets(app);
      for (const anchor of app.document.querySelectorAll('a[href^="#"]')) {
        const id = decodeURIComponent(anchor.getAttribute("href").slice(1));
        assert(!id || app.document.getElementById(id), `Broken anchor #${id}`);
      }
      const assets = [data.siteConfig.mainVisual, ...data.illustrations.map(item => item.src), ...data.districts.map(item => item.image), ...[...app.document.querySelectorAll("img[src],script[src],link[href]")].map(node => node.getAttribute("src") || node.getAttribute("href"))].filter(Boolean);
      for (const asset of assets) {
        if (/^(https?:|data:|#)/.test(asset)) continue;
        assert(fs.existsSync(path.resolve(root, asset.split(/[?#]/)[0])), `Missing public asset: ${asset}`);
      }
      for (const link of data.siteConfig.readLinks) {
        if (link.url) assert.equal(new URL(link.url).protocol, "https:");
      }
    });
  } finally { app.close(); }

  const light = await boot({ storage: { "lunier-theme": "light", "lunier-reading-size": "large" } });
  try {
    await check("saved theme and reading size restore without hiding existing content", () => {
      assert.equal(light.document.body.classList.contains("light"), true);
      assert.equal(light.document.body.classList.contains("large-text"), true);
      assert.equal(light.document.querySelector("#readingSize").getAttribute("aria-pressed"), "true");
      assertNoErrors(light);
      assert.deepEqual(renderedCardIds(light), expectedCardIds());
    });
  } finally { light.close(); }

  for (const options of [{ deniedStorage: true }, { fullStorage: true }]) {
    const unavailable = await boot(options);
    try {
      await check(`archive and theme tolerate ${options.deniedStorage ? "denied" : "full"} storage`, () => {
        assertNoErrors(unavailable);
        assert.deepEqual(renderedCardIds(unavailable), expectedCardIds());
        unavailable.click("#themeToggle");
        unavailable.click("#readingSize");
        assertNoErrors(unavailable);
        assert.equal(unavailable.document.body.classList.contains("light"), true);
        assert.equal(unavailable.document.body.classList.contains("large-text"), true);
      });
    } finally { unavailable.close(); }
  }

  const unsafe = await boot({ dataAppend: `
    siteConfig.primaryRead.url = "javascript:alert(1)";
    siteConfig.readLinks.push({ label: "Unsafe link", url: "data:text/html,unsafe" });
    siteConfig.author.links.push({ label: "Unsafe author", url: "javascript:alert(2)" });
    const qaPublicItem = archiveItems.find(item => (item.spoilerLevel || 0) <= 1 && !["axion", "ordina", "logos"].includes(item.id));
    qaPublicItem.summary = '<img id="injected-test-node" src=x onerror="alert(3)">';
    qaPublicItem.detail += " QA_HIDDEN_DETAIL_987654321";
    qaPublicItem.fields = { ...qaPublicItem.fields, "QA": "QA_HIDDEN_FIELD_987654321" };
  ` });
  try {
    await check("untrusted display strings stay text and unsafe configured URLs are never rendered as links", () => {
      assertNoErrors(unsafe);
      assertLocalLinks(unsafe);
      assert.equal(unsafe.document.querySelector("#injected-test-node"), null);
      assert.equal(unsafe.document.querySelector('a[href^="javascript:"], a[href^="data:"]'), null);
      assert.deepEqual(renderedCardIds(unsafe), expectedCardIds());
      assert(unsafe.document.querySelector("#cardsGrid").textContent.includes('<img id="injected-test-node"'), "The escaped input must reach the displayed content sink");
    });
    await check("reader details and search omit hidden text even on records whose introduction is public", () => {
      const item = data.archiveItems.find(record => (record.spoilerLevel || 0) <= 1 && !["axion", "ordina", "logos"].includes(record.id));
      unsafe.window.LunierArchive.openArchiveDialog(item.id);
      assert(!unsafe.document.querySelector("#dialogContent").textContent.includes("QA_HIDDEN_"));
      unsafe.click("#closeDialog");
      for (const query of ["QA_HIDDEN_DETAIL_987654321", "QA_HIDDEN_FIELD_987654321"]) {
        unsafe.search(query);
        assert.equal(renderedCardIds(unsafe).length, 0, "A reader query matched undisclosed text");
      }
      unsafe.click('.mode-btn[data-mode="author"]');
      assert.deepEqual(renderedCardIds(unsafe), [item.id]);
      unsafe.window.LunierArchive.openArchiveDialog(item.id);
      const detail = unsafe.document.querySelector("#dialogContent").textContent;
      assert(detail.includes("QA_HIDDEN_DETAIL_987654321"));
      assert(detail.includes("QA_HIDDEN_FIELD_987654321"));
      unsafe.click("#closeDialog");
      assertNoErrors(unsafe);
    });
  } finally { unsafe.close(); }

  const fallbackDialog = await boot({ unsupportedDialog: true });
  try {
    await check("archive detail remains available with named controls when native dialog is unsupported", () => {
      const trigger = fallbackDialog.document.querySelector("#cardsGrid [data-id]");
      trigger.focus();
      trigger.click();
      const modal = fallbackDialog.document.querySelector("#detailDialog");
      assert.equal(modal.open, true);
      assert(modal.contains(fallbackDialog.document.activeElement));
      fallbackDialog.click("#closeDialog");
      assert.equal(modal.open, false);
      assert.equal(fallbackDialog.document.activeElement, trigger);
      trigger.click();
      fallbackDialog.document.dispatchEvent(new fallbackDialog.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      assert.equal(modal.open, false, "Escape must close the fallback detail view");
      assert.equal(fallbackDialog.document.activeElement, trigger);
      assertNoErrors(fallbackDialog);
    });
  } finally { fallbackDialog.close(); }
}

async function visitorChecks() {
  if (!fs.existsSync(path.join(root, "visitor-data.js")) || !fs.existsSync(path.join(root, "visitor.js"))) {
    console.log("SKIP visitor integration: implementation files are not present yet");
    return;
  }
  const story = require(path.join(root, "visitor-data.js"));
  function startingState() {
    return { ...story.initialState(), screen: "scene" };
  }
  const routes = [];
  function enumerate(route = []) {
    if (route.length === story.scenes.length) { routes.push(route); return; }
    for (const choice of story.scenes[route.length].choices) enumerate([...route, choice.id]);
  }
  enumerate();

  await check("visitor data is five consecutive scenes, three meaningful choices each and three public sisters", () => {
    assert.equal(story.version, 1);
    assert.equal(story.scenes.length, 5);
    assert.equal(routes.length, 243);
    assert.equal(new Set(story.scenes.map(scene => scene.id)).size, 5);
    assert.deepEqual(story.sisters.map(sister => sister.id).sort(), ["axion", "logos", "ordina"]);
    for (const scene of story.scenes) {
      assert(scene.title);
      assert.equal(scene.choices.length, 3);
      assert.equal(new Set(scene.choices.map(choice => choice.id)).size, 3);
      for (const choice of scene.choices) {
        assert(choice.id && choice.label && choice.result && choice.memory, `Incomplete choice in ${scene.id}`);
      }
    }
    for (const sister of story.sisters) {
      assert(sister.name && sister.description && sister.greeting);
      assert(fs.existsSync(path.resolve(root, sister.image)), `Missing public sister image: ${sister.image}`);
      assert(!sister.image.includes("project_sources"), "Private project uploads must not be shipped as visitor images");
    }
  });

  await check("all 243 paths finish with five memories, legal state and unchanged previous state", () => {
    for (const route of routes) {
      let state = startingState();
      for (let index = 0; index < route.length; index++) {
        assert.equal(state.index, index);
        assert.equal(state.screen, "scene");
        assert.equal(state.phase, "choice");
        const before = JSON.stringify(state);
        const chosen = story.choose(state, route[index]);
        assert.equal(JSON.stringify(state), before, "choose must not mutate the input state");
        assert.equal(chosen.phase, "consequence");
        assert.equal(chosen.answers.length, index + 1);
        assert.equal(chosen.answers[index], route[index]);
        assert(story.validateState(chosen));
        assert.equal(story.getChoice(chosen, index).id, route[index]);
        assert.equal(typeof story.getCarry(chosen, index), "string");
        state = story.advance(chosen);
        assert(story.validateState(state));
      }
      assert.equal(state.screen, "ending");
      const ending = story.getEnding(state);
      assert(ending.title && ending.paragraphs.length > 0);
      assert.equal(ending.journal.length, 5);
      for (let index = 0; index < route.length; index++) {
        assert.equal(ending.journal[index].memory, story.scenes[index].choices.find(choice => choice.id === route[index]).memory);
      }
    }
  });

  await check("saved state validation rejects invalid, incompatible and untrusted choices", () => {
    for (const value of [null, undefined, "broken", [], {}, { ...startingState(), version: 999 }, { ...startingState(), screen: "unknown" }, { ...startingState(), index: -1 }, { ...startingState(), index: 5 }, { ...startingState(), phase: "unknown" }, { ...startingState(), answers: ["<img src=x onerror=alert(1)>"] }, { ...startingState(), index: 1, answers: [story.scenes[4].choices[0].id] }]) {
      assert.equal(story.validateState(value), null, `Invalid state was accepted: ${JSON.stringify(value)}`);
    }
  });

  const app = await boot({ entry: "visitor.html" });
  const visitor = () => app.document.querySelector("#visitorApp");
  const action = name => `#visitorApp [data-action="${name}"]`;
  const choose = id => app.click(`#visitorApp [data-choice="${id}"]`);
  const next = () => app.click(action("next"));
  function assertEnding(instance) {
    const ending = instance.document.querySelector("#visitorEnding");
    assert(ending, "The five choices must reach a visitor ending");
    assert.equal(ending.querySelectorAll(".v-sister").length, 3);
    assert.equal(ending.querySelectorAll(".v-journal li").length, 5);
    for (const sister of story.sisters) assert(ending.textContent.includes(sister.name));
    const read = ending.querySelector("a[data-primary-read]");
    assert(read, "The ending must link to the published work");
    assert.equal(read.href, data.siteConfig.primaryRead.url);
    assertLocalLinks(instance);
    assertNoErrors(instance);
  }
  function assertVisitorAssets(instance) {
    assertResponsiveAssets(instance);
    for (const element of instance.document.querySelectorAll("#visitorApp img[src], link[rel='stylesheet'][href]")) {
      const asset = element.getAttribute("src") || element.getAttribute("href");
      assert(!/^(https?:|data:)/.test(asset), `Visitor media must use shipped public assets: ${asset}`);
      assert(fs.existsSync(path.resolve(root, asset)), `Missing visitor asset: ${asset}`);
    }
  }
  function finish(instance, route = routes[0]) {
    for (const choiceId of route) {
      instance.click(`#visitorApp [data-choice="${choiceId}"]`);
      assertVisitorAssets(instance);
      instance.click('#visitorApp [data-action="next"]');
    }
    assertEnding(instance);
    assertVisitorAssets(instance);
  }
  try {
    await check("visitor starts at an introduction and selection shows consequence before advancing", () => {
      assert(visitor());
      assertVisitorAssets(app);
      assert(app.document.querySelector(action("start")));
      assert(!app.document.querySelector("#visitorEnding"));
      app.click(action("start"));
      assert.equal(visitor().querySelectorAll("[data-choice]").length, 3);
      assert.equal(app.document.activeElement, visitor().querySelector(".v-title"));
      for (const choice of visitor().querySelectorAll("[data-choice]")) assertNativeButton(choice, "visitor choice");
      choose(story.scenes[0].choices[1].id);
      assert(visitor().textContent.includes(story.scenes[0].choices[1].result));
      assert(app.document.querySelector(action("next")));
      assert.equal(app.document.activeElement, visitor().querySelector(".v-consequence h2"));
      const saved = story.validateState(JSON.parse(app.storage.get(story.storageKey)));
      assert(saved);
      assert.equal(saved.phase, "consequence");
      assert.equal(saved.index, 0);
      assert.equal(visitor().querySelectorAll(".v-journey-record li").length, saved.answers.length, "The in-progress record must contain only choices already made");
      next();
      assert.equal(visitor().querySelectorAll("[data-choice]").length, 3);
      assert.equal(app.document.activeElement, visitor().querySelector(".v-title"));
      assertNoErrors(app);
    });

    await check("back undoes a choice and branching removes obsolete later answers", () => {
      app.click(action("back"));
      assert.equal(visitor().querySelectorAll("[data-choice]").length, 3);
      let saved = story.validateState(JSON.parse(app.storage.get(story.storageKey)));
      assert.equal(saved.index, 0);
      assert.equal(saved.answers.length, 0);
      choose(story.scenes[0].choices[2].id);
      app.click(action("back"));
      saved = story.validateState(JSON.parse(app.storage.get(story.storageKey)));
      assert.equal(saved.index, 0);
      assert.equal(saved.phase, "choice");
      assert.equal(saved.answers.length, 0);
    });

    await check("all 243 DOM routes reach all three sisters and the prologue with a return path to the archive", () => {
      for (const route of routes) {
        finish(app, route);
        assert(app.document.querySelector('#visitorEnding a[href="./index.html"]'));
        app.click(action("reset"));
        app.click('#visitorResetDialog [data-action="confirm-reset"]');
      }
      assertNoErrors(app);
    });

    await check("reset cancel retains progress and reset confirmation clears only visitor progress", () => {
      finish(app);
      const before = app.storage.get(story.storageKey);
      app.storage.set("unrelated-test-key", "keep");
      app.storage.set("lunier-theme", "light");
      app.click(action("reset"));
      const resetTrigger = app.document.querySelector(action("reset"));
      assert(app.document.querySelector("#visitorResetDialog").contains(app.document.activeElement), "Reset confirmation must receive keyboard focus");
      app.click('#visitorResetDialog [data-action="cancel-reset"]');
      assert.equal(app.document.activeElement, resetTrigger);
      assert.equal(app.storage.get(story.storageKey), before);
      assertEnding(app);
      app.click(action("reset"));
      app.click('#visitorResetDialog [data-action="confirm-reset"]');
      assert.equal(visitor().querySelectorAll("[data-choice]").length, 3);
      assert.equal(app.storage.get("unrelated-test-key"), "keep");
      assert.equal(app.storage.get("lunier-theme"), "light");
      const saved = app.storage.get(story.storageKey);
      assert(!saved || (JSON.parse(saved).screen === "scene" && JSON.parse(saved).index === 0 && JSON.parse(saved).answers.length === 0));
      assertNoErrors(app);
    });
  } finally { app.close(); }

  const visitorPreferences = await boot({ entry: "visitor.html", storage: { "lunier-theme": "light", "lunier-reading-size": "large" } });
  try {
    await check("visitor reading preferences restore and changing text size preserves the journey", () => {
      assert.equal(visitorPreferences.document.body.classList.contains("light"), true);
      assert.equal(visitorPreferences.document.body.classList.contains("large-text"), true);
      assert.equal(visitorPreferences.document.querySelector("#readingSize").getAttribute("aria-pressed"), "true");
      assertNativeButton(visitorPreferences.document.querySelector("#readingSize"), "visitor reading size control");
      visitorPreferences.click('#visitorApp [data-action="start"]');
      visitorPreferences.click(`#visitorApp [data-choice="${story.scenes[0].choices[0].id}"]`);
      const before = visitorPreferences.storage.get(story.storageKey);
      visitorPreferences.click("#themeToggle");
      assert.equal(visitorPreferences.document.body.classList.contains("light"), false);
      assert.equal(visitorPreferences.storage.get("lunier-theme"), "dark");
      assert.equal(visitorPreferences.document.querySelector("#themeToggle").getAttribute("aria-pressed"), "true");
      visitorPreferences.click("#readingSize");
      assert.equal(visitorPreferences.document.body.classList.contains("large-text"), false);
      assert.equal(visitorPreferences.storage.get("lunier-reading-size"), "comfortable");
      assert.equal(visitorPreferences.storage.get(story.storageKey), before);
      visitorPreferences.click('#visitorApp [data-action="next"]');
      assert.equal(visitorPreferences.document.querySelectorAll("#visitorApp [data-choice]").length, 3);
      assertNoErrors(visitorPreferences);
    });
  } finally { visitorPreferences.close(); }

  let checkpoint = story.choose(startingState(), story.scenes[0].choices[1].id);
  checkpoint = story.advance(checkpoint);
  checkpoint = story.choose(checkpoint, story.scenes[1].choices[2].id);
  const resumed = await boot({ entry: "visitor.html", storage: { [story.storageKey]: JSON.stringify(checkpoint) } });
  try {
    await check("reload offers explicit resume and restores the exact consequence and following route", () => {
      assert(resumed.document.querySelector('#visitorApp [data-action="resume"]'));
      resumed.click('#visitorApp [data-action="resume"]');
      assert(resumed.document.querySelector("#visitorApp").textContent.includes(story.scenes[1].choices[2].result));
      resumed.click('#visitorApp [data-action="next"]');
      for (let index = 2; index < 5; index++) {
        resumed.click(`#visitorApp [data-choice="${story.scenes[index].choices[0].id}"]`);
        resumed.click('#visitorApp [data-action="next"]');
      }
      assertEnding(resumed);
    });
  } finally { resumed.close(); }

  let completed = startingState();
  for (const choiceId of routes[routes.length - 1]) completed = story.advance(story.choose(completed, choiceId));
  const completedReload = await boot({ entry: "visitor.html", storage: { [story.storageKey]: JSON.stringify(completed) } });
  try {
    await check("finished journey resumes, and its final choice can be changed without losing earlier memories", () => {
      completedReload.click('#visitorApp [data-action="resume"]');
      assertEnding(completedReload);
      completedReload.click('#visitorApp [data-action="back"]');
      const saved = story.validateState(JSON.parse(completedReload.storage.get(story.storageKey)));
      assert.equal(saved.index, 4);
      assert.equal(saved.answers.length, 4);
      assert.equal(saved.phase, "choice");
      completedReload.click(`#visitorApp [data-choice="${story.scenes[4].choices[0].id}"]`);
      completedReload.click('#visitorApp [data-action="next"]');
      assertEnding(completedReload);
      const memories = [...completedReload.document.querySelectorAll(".v-journal li span")].map(node => node.textContent);
      assert.equal(memories[4], story.scenes[4].choices[0].memory);
      for (let index = 0; index < 4; index++) assert.equal(memories[index], story.scenes[index].choices[2].memory);
    });
  } finally { completedReload.close(); }

  for (const [label, options] of [
    ["corrupt JSON", { storage: { [story.storageKey]: "{broken" } }],
    ["incompatible saved version", { storage: { [story.storageKey]: JSON.stringify({ ...checkpoint, version: 999 }) } }],
    ["denied localStorage", { deniedStorage: true }],
    ["full localStorage", { fullStorage: true }],
    ["unsupported native dialog", { unsupportedDialog: true }],
  ]) {
    const fallback = await boot({ ...options, entry: "visitor.html" });
    try {
      await check(`${label} keeps visitor fully usable`, () => {
        assertNoErrors(fallback);
        if (["corrupt JSON", "incompatible saved version"].includes(label)) {
          assert.equal(fallback.document.querySelector("#visitorSaveHint").dataset.saveState, "recovered", "A broken save must not be reported as storage denial");
        }
        fallback.click('#visitorApp [data-action="start"]');
        if (options.deniedStorage || options.fullStorage) assert.equal(fallback.document.querySelector("#visitorSaveHint").dataset.saveState, "unavailable");
        fallback.click("#readingSize");
        assert.equal(fallback.document.body.classList.contains("large-text"), true);
        finish(fallback);
        fallback.click('#visitorApp [data-action="reset"]');
        fallback.click('#visitorResetDialog [data-action="cancel-reset"]');
        assertEnding(fallback);
        fallback.click('#visitorApp [data-action="reset"]');
        fallback.click('#visitorResetDialog [data-action="confirm-reset"]');
        assert.equal(fallback.document.querySelectorAll("#visitorApp [data-choice]").length, 3);
        assertNoErrors(fallback);
      });
    } finally { fallback.close(); }
  }

  const noSafeRead = await boot({ entry: "visitor.html", dataAppend: `
    siteConfig.primaryRead.url = "javascript:alert(1)";
    siteConfig.readLinks.forEach(link => { link.url = "data:text/html,unsafe"; });
  ` });
  try {
    await check("visitor ending falls back to the reading entrance when no safe public work URL is configured", () => {
      noSafeRead.click('#visitorApp [data-action="start"]');
      for (const choiceId of routes[0]) {
        noSafeRead.click(`#visitorApp [data-choice="${choiceId}"]`);
        noSafeRead.click('#visitorApp [data-action="next"]');
      }
      assert(noSafeRead.document.querySelector("#visitorEnding"));
      assert.equal(noSafeRead.document.querySelector('a[data-primary-read]'), null);
      assert(noSafeRead.document.querySelector('#visitorEnding a[href="./index.html#read"]'));
      assertLocalLinks(noSafeRead);
      assertNoErrors(noSafeRead);
    });
  } finally { noSafeRead.close(); }
}

(async () => {
  if (!process.argv.includes("--visitor-only")) await regression();
  if (!process.argv.includes("--archive-only")) await visitorChecks();
  console.log(`\n${passed} checks passed. DOM/data coverage only; real browser layout, touch, image decoding and mobile rendering were not verified.`);
})().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
