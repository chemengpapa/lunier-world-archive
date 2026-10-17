(function () {
  "use strict";
  const story = window.VisitorStory;
  const app = document.getElementById("visitorApp");
  if (!story || !app) return;
  const status = document.getElementById("visitorStatus");
  const saveHint = document.getElementById("visitorSaveHint");
  const resetDialog = document.getElementById("visitorResetDialog");
  const resetBackdrop = document.getElementById("visitorResetBackdrop");
  const readingSize = document.getElementById("readingSize");
  const themeToggle = document.getElementById("themeToggle");
  let state = story.initialState();
  let pending = null;
  let canSave = true;
  let recoveredSave = false;
  let resetTrigger = null;
  let fallbackModal = false;
  let modalBackground = [];
  const config = typeof siteConfig === "object" ? siteConfig : {};

  function escape(value) {
    return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  }
  function safeUrl(value) {
    try { const url = new URL(value); return url.protocol === "https:" ? url.href : ""; } catch { return ""; }
  }
  function applyReadingSize(value) {
    const large = value === "large";
    document.body.classList.toggle("large-text", large);
    document.body.dataset.reading = large ? "large" : "comfortable";
    readingSize.setAttribute("aria-pressed", String(large));
    const label = large ? "文字を標準に戻す" : "文字を大きくする";
    readingSize.setAttribute("aria-label", label);
    readingSize.title = label;
  }
  function applyTheme(value) {
    const light = value === "light";
    document.body.classList.toggle("light", light);
    document.documentElement.dataset.theme = light ? "light" : "dark";
    themeToggle.setAttribute("aria-pressed", String(!light));
    const label = light ? "夜の配色に切り替える" : "明るい配色に切り替える";
    themeToggle.setAttribute("aria-label", label);
    themeToggle.title = label;
    themeToggle.querySelector("span").textContent = light ? "☾" : "☀";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#f7f4ed" : "#101725");
  }
  try { applyReadingSize(localStorage.getItem("lunier-reading-size")); } catch { applyReadingSize("comfortable"); }
  try { applyTheme(localStorage.getItem("lunier-theme")); } catch { applyTheme("dark"); }
  readingSize.addEventListener("click", () => {
    const value = document.body.classList.contains("large-text") ? "comfortable" : "large";
    applyReadingSize(value);
    try { localStorage.setItem("lunier-reading-size", value); } catch { /* The setting still works for this page. */ }
  });
  themeToggle.addEventListener("click", () => {
    const value = document.body.classList.contains("light") ? "dark" : "light";
    applyTheme(value);
    try { localStorage.setItem("lunier-theme", value); } catch { /* The setting still works for this page. */ }
  });
  window.addEventListener("storage", event => {
    if (event.key === "lunier-reading-size") applyReadingSize(event.newValue);
    if (event.key === "lunier-theme") applyTheme(event.newValue);
  });
  // Only already-public references from the archive are used for the story.
  function sisterImage(sister) {
    const source = typeof illustrations !== "undefined" ? illustrations.find(item => item.id === `${sister.id}-art`)?.src : null;
    return typeof source === "string" && /^\.\/assets\/illustrations\/[\w.-]+$/.test(source) ? source : sister.image;
  }
  function imageMarkup(source, alt, className, portrait = false, priority = false) {
    const stem = source.match(/^\.\/assets\/illustrations\/([\w.-]+)\.(?:png|jpg|jpeg)$/i)?.[1];
    const optimized = stem ? `./assets/optimized/${stem}` : null;
    const src = optimized ? `${optimized}-${portrait ? "480" : "960"}.webp` : source;
    const responsive = optimized && !portrait ? ` srcset="${escape(optimized)}-480.webp 480w, ${escape(optimized)}-960.webp 960w, ${escape(optimized)}-1440.webp 1440w" sizes="(min-width: 1000px) 42vw, 100vw"` : "";
    return `<img class="${escape(className)}" src="${escape(src)}"${responsive} data-original="${escape(source)}" alt="${escape(alt)}" width="${portrait ? "96" : "1536"}" height="${portrait ? "128" : "1024"}" ${priority ? 'fetchpriority="high" loading="eager"' : 'loading="lazy"'} decoding="async" />`;
  }
  function readLink() {
    const primary = safeUrl(config.primaryRead?.url);
    if (primary) return { url: primary, platform: config.primaryRead.platform || "本編" };
    const alternative = (config.readLinks || []).find(link => safeUrl(link.url));
    return alternative ? { url: safeUrl(alternative.url), platform: alternative.label } : null;
  }
  function savedMessage() {
    if (!canSave) {
      saveHint.dataset.saveState = "unavailable";
      saveHint.textContent = "この環境では途中の保存ができません。ページを開いたまま、最後まで楽しめます。";
    } else if (recoveredSave) {
      saveHint.dataset.saveState = "recovered";
      saveHint.textContent = "以前の旅の記録を読み込めませんでした。新しい旅を始めると、選択をここから保存できます。";
    } else {
      saveHint.dataset.saveState = "saved";
      saveHint.textContent = "旅の記録はこのブラウザに自動保存。図書館へ戻っても、続きから再開できます。";
    }
  }
  // Invalid data and a browser that refuses storage are separate conditions.
  try {
    const raw = localStorage.getItem(story.storageKey);
    if (raw) {
      let restored = null;
      try { restored = story.validateState(JSON.parse(raw)); } catch { /* Treat malformed JSON as a damaged record. */ }
      if (!restored) recoveredSave = true;
      if (restored?.screen !== "intro") pending = restored;
      if (!restored || restored.screen === "intro") {
        try { localStorage.removeItem(story.storageKey); } catch { canSave = false; }
      }
    }
  } catch { canSave = false; }
  function persist() {
    try {
      localStorage.setItem(story.storageKey, JSON.stringify(state));
      canSave = true;
      recoveredSave = false;
    } catch { canSave = false; }
    savedMessage();
  }
  function visual(image, landscape, reveal = false, priority = false) {
    return `<div class="v-visual">
      ${imageMarkup(`./assets/illustrations/${image}`, `${landscape}の風景イラスト`, "v-scene-image", false, priority)}
      <div class="v-visual-shade"></div><div class="v-orbit" aria-hidden="true"></div>
      <div class="v-visual-caption"><small>${reveal ? "地図に描かれた景色" : "扉の向こうに広がる世界"}</small><strong>${escape(landscape)}</strong></div>
    </div>`;
  }
  function progress(index, complete = false) {
    return `<ol class="v-progress" aria-label="5つの選択の進み具合">${story.scenes.map((scene, i) => {
      const done = i < index || complete;
      const current = i === index && !complete;
      const label = done ? `第${i + 1}章、${scene.title}、完了` : current ? `第${i + 1}章、${scene.title}、現在の場面` : `第${i + 1}章、これから`;
      return `<li class="v-step${done ? " is-done" : ""}"${current ? ' aria-current="step"' : ""}><span aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><span class="v-sr-only">${escape(label)}</span></li>`;
    }).join("")}</ol>`;
  }
  function portraits() {
    const descriptions = ["紫髪の旅人", "赤髪の旅人", "淡い髪の旅人"];
    return `<div class="v-portrait-row" aria-label="出会った三人の旅人">${story.sisters.map((sister, i) => `<span class="v-portrait">${imageMarkup(sisterImage(sister), descriptions[i], "", true)}</span>`).join("")}<span>同じ灯りを囲む、三人の旅人</span></div>`;
  }
  function journeyRecord() {
    if (!state.answers.length) return "";
    return `<details class="v-journey-record"><summary>ここまでの足跡 <span>選んだ行動 ${state.answers.length} / 5</span></summary><ol>${state.answers.map((id, i) => `<li><strong>${escape(story.scenes[i].title)}</strong><span>${escape(story.getChoice(state, i).memory)}</span></li>`).join("")}</ol></details>`;
  }
  function intro() {
    return `<section class="v-shell v-intro">
      ${visual("sephiros-main.jpg", "セフィロス地区", false, true)}
      <div class="v-content">
        <p class="v-kicker">A DOORWAY TO LUNIER <span>· 物語体験</span></p>
        <h1 class="v-title" tabindex="-1">リユニエに<br>迷い込んだ来訪者</h1>
        ${pending ? `<aside class="v-resume" aria-label="保存された旅"><p>あなたの旅の記録が残っています。</p><div class="v-actions"><button type="button" class="v-primary" data-action="resume">${pending.screen === "ending" ? "旅のしおりを開く" : `続きから歩く · 第${pending.index + 1}章`} <span aria-hidden="true">→</span></button><button type="button" class="v-text-button" data-action="reset">初めから始める</button></div></aside>` : ""}
        <p class="v-intro-lead">知らない世界で、<br>あなたなら、どんな一歩を選ぶ？</p>
        <div class="v-prose"><p>読みかけの一冊に挟まっていた、名のない栞。触れた瞬間、紙の感触が冷たい石へ変わった。</p><p>顔を上げると、見慣れない夕空の下で街道が続いている。元の場所へ戻る道は見えない。けれど、遠くに小さな灯りがある。</p></div>
        ${!pending ? `<div class="v-actions"><button type="button" class="v-primary" data-action="start">扉を開く <span aria-hidden="true">→</span></button></div>` : ""}
        <p class="v-chapter-meta"><span>5つの選択</span><span>約3〜5分</span><span>予備知識は不要</span></p>
        <details class="v-about"><summary>この物語体験について</summary><p class="v-note">本編の世界観をもとにした、体験用の仮の一幕です。ここでの出来事や選択は、本編の正史を定めるものではありません。選択に正解・不正解はありません。</p></details>
      </div>
    </section>`;
  }
  function sceneView() {
    const scene = story.scenes[state.index];
    const selected = story.getChoice(state, state.index);
    const carry = story.getCarry(state, state.index);
    const answered = state.phase === "consequence";
    return `<section class="v-shell v-scene">
      ${visual(scene.image, scene.landscape, true)}
      <div class="v-content" id="visitorContent">
        <div class="v-scene-toolbar"><button type="button" class="v-text-button" data-action="back"><span aria-hidden="true">←&nbsp;</span> ${answered ? "この選択を選び直す" : state.index === 0 ? "扉の前へ" : "前の場面へ"}</button><span class="v-scene-count"><strong>第${state.index + 1}章</strong> / 全5章</span></div>
        ${progress(state.index)}
        <div class="v-scene-heading"><p>${escape(scene.time)}${answered ? " · 選択のあと" : ""}</p><h1 class="v-title" tabindex="-1">${escape(scene.title)}</h1></div>
        ${!answered && carry ? `<div class="v-carry"><p>${escape(carry)}</p></div>` : ""}
        ${answered ? `<div class="v-consequence">
          <p class="v-consequence-label">あなたが選んだ一歩</p>
          <h2 tabindex="-1">${escape(selected.label)}</h2>
          <p>${escape(selected.result)}</p>
          ${selected.quote ? `<blockquote><p>「${escape(selected.quote)}」</p><cite>${escape(selected.voice)}</cite></blockquote>` : ""}
        </div>
        <div class="v-actions v-next-actions"><button type="button" class="v-primary" data-action="next">${state.index === story.scenes.length - 1 ? "三人の名前を聞く" : "その先へ歩く"} <span aria-hidden="true">→</span></button></div>` : `
        <div class="v-prose">${scene.paragraphs.map(p => `<p>${escape(p)}</p>`).join("")}</div>
        <p class="v-question" id="visitorQuestion">${escape(scene.question)}</p>
        <div class="v-choice-list" role="group" aria-labelledby="visitorQuestion">${scene.choices.map((choice, i) => `<button type="button" class="v-choice" data-choice="${escape(choice.id)}"><span class="v-choice-number" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><span><strong>${escape(choice.label)}</strong><small>${escape(choice.hint)}</small></span><span class="v-choice-arrow" aria-hidden="true">→</span></button>`).join("")}</div>`}
        ${state.index >= 2 || (state.index === 1 && answered) ? portraits() : ""}
        ${journeyRecord()}
      </div>
    </section>`;
  }
  function ending() {
    const end = story.getEnding(state);
    const primary = readLink();
    return `<section class="v-shell v-ending" id="visitorEnding">
      ${visual("noagriff-main.jpg", "ノアグリフ地区", true)}
      <div class="v-content" id="visitorContent">
        <p class="v-kicker">YOUR FIRST ENCOUNTER <span>· 夜明け</span></p>
        ${progress(4, true)}
        <h1 class="v-title" tabindex="-1">その夜、<br>三姉妹に出会った。</h1>
        <div class="v-prose"><p>${escape(end.paragraphs[0])}</p></div>
        <div class="v-sisters">${story.sisters.map(sister => `<article class="v-sister" data-sister="${escape(sister.id)}">${imageMarkup(sisterImage(sister), sister.name, "", true)}<div><h2>${escape(sister.name)}</h2><p>「${escape(sister.greeting)}」</p><small>${escape(sister.description)}</small></div></article>`).join("")}</div>
        <div class="v-prose"><p>${escape(end.paragraphs[1])}</p><p>${escape(end.paragraphs[2])}</p></div>
        <article class="v-read-card"><p class="v-kicker">物語は、ここから</p><h2>三人の旅のはじまりを。</h2><p>ここで出会った三姉妹の、本当の物語へ。</p>${primary ? `<a data-primary-read class="v-primary" href="${escape(primary.url)}" target="_blank" rel="noopener noreferrer">プロローグを読む <span aria-hidden="true">↗</span></a><small>${escape(primary.platform)} · 別のタブで開きます</small>` : `<a class="v-primary" href="./index.html#read">作品を読む入口へ</a>`}</article>
        <details class="v-journal"><summary>旅のしおり <span>あなたが残した、5つの足跡</span></summary><ol>${end.journal.map(row => `<li><strong>${escape(row.title)}</strong><span>${escape(row.memory)}</span></li>`).join("")}</ol></details>
        <div class="v-ending-links"><a class="v-secondary" href="./index.html">世界図書館を歩く <span aria-hidden="true">→</span></a><a class="v-text-button" href="./index.html#read">ほかの読書サイトを見る</a><a class="v-text-button" href="./index.html#characters-spotlight">三姉妹をもっと知る</a><button type="button" class="v-text-button" data-action="back">最後の選択を選び直す</button><button type="button" class="v-text-button" data-action="reset">もう一度、扉を開く</button></div>
        <p class="v-note">この体験は本編の要約や分岐ではなく、世界観をもとにした仮の一幕です。世界図書館には、本編序盤のあらすじ・設定が含まれます。</p>
      </div>
    </section>`;
  }
  function attachImageFallbacks() {
    app.querySelectorAll("img").forEach(img => img.addEventListener("error", () => {
      if (img.dataset.fallbackStage === "placeholder") return;
      img.removeAttribute("srcset");
      if (!img.dataset.fallbackStage && img.dataset.original && !img.src.endsWith(img.dataset.original.slice(1))) {
        img.dataset.fallbackStage = "original";
        img.src = img.dataset.original;
      } else {
        img.dataset.fallbackStage = "placeholder";
        img.src = "./assets/illustrations/placeholder-missing.svg";
      }
    }));
  }
  function render(focus = true) {
    app.innerHTML = state.screen === "intro" ? intro() : state.screen === "ending" ? ending() : sceneView();
    attachImageFallbacks();
    status.textContent = state.screen === "intro" ? "リユニエへの扉" : state.screen === "ending" ? "5つの選択が終わりました。三姉妹との出会い。" : `第${state.index + 1}の選択、${story.scenes[state.index].title}。${state.phase === "consequence" ? "選択の結果" : "行動を選んでください"}。`;
    if (focus) {
      const target = app.querySelector(".v-consequence h2") || app.querySelector(".v-title");
      target?.focus({ preventScroll: true });
      const content = app.querySelector(".v-content");
      const targetRect = target?.getBoundingClientRect();
      const contentRect = content?.getBoundingClientRect();
      // Keep the landscape above the text rather than replaying it on every step.
      // Scroll only if the new reading surface or its focused heading is out of view.
      if (contentRect && (contentRect.top < 12 || (targetRect && targetRect.bottom > window.innerHeight - 32))) {
        const top = state.screen === "intro" ? Math.max(0, app.getBoundingClientRect().top + window.scrollY - 16) : Math.max(0, contentRect.top + window.scrollY - 16);
        window.scrollTo({ top, behavior: "auto" });
      }
    }
    savedMessage();
  }
  function restoreModalBackground() {
    modalBackground.forEach(item => { item.element.inert = item.inert; });
    modalBackground = [];
    resetBackdrop.hidden = true;
    document.body.classList.remove("v-modal-open");
    resetDialog.removeAttribute("aria-modal");
    resetDialog.removeAttribute("data-fallback-modal");
    fallbackModal = false;
  }
  function showReset(trigger) {
    resetTrigger = trigger;
    resetDialog.setAttribute("aria-modal", "true");
    document.body.classList.add("v-modal-open");
    if (typeof resetDialog.showModal === "function") {
      resetDialog.showModal();
    } else {
      fallbackModal = true;
      resetDialog.dataset.fallbackModal = "true";
      resetBackdrop.hidden = false;
      modalBackground = Array.from(document.querySelectorAll("body > header, body > main, body > footer, body > .v-skip-link")).map(element => ({ element, inert: element.inert }));
      modalBackground.forEach(item => { item.element.inert = true; });
      resetDialog.setAttribute("open", "");
    }
    resetDialog.querySelector("[autofocus]")?.focus();
  }
  function closeReset() {
    if (typeof resetDialog.close === "function" && !fallbackModal) resetDialog.close();
    else resetDialog.removeAttribute("open");
    restoreModalBackground();
    if (resetTrigger?.isConnected) resetTrigger.focus({ preventScroll: true });
  }
  app.addEventListener("click", event => {
    const target = event.target.closest("[data-action], [data-choice]");
    if (!target || !app.contains(target)) return;
    if (target.hasAttribute("data-choice")) state = story.choose(state, target.dataset.choice);
    else if (target.dataset.action === "reset") { showReset(target); return; }
    else if (target.dataset.action === "resume") { state = pending || story.initialState(); pending = null; }
    else if (target.dataset.action === "start") state = story.advance(story.initialState());
    else if (target.dataset.action === "next") state = story.advance(state);
    else if (target.dataset.action === "back") state = story.back(state);
    else return;
    persist(); render();
  });
  resetDialog.addEventListener("click", event => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "cancel-reset") closeReset();
    if (action === "confirm-reset") {
      closeReset(); pending = null; state = story.advance(story.initialState()); persist(); render();
    }
  });
  resetDialog.addEventListener("cancel", event => { event.preventDefault(); closeReset(); });
  resetDialog.addEventListener("close", restoreModalBackground);
  document.addEventListener("keydown", event => {
    if (!resetDialog.hasAttribute("open")) return;
    if (event.key === "Escape" && fallbackModal) { event.preventDefault(); closeReset(); return; }
    if (event.key !== "Tab") return;
    const controls = Array.from(resetDialog.querySelectorAll("button:not([disabled]), a[href], [tabindex='0']"));
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && (document.activeElement === first || !resetDialog.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !resetDialog.contains(document.activeElement))) { event.preventDefault(); first?.focus(); }
  });
  document.addEventListener("focusin", event => {
    if (fallbackModal && !resetDialog.contains(event.target)) resetDialog.querySelector("[autofocus]")?.focus();
  });
  render(false);
})();
