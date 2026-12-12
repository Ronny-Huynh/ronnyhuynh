(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  // ?motion=full (set by a tiny script in <head>) forces the full show even when the OS asks for reduced motion
  const forced = root.hasAttribute("data-force-motion");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches && !forced;
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);
  const full = hasGSAP && !reduce; // full: smooth scroll, pins, parallax, scroll motion blur. Reduced: only in-place fades and number animations.
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BLUR = (n) => `blur(${n}px)`;
  const EASE = "expo.out";
  let lenis = null;

  /* ---------- Data ---------- */
  const CAT = { sports: "Sports", party: "Party and Workshop", mv: "MV", cinematic: "Cinematic" };
  // n = file number in /reels (video + poster)
  const WORKS = [
    { n: "01", id: "1QIUzcJqky5xov6JJPRZ9KuD46j2XCfw6", title: "YourFit × Wolf Active", cat: "sports" },
    { n: "08", id: "1VWofHY1k7OFFfyca9jTJoCUb5rpj5Vn0", title: "Workout — YourFit", cat: "sports" },
    { n: "09", id: "17-GNj1LYG0VxTU1hEVDqRwjydnY6rda4", title: "Thermal 01", cat: "sports" },
    { n: "10", id: "1z5-pNkqQwEKLBaW-qQX_Uaf4YXGlaRwY", title: "Thermal 02", cat: "sports" },
    { n: "06", id: "1qUvGUbh6vN-RFLaVAjlpEcFx3AkQxk3e", title: "Saigon Night", cat: "party" },
    { n: "11", id: "1KBaranibWuVBrva4R3HWPTSp_irJ1M1b", title: "Sài Gòn", cat: "party" },
    { n: "04", id: "10qqGK90yB4EHQr71U0hc2jYxbnZ1wntA", title: "BFS Party", cat: "party" },
    { n: "05", id: "1dpZRwgJRubIET1Nd_rIsbCGj6jXEIKVK", title: "BFOA", cat: "party" },
    { n: "13", id: "1T-jKDA_OzN6tbHMLWm7W23NBaSJ1wuGF", title: "Cykas", cat: "party" },
    { n: "14", id: "1BCglWv004-5ApdSUpYvg-gkeGPDSDZkQ", title: "Cykas 2", cat: "party" },
    { n: "02", id: "1nQrvIZQef6KYPFJSR9dkumpleHCmjZ8d", title: "HOT HIT by NP", cat: "mv" },
    { n: "12", id: "yt-QpJhSL59zwk", title: "TA BU LOVE — NP", cat: "mv" },
    { n: "07", id: "10y_5VdUlCl2BslgAT6-pWxEPoAKecOWW", title: "Anh Quân", cat: "cinematic" },
  ];
  const FIRST = 6;

  /* ---------- Small helpers ---------- */
  // Count a number up to its target (data-count / data-prefix / data-suffix)
  function countUp(el, { d = 2.4, delay = 0 } = {}) {
    const end = +el.dataset.count, pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    const o = { v: 0 };
    gsap.to(o, { v: end, duration: d, delay, ease: "power3.out", onUpdate: () => { el.textContent = pre + Math.round(o.v) + suf; } });
  }
  // Count a zero-padded index (01, 02 ...) up from 00
  function countIndex(el, to, { d = 1.1, delay = 0 } = {}) {
    const o = { v: 0 };
    gsap.to(o, { v: to, duration: d, delay, ease: "power2.out", onUpdate: () => { el.textContent = String(Math.round(o.v)).padStart(2, "0"); } });
  }

  /* ---------- Work grid ---------- */
  const grid = $("#grid");
  const moreBtn = $("#more");
  let filter = "all";
  let expanded = false;

  grid.innerHTML = WORKS.map((w, i) => `
    <li class="card" data-cat="${w.cat}" data-extra="${i >= FIRST}">
      <button class="card-btn" type="button" data-video="${w.id}" data-title="${esc(w.title)}" data-cursor="view" aria-label="Xem video ${esc(w.title)}">
        <span class="card-media">
          <img src="reels/${w.n}.jpg" alt="" loading="lazy" decoding="async" width="720" height="405">
          <span class="card-num" data-n="${i + 1}">${String(i + 1).padStart(2, "0")}</span>
        </span>
        <span class="card-meta"><span class="card-title">${esc(w.title)}</span><span class="card-tag">${CAT[w.cat]}</span></span>
      </button>
    </li>`).join("");
  const cards = $$(".card", grid);

  // Cards develop like a photo: frame opens, image settles from a zoom, number counts up, motion blur fades out.
  // Reduced motion: a plain fade and the number count only.
  function revealCards(els) {
    if (!hasGSAP || !els.length) return;
    const media = els.map((c) => $(".card-media", c));
    const imgs = els.map((c) => $("img", c));
    gsap.killTweensOf([...els, ...media, ...imgs]);
    if (reduce) {
      gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.7, stagger: 0.05, clearProps: "opacity" });
    } else {
      gsap.fromTo(els, { y: 70, opacity: 0, filter: BLUR(10) }, { y: 0, opacity: 1, filter: BLUR(0), duration: 1.2, ease: EASE, stagger: 0.09, clearProps: "filter,transform,opacity" });
      gsap.fromTo(media, { clipPath: "inset(14% 14% 14% 14% round 16px)" }, { clipPath: "inset(0% 0% 0% 0% round 16px)", duration: 1.6, ease: EASE, stagger: 0.09, clearProps: "clipPath" });
      gsap.fromTo(imgs, { scale: 1.35 }, { scale: 1, duration: 2, ease: EASE, stagger: 0.09, clearProps: "transform" });
    }
    els.forEach((c, i) => { const n = $(".card-num", c); n.textContent = "00"; countIndex(n, +n.dataset.n, { delay: 0.15 + i * 0.09 }); });
  }
  function updateGrid(animate) {
    const before = new Set(cards.filter((c) => !c.hidden));
    cards.forEach((c) => {
      const catOk = filter === "all" || c.dataset.cat === filter;
      const extraOk = filter !== "all" || expanded || c.dataset.extra === "false";
      c.hidden = !(catOk && extraOk);
    });
    moreBtn.parentElement.hidden = filter !== "all" || expanded;
    if (animate) revealCards(cards.filter((c) => !c.hidden && (filter !== "all" || !before.has(c))));
    if (hasGSAP) requestAnimationFrame(() => ScrollTrigger.refresh());
  }
  $$(".chip").forEach((chip) => chip.addEventListener("click", () => {
    filter = chip.dataset.filter;
    $$(".chip").forEach((c) => { const on = c === chip; c.classList.toggle("is-on", on); c.setAttribute("aria-pressed", String(on)); });
    updateGrid(true);
  }));
  moreBtn.addEventListener("click", () => { expanded = true; updateGrid(true); });
  updateGrid(false);

  /* ---------- Reels viewer: vertical snap feed, autoplay on the slide in view ---------- */
  const dlg = $("#reels");
  const feed = $(".reel-feed", dlg);
  const countEl = $("#reel-count");
  const hint = $("#reel-hint");
  const muteBtn = $("#reel-mute");
  const curEl = $(".cursor");
  const pad2 = (n) => String(n).padStart(2, "0");
  const fmt = (t) => `${Math.floor(t / 60)}:${pad2(Math.floor(t % 60))}`;
  let slides = [], current = 0, muted = false, seeking = false, firstHint = true, hintTimer = 0, closing = false, lastFocus = null, built = false;

  function buildFeed() {
    if (built) return;
    built = true;
    feed.innerHTML = WORKS.map((w, i) => `
      <article class="slide" data-i="${i}" aria-label="${esc(w.title)}">
        <div class="slide-bg" style="background-image:url(reels/${w.n}.jpg)"></div>
        <video class="slide-video" playsinline loop preload="none" poster="reels/${w.n}.jpg" data-src="reels/${w.n}.mp4"></video>
        <button class="slide-tap" type="button" data-cursor="view" aria-label="Phát hoặc tạm dừng ${esc(w.title)}"></button>
        <div class="slide-flash" aria-hidden="true"></div>
        <div class="slide-skip skip-l" aria-hidden="true"><span>◀◀</span><b>5 giây</b></div>
        <div class="slide-skip skip-r" aria-hidden="true"><span>▶▶</span><b>5 giây</b></div>
        <div class="slide-info"><span class="slide-tag">${CAT[w.cat]}</span><h3>${esc(w.title)}</h3></div>
        <div class="slide-bar"><span class="slide-time">0:00</span><input class="slide-seek" type="range" min="0" max="1000" value="0" aria-label="Tua video"><span class="slide-dur">0:00</span></div>
      </article>`).join("");
    slides = $$(".slide", feed);
    slides.forEach((sl) => {
      const v = $("video", sl), seek = $(".slide-seek", sl), flash = $(".slide-flash", sl);
      v.addEventListener("loadedmetadata", () => { v.classList.toggle("is-portrait", v.videoHeight > v.videoWidth); $(".slide-dur", sl).textContent = fmt(v.duration || 0); });
      // Tap = play/pause. Double-tap the left side = back 5s, the right side = forward 5s (keeps adding while you keep tapping).
      const tap = $(".slide-tap", sl);
      let lastTap = 0, lastSide = 0, lastSkip = 0, single = 0, acc = 0, accSide = 0;
      const skipBy = (dir) => {
        if (!v.duration) return;
        v.currentTime = Math.max(0, Math.min(v.duration - 0.05, v.currentTime + dir * 5));
        acc = accSide === dir && performance.now() - lastSkip < 900 ? acc + 5 : 5;
        accSide = dir; lastSkip = performance.now();
        const el = $(dir < 0 ? ".skip-l" : ".skip-r", sl);
        $("b", el).textContent = acc + " giây";
        el.getAnimations().forEach((an) => an.cancel());
        el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 700, easing: "ease-out" });
      };
      tap.addEventListener("click", (e) => {
        const now = performance.now();
        const r = tap.getBoundingClientRect();
        const isPointer = e.detail > 0 || e.clientX !== 0 || e.clientY !== 0;
        const rel = isPointer && r.width ? (e.clientX - r.left) / r.width : 0.5;
        const side = rel < 0.4 ? -1 : rel > 0.6 ? 1 : 0;
        const chained = side !== 0 && side === accSide && now - lastSkip < 600; // already skipping on same side: every extra tap skips again
        const dbl = side !== 0 && side === lastSide && now - lastTap < 300;
        lastTap = now;
        lastSide = side;
        if (side && (dbl || chained)) { clearTimeout(single); skipBy(side); return; }
        clearTimeout(single);
        single = setTimeout(() => {
          const wasPaused = v.paused;
          if (wasPaused) { const pr = v.play(); pr && pr.catch(() => {}); } else v.pause();
          flash.textContent = wasPaused ? "▶" : "❚❚";
          flash.animate([{ opacity: 1, transform: "scale(.7)" }, { opacity: 0, transform: "scale(1.25)" }], { duration: 650, easing: "ease-out" });
        }, 300);
      });
      sl._skip = skipBy;
      seek.addEventListener("pointerdown", () => { seeking = true; });
      seek.addEventListener("input", () => { if (v.duration) v.currentTime = (seek.value / 1000) * v.duration; seek.style.setProperty("--p", seek.value / 10 + "%"); $(".slide-time", sl).textContent = fmt(v.currentTime); });
    });
    addEventListener("pointerup", () => { seeking = false; });
    // load videos only near the viewport, release the ones far away
    const near = new IntersectionObserver((es) => es.forEach((e) => {
      const v = $("video", e.target);
      if (e.isIntersecting) { if (!v.getAttribute("src")) { v.src = v.dataset.src; v.preload = "auto"; } }
      else if (v.getAttribute("src")) { v.pause(); v.removeAttribute("src"); v.load(); }
    }), { root: feed, rootMargin: "100% 0px" });
    const act = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && e.intersectionRatio >= 0.6) activate(+e.target.dataset.i); }), { root: feed, threshold: [0.6] });
    slides.forEach((sl) => { near.observe(sl); act.observe(sl); });
  }
  function setMuted(m) {
    muted = m;
    $$("video", feed).forEach((v) => { v.muted = m; });
    muteBtn.setAttribute("aria-pressed", String(m));
  }
  function showHint(i) {
    clearTimeout(hintTimer);
    const last = i === WORKS.length - 1;
    hint.classList.toggle("is-last", last);
    $(".reel-hint-text", hint).textContent = last ? "Hết rồi · Xem lại từ đầu" : i === 0 || firstHint ? "Lướt lên để xem tiếp" : "Lướt tiếp";
    hint.classList.add("show");
    if (!last && !firstHint) hintTimer = setTimeout(() => hint.classList.remove("show"), 3600);
    firstHint = false;
  }
  function activate(i) {
    if (!dlg.open || !slides[i]) return;
    current = i;
    countEl.textContent = `${pad2(i + 1)} / ${WORKS.length}`;
    slides.forEach((sl, j) => { if (j !== i) $("video", sl).pause(); });
    const v = $("video", slides[i]);
    if (!v.getAttribute("src")) { v.src = v.dataset.src; v.preload = "auto"; }
    v.muted = muted;
    const p = v.play();
    if (p) p.catch(() => { setMuted(true); const q = v.play(); q && q.catch(() => { $(".reel-hint-text", hint).textContent = "Chạm vào video để phát"; hint.classList.add("show"); }); });
    showHint(i);
  }
  function goTo(i) {
    const n = Math.max(0, Math.min(WORKS.length - 1, i));
    slides[n].scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }
  function tick() {
    if (!dlg.open) return;
    const sl = slides[current];
    if (sl) {
      const v = $("video", sl), seek = $(".slide-seek", sl);
      if (v.duration && !seeking) {
        seek.value = (v.currentTime / v.duration) * 1000;
        seek.style.setProperty("--p", seek.value / 10 + "%");
        $(".slide-time", sl).textContent = fmt(v.currentTime);
      }
    }
    requestAnimationFrame(tick);
  }
  function openReels(index) {
    lastFocus = document.activeElement;
    buildFeed();
    closing = false;
    dlg.removeAttribute("data-closing");
    dlg.showModal();
    // Still inside the tap: unlock every video so later slides may play in in-app browsers.
    slides.forEach((sl) => { const v = $("video", sl); if (!v.getAttribute("src")) v.load(); });
    lenis && lenis.stop();
    suspendSound(); // the reels bring their own sound
    try { curEl.hidePopover(); curEl.showPopover(); } catch (e) { /* popover unsupported */ }
    feed.scrollTop = index * feed.clientHeight;
    firstHint = true;
    requestAnimationFrame(() => { activate(index); requestAnimationFrame(tick); });
  }
  function closeReels() {
    if (!dlg.open || closing) return;
    closing = true;
    dlg.setAttribute("data-closing", "");
    setTimeout(() => dlg.close(), reduce ? 0 : 380);
  }
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); closeReels(); });
  dlg.addEventListener("close", () => {
    closing = false;
    dlg.removeAttribute("data-closing");
    $$("video", feed).forEach((v) => v.pause());
    if (!root.classList.contains("film-pending")) lenis && lenis.start(); // during the film, film.js owns Lenis
    resumeSound();
    try { curEl.hidePopover(); curEl.showPopover(); } catch (e) { /* ignore */ }
    lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
  });
  $("#reel-close").addEventListener("click", closeReels);
  muteBtn.addEventListener("click", () => setMuted(!muted));
  $("#reel-prev").addEventListener("click", () => goTo(current - 1));
  $("#reel-next").addEventListener("click", () => goTo(current + 1));
  hint.addEventListener("click", () => goTo(current === WORKS.length - 1 ? 0 : current + 1));
  dlg.addEventListener("keydown", (e) => {
    const k = e.key;
    if (k === "ArrowDown" || k === "PageDown" || k === "j") { e.preventDefault(); goTo(current + 1); }
    else if (k === "ArrowUp" || k === "PageUp" || k === "k") { e.preventDefault(); goTo(current - 1); }
    else if (k === "ArrowLeft" && e.target.tagName !== "INPUT") { e.preventDefault(); slides[current]._skip(-1); }
    else if (k === "ArrowRight" && e.target.tagName !== "INPUT") { e.preventDefault(); slides[current]._skip(1); }
    else if (k === "m") setMuted(!muted);
    else if (k === " " && e.target.tagName !== "BUTTON" && e.target.tagName !== "INPUT") { e.preventDefault(); $(".slide-tap", slides[current]).click(); }
  });
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-video]");
    if (!t) return;
    const idx = WORKS.findIndex((w) => w.id === t.dataset.video);
    openReels(idx < 0 ? 0 : idx);
  });

  /* ---------- Sunset Orange viewfinder cursor ---------- */
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (fine) {
    const cur = $(".cursor");
    const frame = $(".cursor-frame", cur);
    const dot = $(".cursor-dot", cur);
    const tagText = $(".cursor-tag em", cur);
    root.classList.add("has-cursor");
    try { cur.showPopover(); } catch (e) { /* popover unsupported: stays an ordinary fixed layer */ }
    cur.classList.add("is-hidden");
    let tx = innerWidth / 2, ty = innerHeight / 2, rx = tx, ry = ty, tilt = 0;
    addEventListener("pointermove", (e) => {
      tx = e.clientX; ty = e.clientY;
      cur.classList.remove("is-hidden");
      dot.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    }, { passive: true });
    document.addEventListener("pointerleave", () => cur.classList.add("is-hidden"));
    document.addEventListener("pointerenter", () => cur.classList.remove("is-hidden"));
    // Shutter: pressing snaps the frame shut and fires an accent flash
    let down = false;
    document.addEventListener("pointerdown", (e) => {
      down = true;
      if (reduce || !cur.animate) return;
      const f = document.createElement("span");
      f.className = "cursor-flash";
      f.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      cur.appendChild(f);
      const a = f.animate(
        [{ opacity: 0.95, scale: "0.3" }, { opacity: 0, scale: "3" }],
        { duration: 600, easing: "cubic-bezier(.16, 1, .3, 1)" }
      );
      a.onfinish = () => f.remove();
    });
    document.addEventListener("pointerup", () => { down = false; });
    (function loop() {
      const dx = tx - rx;
      rx += dx * 0.2; ry += (ty - ry) * 0.2;
      // the frame leans into fast horizontal moves, then settles
      tilt += (Math.max(-16, Math.min(16, dx * 0.35)) - tilt) * 0.2;
      frame.style.transform = `translate3d(${rx}px, ${ry}px, 0) rotate(${reduce ? 0 : tilt}deg) scale(${down ? 0.78 : 1})`;
      requestAnimationFrame(loop);
    })();
    document.addEventListener("pointerover", (e) => {
      const view = e.target.closest("[data-cursor='view']");
      const link = e.target.closest("a, button, .chip, summary, input, textarea, select");
      cur.classList.toggle("is-view", !!view);
      cur.classList.toggle("is-link", !view && !!link);
      tagText.textContent = view ? "Play" : link ? "Focus" : "Rec";
    });
  }

  /* ---------- Video housekeeping: play only while visible ---------- */
  const vids = $$("video");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((ents) => ents.forEach((en) => {
      const v = en.target;
      if (en.isIntersecting) { const p = v.play(); p && p.catch(() => {}); } else v.pause();
    }), { threshold: 0.15 });
    vids.forEach((v) => io.observe(v));
  }
  if (reduce) vids.forEach((v) => { v.removeAttribute("autoplay"); v.pause(); });

  /* ---------- Hero soundtrack: quiet at first, swells up. Browsers only allow sound after a first tap/key, so
     we try straight away and otherwise start on the first interaction. ---------- */
  const audio = $("#hero-audio");
  const soundWrap = $(".sound");
  const soundBtn = $("#sound-btn");
  const soundRange = $("#sound-range");
  const soundLabel = $(".sound-label", soundBtn);
  let playing = false, suspended = false, fadeId = 0;
  let wantSound = true;
  try { wantSound = sessionStorage.getItem("sound") !== "off"; } catch (e) { /* storage blocked */ }
  let userVol = +soundRange.value / 100;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  function fadeTo(target, ms, done) {
    cancelAnimationFrame(fadeId);
    const from = audio.volume, t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / ms);
      audio.volume = clamp01(from + (target - from) * (p * p * (3 - 2 * p))); // smoothstep: barely audible, then swells
      if (p < 1) fadeId = requestAnimationFrame(step); else if (done) done();
    };
    fadeId = requestAnimationFrame(step);
  }
  function renderSound() {
    soundWrap.classList.toggle("is-on", playing);
    soundWrap.classList.toggle("is-pending", wantSound && !playing);
    soundBtn.setAttribute("aria-pressed", String(playing));
    soundLabel.textContent = playing ? "Sound on" : "Sound off";
  }
  async function startSound(fadeMs) {
    if (playing) return true;
    if (!wantSound) return false; // the visitor turned sound off
    try {
      audio.volume = 0;
      await audio.play();
      playing = true;
      renderSound();
      fadeTo(userVol, typeof fadeMs === "number" ? fadeMs : 5000);
      return true;
    } catch (e) { return false; } // blocked until the visitor interacts
  }
  function stopSound() { playing = false; renderSound(); fadeTo(0, 600, () => audio.pause()); }
  function suspendSound() { if (playing && !suspended) { suspended = true; fadeTo(0, 400, () => audio.pause()); } }
  function resumeSound() {
    if (!suspended) return;
    suspended = false;
    const p = audio.play();
    p && p.then(() => fadeTo(userVol, 1800)).catch(() => {});
  }
  soundBtn.addEventListener("click", () => {
    if (playing) {
      wantSound = false;
      try { sessionStorage.setItem("sound", "off"); } catch (e) { /* ignore */ }
      stopSound();
    } else {
      wantSound = true;
      try { sessionStorage.removeItem("sound"); } catch (e) { /* ignore */ }
      renderSound();
      startSound();
    }
  });
  soundRange.addEventListener("input", () => {
    userVol = +soundRange.value / 100;
    if (playing) { cancelAnimationFrame(fadeId); audio.volume = clamp01(userVol); }
  });
  const gestureEvents = ["pointerdown", "keydown", "touchend"];
  const disarm = () => gestureEvents.forEach((n) => document.removeEventListener(n, onGesture, true));
  function onGesture(e) {
    if (e.target.closest && e.target.closest(".sound")) return;
    if (!wantSound || playing) return;
    startSound().then((ok) => { if (ok) disarm(); });
  }
  gestureEvents.forEach((n) => document.addEventListener(n, onGesture, true));
  document.addEventListener("visibilitychange", () => {
    if (!playing || suspended) return;
    if (document.hidden) audio.pause(); else { const p = audio.play(); p && p.catch(() => {}); }
  });
  renderSound();
  if (wantSound) startSound().then((ok) => { if (ok) disarm(); });
  // Shared hooks for film.js (opening film) and sfx.js (sound effects)
  window.RH = Object.assign(window.RH || {}, {
    reduce,
    startSound,
    soundWanted: () => wantSound,
    soundPlaying: () => playing,
    lenis: null,
  });

  /* ---------- Nav state ---------- */
  const nav = $("#nav");
  function navState(scroll, dir) {
    nav.classList.toggle("is-scrolled", scroll > 40);
    nav.classList.toggle("is-hidden", dir === 1 && scroll > 320 && !dlg.open);
    if (dir === -1) nav.classList.remove("is-hidden");
  }
  if (!full) {
    let last = 0;
    addEventListener("scroll", () => { const y = scrollY; navState(y, y > last ? 1 : -1); last = y; }, { passive: true });
    $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const t = $(a.getAttribute("href")); if (!t) return; e.preventDefault(); t.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }));
  }
  if (!hasGSAP) return;

  /* ================= Motion ================= */
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  gsap.ticker.lagSmoothing(0); // keep animations on real time even when frames are slow

  if (full) {
    // Smooth inertial scroll
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
    window.RH.lenis = lenis;
    if (root.classList.contains("film-pending")) lenis.stop(); // film.js starts it again on film:end
    lenis.on("scroll", (e) => { ScrollTrigger.update(); navState(e.scroll, e.direction); });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      const target = id === "#top" ? 0 : $(id);
      if (target === null) return;
      e.preventDefault();
      lenis.scrollTo(target, { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 5) });
    }));

    // Scroll motion blur: a vertical-only blur that grows with scroll velocity, then settles
    const mbNode = $("#mbBlur");
    let mb = 0, mbOn = false;
    gsap.ticker.add(() => {
      const v = Math.abs(lenis.velocity || 0);
      mb += (Math.min(v * 0.11, 5) - mb) * 0.16;
      const on = mb > 0.4;
      if (on !== mbOn) { mbOn = on; root.classList.toggle("is-blurring", on); }
      if (on) mbNode.setAttribute("stdDeviation", "0 " + mb.toFixed(2));
    });
  }

  // Reveal: rise + settle out of motion blur, once, as it enters (reduced motion: a plain fade)
  const rise = (targets, o = {}) => {
    const { y = 44, blur = 10, d = 1.2, stagger = 0.08, start = "top 92%" } = o;
    const els = typeof targets === "string" ? $$(targets) : targets;
    if (!els.length) return;
    gsap.set(els, reduce ? { opacity: 0 } : { y, opacity: 0, filter: BLUR(blur) });
    ScrollTrigger.batch(els, {
      start, once: true, interval: 0.1, batchMax: 6,
      onEnter: (b) => gsap.to(b, { y: 0, opacity: 1, filter: BLUR(0), duration: reduce ? 0.7 : d, ease: reduce ? "power1.out" : EASE, stagger: reduce ? 0.05 : stagger, clearProps: "filter,transform,opacity" }),
    });
  };

  // Throwaway SVG blur filters (one per moving element) so each can settle on its own timing
  const fxDefs = $("#mbBlur").closest("defs");
  let fxId = 0;
  function makeBlur(bag) {
    const NS = "http://www.w3.org/2000/svg";
    const id = "fx" + ++fxId;
    const f = document.createElementNS(NS, "filter");
    f.setAttribute("id", id);
    f.setAttribute("x", "-30%"); f.setAttribute("y", "-30%"); f.setAttribute("width", "160%"); f.setAttribute("height", "160%");
    f.setAttribute("color-interpolation-filters", "sRGB");
    const g = document.createElementNS(NS, "feGaussianBlur");
    g.setAttribute("stdDeviation", "0 0");
    f.appendChild(g);
    fxDefs.appendChild(f);
    const fx = { id, node: g, drop: () => f.remove() };
    if (bag) bag.push(fx);
    return fx;
  }

  // Slot-machine reels: every digit is its own spinning strip; the left reel lands first, the rest follow
  function buildReels(val) {
    const pre = val.dataset.prefix || "", suf = val.dataset.suffix || "", end = String(val.dataset.count);
    val.setAttribute("role", "img");
    val.setAttribute("aria-label", pre + end + suf);
    val.innerHTML = (pre ? `<span aria-hidden="true">${pre}</span>` : "")
      + [...end].map(() => '<span class="reel" aria-hidden="true"><span class="reel-strip"></span></span>').join("")
      + (suf ? `<span aria-hidden="true">${suf}</span>` : "");
    return $$(".reel-strip", val).map((strip, i) => {
      strip.innerHTML = `<i>${end[i]}</i>`;
      return { strip, digit: +end[i] };
    });
  }
  function spin(reels, { rounds = 3, d = 1.9, step = 0.4, gap = 0.15, delay = 0, onDone, bag } = {}) {
    const tl = gsap.timeline({ delay, onComplete: onDone });
    reels.forEach((r, i) => {
      const n = (rounds + i) * 10 + 1 + Math.floor(Math.random() * 10);
      r.strip.innerHTML = Array.from({ length: n }, (_, j) => `<i>${(r.digit + j) % 10}</i>`).join("");
      const fx = makeBlur(bag);
      r.strip.style.filter = `url(#${fx.id})`;
      const px = { v: 12 + i * 2 }, dur = d + i * step, at = i * gap;
      tl.fromTo(r.strip, { yPercent: (-(n - 1) / n) * 100 }, { yPercent: 0, duration: dur, ease: "power4.out" }, at)
        .to(px, {
          v: 0, duration: dur, ease: "power2.in",
          onUpdate: () => fx.node.setAttribute("stdDeviation", "0 " + px.v.toFixed(2)),
          onComplete: () => { r.strip.style.filter = ""; fx.drop(); r.strip.innerHTML = `<i>${r.digit}</i>`; gsap.set(r.strip, { yPercent: 0 }); },
        }, at);
    });
    return tl;
  }
  // Text wipes in from the left to the right behind a horizontal motion blur
  function wipe(el, { delay = 0, d = 1.2, bag } = {}) {
    const fx = makeBlur(bag);
    const px = { v: 18 };
    el.style.filter = `url(#${fx.id})`;
    return gsap.timeline({ delay, onComplete: () => { el.style.filter = ""; fx.drop(); } })
      .fromTo(el, { x: reduce ? 0 : -60, opacity: 0, clipPath: "inset(0 100% 0 0)" },
        { x: 0, opacity: 1, clipPath: "inset(0 0% 0 0)", duration: d, ease: EASE, clearProps: "transform,clipPath,opacity" }, 0)
      .to(px, { v: 0, duration: d, ease: "power2.out", onUpdate: () => fx.node.setAttribute("stdDeviation", px.v.toFixed(2) + " 0") }, 0);
  }

  // 1) Hero entrance (plays once on load)
  $$(".hero [data-count]").forEach((el) => { el.textContent = (el.dataset.prefix || "") + "0" + (el.dataset.suffix || ""); });
  // When the opening film is about to play, the hero waits for film:end (dispatched by film.js) and enters then.
  const heroIntro = () => {
    if (full) {
      gsap.timeline({ defaults: { ease: EASE } })
        .to(".hero-video", { scale: 1, duration: 2.6 }, 0)
        .to(".hero-title .line-in", { yPercent: 0, filter: BLUR(0), duration: 1.5, stagger: 0.14, clearProps: "filter" }, 0.3)
        .to(".hero-in", { opacity: 1, y: 0, filter: BLUR(0), duration: 1.2, stagger: 0.1, clearProps: "filter" }, 0.7)
        .fromTo(".nav", { opacity: 0 }, { opacity: 1, duration: 1.2 }, 0.9)
        .to(".nav-links a", { opacity: 1, y: 0, duration: 1, stagger: 0.07 }, 1)
        .add(() => $$(".hero [data-count]").forEach((el) => countUp(el, { d: 2.2 })), 1.1);
    } else {
      $$(".hero [data-count]").forEach((el) => countUp(el, { d: 1.6, delay: 0.3 }));
    }
  };
  if (full) {
    gsap.set(".hero-in", { opacity: 0, y: 26, filter: BLUR(8) });
    gsap.set(".hero-title .line-in", { yPercent: 118, filter: BLUR(16) });
    gsap.set(".hero-video", { scale: 1.32 });
    gsap.set(".nav-links a", { opacity: 0, y: -14 });
  }
  if (root.classList.contains("film-pending")) {
    document.addEventListener("film:end", () => {
      requestAnimationFrame(() => ScrollTrigger.refresh()); // scrollbar returns once film-pending is gone
      heroIntro();
    }, { once: true });
  }
  else heroIntro();

  // 2) Hero pins, then lifts away and darkens as you scroll
  if (full) {
    gsap.timeline({ scrollTrigger: { trigger: ".hero", start: "top top", end: "+=75%", scrub: 0.6, pin: true, anticipatePin: 1 } })
      .to(".hero-copy", { y: -110, opacity: 0, ease: "none" }, 0)
      .to(".scroll-hint", { opacity: 0, ease: "none", duration: 0.3 }, 0)
      .to(".hero-media", { scale: 1.12, opacity: 0.18, ease: "none" }, 0);
  }

  // 3) Statement: words light up with scroll
  const stText = $("[data-words]");
  if (full) {
    stText.innerHTML = stText.textContent.trim().split(/\s+/).map((w) => `<span class="w">${esc(w)}</span>`).join(" ");
    const words = $$(".w", stText);
    gsap.set(words, { opacity: 0.14 });
    gsap.to(words, { opacity: 1, ease: "none", stagger: 0.3, duration: 1, scrollTrigger: { trigger: ".statement", start: "top 62%", end: "bottom 62%", scrub: 0.5 } });
  }

  // 4) Stats: the digits spin like a jackpot the moment they come on screen (every time you scroll down to them),
  //    captions sweep in from the left. Scrolling away resets them so the next visit plays again.
  $$(".stat").forEach((st) => {
    const num = $(".stat-num", st), val = $("[data-count]", st);
    const kids = $$(".stat-key, .stat-who", st);
    const reels = buildReels(val);
    const bag = [];
    let tl = null, wipes = [], busy = false, done = false;
    const glow = () => gsap.fromTo(num, { textShadow: "0 0 0 rgba(247,106,45,0)" }, { textShadow: "0 0 44px rgba(247,106,45,.55)", duration: 0.35, yoyo: true, repeat: 1, ease: "power2.out", clearProps: "textShadow" });
    const hide = () => { gsap.set(num, { opacity: 0 }); gsap.set(kids, { opacity: 0 }); };
    const reset = () => {
      tl && tl.kill(); wipes.forEach((w) => w.kill()); tl = null; wipes = [];
      gsap.killTweensOf([num, ...kids]);
      bag.splice(0).forEach((fx) => fx.drop());
      reels.forEach((r) => { r.strip.style.filter = ""; r.strip.innerHTML = `<i>${r.digit}</i>`; gsap.set(r.strip, { yPercent: 0 }); });
      kids.forEach((k) => { k.style.filter = ""; });
      busy = false; done = false;
      hide();
    };
    const play = () => {
      if (busy || done) return;
      busy = true;
      gsap.to(num, { opacity: 1, duration: 0.2 });
      tl = spin(reels, { bag, onDone: () => { busy = false; done = true; glow(); } });
      wipes = kids.map((k, i) => wipe(k, { delay: 0.2 + i * 0.25, bag }));
    };
    hide();
    ScrollTrigger.create({ trigger: st, start: "top 100%", end: "bottom 0%", onLeave: reset, onLeaveBack: reset });
    ScrollTrigger.create({ trigger: st, start: "top 90%", end: "bottom 0%", onEnter: play, onEnterBack: play });
    // Hover or tap again: one short respin
    st.addEventListener("pointerenter", () => {
      if (!done || busy) return;
      busy = true;
      tl = spin(reels, { rounds: 1, d: 1.1, step: 0.25, gap: 0.1, bag, onDone: () => { busy = false; glow(); } });
    });
  });

  // 5) Feature clip: rounded frame expands to full screen
  if (full) {
    gsap.matchMedia().add("(min-width: 1px)", () => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: ".feature", start: "top top", end: "+=170%", scrub: 0.6, pin: true, anticipatePin: 1 } });
      const startClip = innerWidth < 720 ? "inset(22% 6% 22% 6% round 22px)" : "inset(18% 26% 18% 26% round 28px)";
      tl.fromTo(".feature-frame", { clipPath: startClip }, { clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "power2.inOut", duration: 1 }, 0)
        .fromTo(".feature-video", { scale: 1.3 }, { scale: 1, ease: "power2.inOut", duration: 1 }, 0)
        .to(".feature-head", { scale: 0.82, opacity: 0, ease: "power1.in", duration: 0.55 }, 0.2)
        .fromTo(".feature-copy > *", { y: 50, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.1, duration: 0.4, ease: "power2.out", immediateRender: true }, 0.6);
    });
  }

  // 6) Everything else rises out of a soft blur as it enters
  rise($$("main .label").filter((el) => !el.closest(".feature")), { y: 24, blur: 6, d: 1 });
  rise(".sec-title", { y: 60, blur: 14, d: 1.4 });
  rise(".chip", { y: 20, blur: 6, d: 0.9, stagger: 0.05 });
  rise(".more .btn", { y: 30, blur: 8, d: 1 });

  // Work cards develop like photos
  const firstCards = cards.filter((c) => !c.hidden);
  gsap.set(firstCards, { opacity: 0 });
  ScrollTrigger.batch(firstCards, { start: "top 92%", once: true, interval: 0.1, onEnter: (b) => revealCards(b) });

  // 7) About: portrait develops from the bottom, image settles and drifts slower than the page
  if (full) {
    const aboutTrig = { trigger: ".about-grid", start: "top 72%", once: true };
    gsap.fromTo(".portrait", { clipPath: "inset(100% 0% 0% 0% round 20px)" }, { clipPath: "inset(0% 0% 0% 0% round 20px)", duration: 1.8, ease: EASE, scrollTrigger: aboutTrig });
    gsap.fromTo(".portrait img", { scale: 1.3 }, { scale: 1, duration: 2.4, ease: EASE, scrollTrigger: aboutTrig });
    gsap.fromTo(".portrait img", { yPercent: 0 }, { yPercent: -13, ease: "none", scrollTrigger: { trigger: ".about", start: "top bottom", end: "bottom top", scrub: true } });
  } else {
    rise(".portrait", { y: 0, blur: 0, d: 0.9 });
  }
  rise(".lead", { y: 40, blur: 10, d: 1.3 });
  rise(".about-copy > p:not(.label):not(.lead)", { y: 34, blur: 8, d: 1.2 });
  rise(".facts > div", { y: 26, blur: 6, d: 1, stagger: 0.09 });
  rise(".about-copy .btn", { y: 26, blur: 6, d: 1 });

  // 8) Experience + services rows (numbers count up as each row lands)
  rise(".exp-row", { y: 44, blur: 8, d: 1.2, stagger: 0.09, start: "top 92%" });
  rise(".svc", { y: 44, blur: 8, d: 1.2, stagger: 0.09, start: "top 94%" });
  $$(".svc").forEach((row, i) => {
    const n = $(".svc-n", row); n.textContent = "00";
    ScrollTrigger.create({ trigger: row, start: "top 94%", once: true, onEnter: () => countIndex(n, i + 1, { delay: 0.2 }) });
  });

  // 9) Contact: headline lines rise out of blur, links line up one by one
  if (full) {
    gsap.set(".contact-title .line-in", { yPercent: 118, filter: BLUR(16) });
    gsap.timeline({ scrollTrigger: { trigger: ".contact", start: "top 62%", once: true }, defaults: { ease: EASE } })
      .to(".contact-title .line-in", { yPercent: 0, filter: BLUR(0), duration: 1.6, stagger: 0.14, clearProps: "filter" });
  }
  rise(".contact-list li", { y: 36, blur: 8, d: 1.1, stagger: 0.1, start: "top 96%" });
  rise(".foot", { y: 20, blur: 4, d: 1, start: "top 99%" });

  // Re-measure once fonts and media have settled
  const refresh = () => ScrollTrigger.refresh();
  document.fonts && document.fonts.ready.then(refresh);
  addEventListener("load", refresh);
})();
