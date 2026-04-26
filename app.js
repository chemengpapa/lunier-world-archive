const state={category:"all",query:"",mode:"reader",gallery:"all"};const modeMaxSpoiler={reader:1,part1:3,author:4};const categoryLabels={all:"すべて",character:"人物",spirit:"精霊",luminia:"ルミナ",district:"地区",city:"都市",term:"用語"};const grid=document.querySelector("#cardsGrid"),galleryGrid=document.querySelector("#galleryGrid"),emptyState=document.querySelector("#emptyState"),searchInput=document.querySelector("#searchInput"),dialog=document.querySelector("#detailDialog"),dialogContent=document.querySelector("#dialogContent"),closeDialog=document.querySelector("#closeDialog"),themeToggle=document.querySelector("#themeToggle");function normalizeText(e){return String(e||"").toLowerCase()}function itemMatches(e){const t=modeMaxSpoiler[state.mode]??1;if((e.spoilerLevel??0)>t)return!1;if(!(state.category==="all"||e.category===state.category))return!1;const a=normalizeText(state.query).trim();if(!a)return!0;const r=[e.name,e.subtitle,e.summary,e.detail,e.badge,...e.tags||[],...Object.values(e.fields||{})].join(" ");return normalizeText(r).includes(a)}function renderCards(){const e=archiveItems.filter(itemMatches);grid.innerHTML=e.map(renderCard).join(""),emptyState.hidden=e.length!==0,grid.querySelectorAll("[data-id]").forEach(e=>{e.addEventListener("click",()=>openArchiveDialog(e.dataset.id))})}function renderCard(e){const t=(e.tags||[]).slice(0,5).map(e=>`<span class="tag">${escapeHtml(e)}</span>`).join("");return`<article class="card ${escapeHtml(e.category)}" data-id="${escapeHtml(e.id)}"><div class="card-top"><span class="badge">${escapeHtml(e.badge||categoryLabels[e.category]||e.category)}</span><span class="tag">SLv.${e.spoilerLevel??0}</span></div><h3>${escapeHtml(e.name)}</h3><p><strong>${escapeHtml(e.subtitle||"")}</strong></p><p>${escapeHtml(e.summary||"")}</p><div class="tags">${t}</div></article>`}function openArchiveDialog(e){const t=archiveItems.find(t=>t.id===e);if(!t)return;const a=(t.tags||[]).map(e=>`<span class="tag">${escapeHtml(e)}</span>`).join(""),r=Object.entries(t.fields||{}).map(([e,t])=>`<dt>${escapeHtml(e)}</dt><dd>${escapeHtml(t)}</dd>`).join("");dialogContent.innerHTML=`<div class="dialog-inner"><p class="section-kicker">${escapeHtml(t.badge||categoryLabels[t.category]||t.category)}</p><h2>${escapeHtml(t.name)}</h2><p><strong>${escapeHtml(t.subtitle||"")}</strong></p><div class="dialog-meta">${a}<span class="tag">Spoiler Level ${t.spoilerLevel??0}</span></div><p>${escapeHtml(t.detail||t.summary||"")}</p><dl class="detail-list">${r}</dl></div>`,dialog.showModal()}function galleryMatches(e){if(state.gallery==="all")return!0;const t=e.tags||[];return t.includes(state.gallery)||normalizeText(e.character).includes(normalizeText(state.gallery))}function renderGallery(){const e=illustrations.filter(galleryMatches);galleryGrid.innerHTML=e.map(e=>`<article class="gallery-card" data-illustration-id="${escapeHtml(e.id)}"><img src="${escapeHtml(e.src)}" alt="${escapeHtml(e.title)}" loading="lazy" onerror="this.src='./assets/illustrations/placeholder-missing.svg'" /><div class="gallery-text"><span class="badge">${escapeHtml(e.character||"Illustration")}</span><h3>${escapeHtml(e.title)}</h3><p>${escapeHtml(e.usage||"")}</p></div></article>`).join(""),galleryGrid.querySelectorAll("[data-illustration-id]").forEach(e=>{e.addEventListener("click",()=>openIllustrationDialog(e.dataset.illustrationId))})}function openIllustrationDialog(e){const t=illustrations.find(t=>t.id===e);if(!t)return;const a=(t.tags||[]).map(e=>`<span class="tag">${escapeHtml(e)}</span>`).join("");dialogContent.innerHTML=`<div class="dialog-inner"><img class="dialog-image" src="${escapeHtml(t.src)}" alt="${escapeHtml(t.title)}" onerror="this.src='./assets/illustrations/placeholder-missing.svg'" /><p class="section-kicker">Illustration</p><h2>${escapeHtml(t.title)}</h2><p><strong>${escapeHtml(t.character||"")}</strong></p><div class="dialog-meta">${a}</div><p>${escapeHtml(t.description||"")}</p><dl class="detail-list"><dt>用途</dt><dd>${escapeHtml(t.usage||"")}</dd><dt>画像パス</dt><dd>${escapeHtml(t.src||"")}</dd></dl></div>`,dialog.showModal()}function escapeHtml(e){return String(e??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;")}document.querySelectorAll(".tab").forEach(e=>{e.addEventListener("click",()=>{document.querySelectorAll(".tab").forEach(e=>e.classList.remove("active")),e.classList.add("active"),state.category=e.dataset.category,renderCards()})});document.querySelectorAll(".mode-btn").forEach(e=>{e.addEventListener("click",()=>{document.querySelectorAll(".mode-btn").forEach(e=>e.classList.remove("active")),e.classList.add("active"),state.mode=e.dataset.mode,renderCards()})});document.querySelectorAll(".gallery-tab").forEach(e=>{e.addEventListener("click",()=>{document.querySelectorAll(".gallery-tab").forEach(e=>e.classList.remove("active")),e.classList.add("active"),state.gallery=e.dataset.gallery,renderGallery()})});document.querySelectorAll("[data-map-filter]").forEach(e=>{e.addEventListener("click",()=>{state.query=e.dataset.mapFilter,searchInput.value=state.query,state.category="all",document.querySelectorAll(".tab").forEach(e=>e.classList.remove("active")),document.querySelector('.tab[data-category="all"]').classList.add("active"),renderCards(),document.querySelector("#archive").scrollIntoView({behavior:"smooth",block:"start"})})});searchInput.addEventListener("input",e=>{state.query=e.target.value,renderCards()}),closeDialog.addEventListener("click",()=>dialog.close()),dialog.addEventListener("click",e=>{const t=dialog.getBoundingClientRect(),a=e.clientX<t.left||e.clientX>t.right||e.clientY<t.top||e.clientY>t.bottom;a&&dialog.close()}),themeToggle.addEventListener("click",()=>{document.body.classList.toggle("light");const e=document.body.classList.contains("light");themeToggle.textContent=e?"☀":"☾",localStorage.setItem("lunier-theme",e?"light":"dark")}),localStorage.getItem("lunier-theme")==="light"&&(document.body.classList.add("light"),themeToggle.textContent="☀");const observer=new IntersectionObserver(e=>{e.forEach(e=>{e.isIntersecting&&e.target.classList.add("is-visible")})},{threshold:.12});document.querySelectorAll(".reveal").forEach(e=>observer.observe(e)),renderCards(),renderGallery();


/* rev3 District Explorer */
state.district="ruzea";
const districtButtons=document.querySelector("#districtButtons"),districtStage=document.querySelector("#districtStage"),districtMap=document.querySelector("#districtMap"),districtSubtitle=document.querySelector("#districtSubtitle"),districtName=document.querySelector("#districtName"),districtCopy=document.querySelector("#districtCopy"),districtDescription=document.querySelector("#districtDescription"),districtSister=document.querySelector("#districtSister"),districtLuminia=document.querySelector("#districtLuminia"),districtSpirit=document.querySelector("#districtSpirit"),districtKeywords=document.querySelector("#districtKeywords"),filterDistrictBtn=document.querySelector("#filterDistrictBtn");
function applyArchiveSearch(q){state.query=q;searchInput.value=q;state.category="all";document.querySelectorAll(".tab").forEach(e=>e.classList.remove("active"));document.querySelector('.tab[data-category="all"]').classList.add("active");renderCards();document.querySelector("#archive").scrollIntoView({behavior:"smooth",block:"start"});}
function renderDistrictButtons(){districtButtons.innerHTML=districts.map(d=>`<button class="district-btn ${d.id===state.district?"active":""}" data-district="${escapeHtml(d.id)}">${escapeHtml(d.name)}</button>`).join("");districtButtons.querySelectorAll("[data-district]").forEach(btn=>btn.addEventListener("click",()=>{state.district=btn.dataset.district;renderDistrictExplorer();}));}
function renderDistrictExplorer(){const d=districts.find(x=>x.id===state.district)||districts[0];if(!d)return;renderDistrictButtons();districtStage.classList.remove("tone-life","tone-logic","tone-meaning");districtStage.classList.add(`tone-${d.tone}`);districtSubtitle.textContent=d.subtitle;districtName.textContent=d.name;districtCopy.textContent=d.copy;districtDescription.textContent=d.description;districtSister.textContent=d.sister;districtLuminia.textContent=d.luminia;districtSpirit.textContent=d.greatSpirit;districtKeywords.innerHTML=d.keywords.map(k=>`<span class="tag">${escapeHtml(k)}</span>`).join("");districtMap.innerHTML=d.cities.map(c=>`<button class="city-node" style="left:${c.x}%;top:${c.y}%;" data-city-id="${escapeHtml(c.id)}" data-city-name="${escapeHtml(c.name)}"><strong>${escapeHtml(c.name)}</strong><small>${escapeHtml(c.summary)}</small></button>`).join("");districtMap.querySelectorAll("[data-city-id]").forEach(n=>n.addEventListener("click",()=>{const item=archiveItems.find(i=>i.id===n.dataset.cityId);if(item){openArchiveDialog(item.id)}else{applyArchiveSearch(n.dataset.cityName)}}));}
filterDistrictBtn.addEventListener("click",()=>{const d=districts.find(x=>x.id===state.district)||districts[0];applyArchiveSearch(d.name.replace("地区",""));});
renderDistrictExplorer();

/* rev4 City Hotspot Explorer */
state.district="ruzea";state.selectedCityId=null;
const rev4DistrictVisual=document.querySelector("#districtVisual"),rev4CityFocusName=document.querySelector("#cityFocusName"),rev4CityFocusSummary=document.querySelector("#cityFocusSummary"),rev4CityFocusRelated=document.querySelector("#cityFocusRelated"),rev4OpenCityCardBtn=document.querySelector("#openCityCardBtn"),rev4SearchCityRelatedBtn=document.querySelector("#searchCityRelatedBtn");
function rev4GetCurrentDistrict(){return districts.find(d=>d.id===state.district)||districts[0]}
function rev4GetCurrentCity(){const d=rev4GetCurrentDistrict();if(!state.selectedCityId){state.selectedCityId=d?.cities?.[0]?.id||null}return d?.cities?.find(c=>c.id===state.selectedCityId)||d?.cities?.[0]||null}
function rev4RenderCityFocus(){const c=rev4GetCurrentCity();if(!c||!rev4CityFocusName)return;rev4CityFocusName.textContent=c.name;rev4CityFocusSummary.textContent=c.summary;const item=archiveItems.find(i=>i.id===c.id);const related=[...(c.related||[])];if(item){(item.tags||[]).slice(0,4).forEach(t=>{if(!related.includes(t))related.push(t)})}rev4CityFocusRelated.innerHTML=related.slice(0,8).map(t=>`<span class="tag">${escapeHtml(t)}</span>`).join("");}
function rev4ApplyArchiveSearch(q){state.query=q;searchInput.value=q;state.category="all";document.querySelectorAll(".tab").forEach(e=>e.classList.remove("active"));document.querySelector('.tab[data-category="all"]').classList.add("active");renderCards();document.querySelector("#archive").scrollIntoView({behavior:"smooth",block:"start"});}
function rev4RenderDistrictButtons(){districtButtons.innerHTML=districts.map(d=>`<button class="district-btn ${d.id===state.district?"active":""}" data-district="${escapeHtml(d.id)}">${escapeHtml(d.name)}</button>`).join("");districtButtons.querySelectorAll("[data-district]").forEach(btn=>btn.addEventListener("click",()=>{state.district=btn.dataset.district;const d=rev4GetCurrentDistrict();state.selectedCityId=d?.cities?.[0]?.id||null;rev4RenderDistrictExplorer();}));}
function rev4RenderDistrictExplorer(){const d=rev4GetCurrentDistrict();if(!d)return;if(!state.selectedCityId||!d.cities.some(c=>c.id===state.selectedCityId)){state.selectedCityId=d.cities[0]?.id||null}rev4RenderDistrictButtons();districtStage.classList.remove("tone-life","tone-logic","tone-meaning");districtStage.classList.add(`tone-${d.tone}`);if(d.image&&rev4DistrictVisual){rev4DistrictVisual.classList.add("has-image");rev4DistrictVisual.style.setProperty("--district-image",`url("${d.image}")`)}districtSubtitle.textContent=d.subtitle;districtName.textContent=d.name;districtCopy.textContent=d.copy;districtDescription.textContent=d.description;districtSister.textContent=d.sister;districtLuminia.textContent=d.luminia;districtSpirit.textContent=d.greatSpirit;districtKeywords.innerHTML=d.keywords.map(k=>`<span class="tag">${escapeHtml(k)}</span>`).join("");districtMap.innerHTML=d.cities.map(c=>`<button class="city-node ${c.id===state.selectedCityId?"active":""}" style="left:${c.x}%;top:${c.y}%;" data-city-id="${escapeHtml(c.id)}" data-city-name="${escapeHtml(c.name)}"><strong>${escapeHtml(c.name)}</strong><small>${escapeHtml(c.summary)}</small></button>`).join("");districtMap.querySelectorAll("[data-city-id]").forEach(n=>{n.addEventListener("mouseenter",()=>{state.selectedCityId=n.dataset.cityId;rev4RenderCityFocus();districtMap.querySelectorAll(".city-node").forEach(x=>x.classList.toggle("active",x.dataset.cityId===state.selectedCityId));});n.addEventListener("click",()=>{state.selectedCityId=n.dataset.cityId;rev4RenderCityFocus();districtMap.querySelectorAll(".city-node").forEach(x=>x.classList.toggle("active",x.dataset.cityId===state.selectedCityId));const item=archiveItems.find(i=>i.id===state.selectedCityId);if(item){openArchiveDialog(item.id)}else{rev4ApplyArchiveSearch(n.dataset.cityName)}})});rev4RenderCityFocus();}
rev4OpenCityCardBtn?.addEventListener("click",()=>{const c=rev4GetCurrentCity();if(!c)return;const item=archiveItems.find(i=>i.id===c.id);if(item){openArchiveDialog(item.id)}});
rev4SearchCityRelatedBtn?.addEventListener("click",()=>{const c=rev4GetCurrentCity();if(!c)return;const item=archiveItems.find(i=>i.id===c.id);rev4ApplyArchiveSearch(item?.name||c.name);});
rev4RenderDistrictExplorer();

/* rev5.1 Special Page Renderer */
function renderSpecialPageConfig() {
  if (typeof siteConfig === "undefined") return;

  const siteTitle = document.querySelector("#siteTitle");
  const siteTagline = document.querySelector("#siteTagline");
  const mainVisual = document.querySelector("#mainVisual");
  const storySynopsis = document.querySelector("#storySynopsis");
  const themeChips = document.querySelector("#themeChips");
  const readLinksGrid = document.querySelector("#readLinksGrid");
  const characterSpotlight = document.querySelector("#characterSpotlight");
  const authorName = document.querySelector("#authorName");
  const authorBio = document.querySelector("#authorBio");
  const authorLinks = document.querySelector("#authorLinks");

  if (siteTitle && siteConfig.title) {
    siteTitle.innerHTML = `${escapeHtml(siteConfig.title)}<br><span>World Archive rev5</span>`;
  }

  if (siteTagline) {
    siteTagline.textContent = siteConfig.tagline || "";
  }

  if (mainVisual && siteConfig.mainVisual) {
    mainVisual.src = siteConfig.mainVisual;
  }

  if (storySynopsis) {
    storySynopsis.textContent = siteConfig.synopsis || "";
  }

  if (themeChips) {
    themeChips.innerHTML = (siteConfig.themes || [])
      .map(theme => `<span class="theme-chip">${escapeHtml(theme)}</span>`)
      .join("");
  }

  if (readLinksGrid) {
    readLinksGrid.innerHTML = (siteConfig.readLinks || [])
      .map(link => {
        const hasUrl = link.url && link.url.trim() !== "";
        return `
          <article class="read-link-card">
            <span class="link-status">${hasUrl ? "URL設定済み" : "URL未設定"}</span>
            <h3>${escapeHtml(link.label)}</h3>
            <p><strong>${escapeHtml(link.role)}</strong></p>
            <p>${escapeHtml(link.description)}</p>
            ${
              hasUrl
                ? `<a class="enabled" href="${escapeHtml(link.url)}" target="_blank" rel="noopener">開く</a>`
                : `<span class="fake-link">準備中</span>`
            }
          </article>
        `;
      })
      .join("");
  }

  if (characterSpotlight) {
    const sisters = ["axion", "ordina", "logos"]
      .map(id => archiveItems.find(item => item.id === id))
      .filter(Boolean);

    characterSpotlight.innerHTML = sisters
      .map(item => `
        <article class="character-spotlight-card" data-character-id="${escapeHtml(item.id)}">
          <div class="symbol">${escapeHtml(item.name.slice(0, 1))}</div>
          <h3>${escapeHtml(item.name)}</h3>
          <p><strong>${escapeHtml(item.subtitle)}</strong></p>
          <p>${escapeHtml(item.summary)}</p>
        </article>
      `)
      .join("");

    characterSpotlight.querySelectorAll("[data-character-id]").forEach(card => {
      card.addEventListener("click", () => {
        openArchiveDialog(card.dataset.characterId);
      });
    });
  }

  if (authorName) {
    authorName.textContent = siteConfig.author?.name || "ケミパパ";
  }

  if (authorBio) {
    authorBio.textContent = siteConfig.author?.bio || "";
  }

  if (authorLinks) {
    authorLinks.innerHTML = (siteConfig.author?.links || [])
      .map(link => {
        const hasUrl = link.url && link.url.trim() !== "";
        return hasUrl
          ? `<a class="enabled" href="${escapeHtml(link.url)}" target="_blank" rel="noopener">${escapeHtml(link.label)}</a>`
          : `<span class="fake-link">${escapeHtml(link.label)}：準備中</span>`;
      })
      .join("");
  }
}

renderSpecialPageConfig();

/* rev5.1 Reader Navigation Enhancer
   既存構成を壊さず、公開前の導線案内だけを追加する追記コード
*/
(function enhanceReaderNavigation() {
  if (typeof siteConfig === "undefined") return;
  if (document.querySelector("#readerGuideSection")) return;

  function safeText(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function getPrimaryRead() {
    if (siteConfig.primaryRead && siteConfig.primaryRead.url) {
      return siteConfig.primaryRead;
    }

    const links = siteConfig.readLinks || [];

    const preferred =
      links.find(link => link.label && link.label.includes("小説家になろう") && link.url) ||
      links.find(link => link.label && link.label.includes("カクヨム") && link.url) ||
      links.find(link => link.label && link.label.includes("note") && link.url) ||
      links.find(link => link.url);

    if (!preferred) {
      return {
        label: "本編を読む",
        platform: "準備中",
        url: "",
        description: "本編リンクを設定すると、ここから読みに行けるようになります。"
      };
    }

    return {
      label: "まずは本編を読む",
      platform: preferred.label || "本編",
      url: preferred.url,
      description: preferred.role || preferred.description || "初めて読む方はこちらからどうぞ。"
    };
  }

  const primaryRead = getPrimaryRead();

  function makeReadButton(className = "reader-guide-button") {
    if (!primaryRead.url) {
      return `<span class="${className} disabled">本編リンク準備中</span>`;
    }

    return `
      <a class="${className}" href="${safeText(primaryRead.url)}" target="_blank" rel="noopener">
        ${safeText(primaryRead.label || "本編を読む")}
      </a>
    `;
  }

  /* 1. トップ下：初めての方へ */
  const main = document.querySelector("main");

  if (main) {
    const guide = document.createElement("section");
    guide.id = "readerGuideSection";
    guide.className = "reader-guide-section reveal is-visible";
    guide.innerHTML = `
      <div class="reader-guide-heading">
        <p class="section-kicker">ENTRANCE GUIDE</p>
        <h2>初めての方へ</h2>
        <p>
          このページは、長編ファンタジー『三姉妹とリユニエの星環』の世界観・キャラクター・地区・精霊をまとめたβ版ワールドアーカイブです。
          本編を読む前の入口としても、読んだ後に世界を歩き直す場所としても使えます。
        </p>
      </div>

      <div class="reader-route-grid">
        <a class="reader-route-card" href="#story">
          <span>01</span>
          <strong>あらすじ</strong>
          <small>まず物語の入口を知る</small>
        </a>
        <a class="reader-route-card" href="#characters">
          <span>02</span>
          <strong>三姉妹</strong>
          <small>主人公たちを知る</small>
        </a>
        <a class="reader-route-card" href="#districts">
          <span>03</span>
          <strong>世界地図</strong>
          <small>リユニエの街を歩く</small>
        </a>
        <a class="reader-route-card accent" href="#read">
          <span>04</span>
          <strong>本編へ</strong>
          <small>${safeText(primaryRead.platform || "本編リンク")}</small>
        </a>
      </div>

      <div class="reader-guide-footer">
        <p>おすすめ順：あらすじ → 三姉妹 → 世界地図 → プロローグ</p>
        ${makeReadButton()}
      </div>
    `;

    main.insertBefore(guide, main.firstElementChild);
  }

  /* 2. あらすじ下：プロローグ誘導 */
  const storySynopsis = document.querySelector("#storySynopsis");

  if (storySynopsis && !document.querySelector("#storyCtaBox")) {
    const storyCta = document.createElement("div");
    storyCta.id = "storyCtaBox";
    storyCta.className = "story-cta-box";
    storyCta.innerHTML = `
      <div>
        <strong>あらすじを読んで気になった方へ</strong>
        <p>まずはプロローグから、三姉妹が裏切り者にされる夜を追ってみてください。</p>
      </div>
      ${makeReadButton("reader-guide-button compact")}
    `;

    storySynopsis.insertAdjacentElement("afterend", storyCta);
  }

  /* 3. READセクション上：どれを押せばいいか案内 */
  const readLinksGrid = document.querySelector("#readLinksGrid");

  if (readLinksGrid && !document.querySelector("#readRecommendationBox")) {
    const readGuide = document.createElement("div");
    readGuide.id = "readRecommendationBox";
    readGuide.className = "read-recommendation-box";
    readGuide.innerHTML = `
      <div>
        <p class="section-kicker">READ GUIDE</p>
        <h3>初めて読む方におすすめ</h3>
        <p>
          小説本文をじっくり読むなら「小説家になろう」または「カクヨム」、
          制作記録や世界観記事も追いたい方は「note」がおすすめです。
        </p>
      </div>
      <div class="read-recommendation-action">
        <span>${safeText(primaryRead.platform || "本編リンク")}</span>
        ${makeReadButton("reader-guide-button compact")}
      </div>
    `;

    readLinksGrid.insertAdjacentElement("beforebegin", readGuide);
  }

  /* 4. Archiveセクション上：読了済みの方へ */
  const archive = document.querySelector("#archive");

  if (archive && !document.querySelector("#archiveReturnGuide")) {
    const archiveGuide = document.createElement("div");
    archiveGuide.id = "archiveReturnGuide";
    archiveGuide.className = "archive-return-guide";
    archiveGuide.innerHTML = `
      <p class="section-kicker">FOR READERS</p>
      <h3>第一部を読了した方へ</h3>
      <p>
        九賢者・十二精霊・三地区・星環写本抜粋を通して、リユニエ世界をもう一度歩き直せます。
        初見の方はネタバレが気になる場合、まずは読者モードのままご覧ください。
      </p>
    `;

    archive.insertAdjacentElement("afterbegin", archiveGuide);
  }

  /* 5. Worldセクション上：地図の見方 */
  const districts = document.querySelector("#districts");

  if (districts && !document.querySelector("#worldGuideBox")) {
    const worldGuide = document.createElement("div");
    worldGuide.id = "worldGuideBox";
    worldGuide.className = "world-guide-box";
    worldGuide.innerHTML = `
      <p>
        まずは三地区を選ぶと、それぞれの都市と関係する三姉妹・精霊が見えてきます。
        都市ノードを押すと、関連するカードへ移動できます。
      </p>
    `;

    const heading = districts.querySelector(".section-heading");
    if (heading) {
      heading.insertAdjacentElement("afterend", worldGuide);
    } else {
      districts.insertAdjacentElement("afterbegin", worldGuide);
    }
  }

  /* 6. Galleryセクション上：見る順番の案内 */
  const gallery = document.querySelector("#gallery");

  if (gallery && !document.querySelector("#galleryGuideBox")) {
    const galleryGuide = document.createElement("div");
    galleryGuide.id = "galleryGuideBox";
    galleryGuide.className = "gallery-guide-box";
    galleryGuide.innerHTML = `
      <p class="section-kicker">VISUAL GUIDE</p>
      <h3>まず見るビジュアル</h3>
      <p>
        初めての方は、三姉妹 → アクシオン → オルディナ → ロゴス → 三地区の順に見ると、
        作品世界の中心がつかみやすくなります。
      </p>
    `;

    const heading = gallery.querySelector(".section-heading");
    if (heading) {
      heading.insertAdjacentElement("afterend", galleryGuide);
    } else {
      gallery.insertAdjacentElement("afterbegin", galleryGuide);
    }
  }
})();

/* rev5.1.1 Guide Anchor Fix
   「三姉妹」導線のスクロール先を確実にする追加パッチ
*/
(function fixCharacterGuideAnchor() {
  const guideCharacterLink = document.querySelector('#readerGuideSection a[href="#characters"]');
  const characterSpotlight = document.querySelector("#characterSpotlight");

  if (!guideCharacterLink || !characterSpotlight) return;

  const characterSection = characterSpotlight.closest("section") || characterSpotlight.parentElement;

  if (!characterSection) return;

  if (!characterSection.id) {
    characterSection.id = "characters";
  }

  guideCharacterLink.setAttribute("href", `#${characterSection.id}`);
})();