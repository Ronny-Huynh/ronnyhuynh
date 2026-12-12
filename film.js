/* Opening film: rotate-phone gate -> title card -> ~30s trailer -> portfolio.
   Only runs when <html> has class "film-pending" (set by the inline script in <head>).
   Contract on END: remove film-pending, sessionStorage film-seen=1, RH.lenis.start(),
   scroll to top, dispatch "film:end" on document exactly once. */
(function () {
  "use strict";
  const root = document.documentElement;
  const film = document.getElementById("film");
  const ACCENT = "#F76A2D";
  const DUSK = "#BFD4E3";

  let ended = false;
  let dispatched = false;

  function sfx(name, opts) { try { window.SFX && window.SFX.play(name, opts); } catch (e) { /* sound is optional */ } }

  // While the film is up, the page behind it is inert (no Tab into it, no Reels over the film).
  const behind = () => document.querySelectorAll("body > main, #nav, body > .sound, body > .skip, body > footer");
  function setInert(on) {
    behind().forEach((el) => { try { if (on) el.setAttribute("inert", ""); else el.removeAttribute("inert"); } catch (e) { /* ignore */ } });
  }

  function contract() {
    if (dispatched) return;
    dispatched = true;
    root.classList.remove("film-pending");
    setInert(false);
    try { sessionStorage.setItem("film-seen", "1"); } catch (e) { /* private mode */ }
    try { window.RH && window.RH.lenis && window.RH.lenis.start(); } catch (e) { /* ignore */ }
    try {
      if (window.RH && window.RH.lenis) window.RH.lenis.scrollTo(0, { immediate: true, force: true });
    } catch (e) { /* ignore */ }
    window.scrollTo(0, 0);
    document.dispatchEvent(new Event("film:end"));
  }

  if (!root.classList.contains("film-pending")) {
    if (film) film.hidden = true;
    window.FILM = { end: function () {}, replay: function () { location.search = "?film=on"; } };
    return;
  }
  if (!film) { contract(); return; }
  setInert(true);

  const mqPortrait = matchMedia("(orientation: portrait)");
  const mqCoarse = matchMedia("(pointer: coarse)");
  const isTouch = () => mqCoarse.matches || ("ontouchstart" in window && navigator.maxTouchPoints > 0);
  // Gate only phones/tablets: a desktop window cannot be rotated.
  let sideways = false; // picture turned by CSS because the app will not rotate
  const needsGate = () => !sideways && mqPortrait.matches && mqCoarse.matches;
  const reduce = () => !!(window.RH && window.RH.reduce);

  let phase = "ready";      // "ready" | "trailer"
  let gated = false;
  let readySeen = false;
  let tl = null;
  let usedFullscreen = false;
  let usedLock = false;
  let hiddenPause = false;
  let gateTimer = 0;
  const active = new Set(); // videos currently meant to be playing
  const videos = [];

  /* ---------------- DOM ---------------- */
  const PHONE_SVG =
    '<svg class="fg-svg" viewBox="0 0 160 160" aria-hidden="true" focusable="false">' +
      '<path class="fg-arc" d="M128 52 A58 58 0 0 1 108 132" fill="none" stroke="' + ACCENT + '" stroke-width="5" stroke-linecap="round"/>' +
      '<path class="fg-head" d="M96 126 L110 134 L112 118" fill="none" stroke="' + ACCENT + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<g class="fg-phone">' +
        '<rect x="52" y="26" width="56" height="108" rx="11" fill="none" stroke="' + DUSK + '" stroke-width="5"/>' +
        '<rect x="70" y="33" width="20" height="4" rx="2" fill="' + DUSK + '"/>' +
        '<polygon class="fg-play" points="74,70 74,90 91,80" fill="' + ACCENT + '"/>' +
      '</g>' +
    '</svg>';

  film.innerHTML =
    '<section class="film-gate" aria-live="polite">' +
      '<div class="fg-anim">' + PHONE_SVG + '</div>' +
      '<p class="fg-big">Rotate your phone</p>' +
      '<p class="fg-small" data-gate-sub>For the full experience</p>' +
      '<p class="fg-vi" lang="vi">Xoay ngang điện thoại để xem phim mở đầu</p>' +
      '<button class="fg-tap" type="button" hidden>Tap to rotate</button>' +
      '<button class="fg-here" type="button" hidden>Xem ngang ngay tại đây</button>' +
      '<button class="fg-skip" type="button" hidden>Skip intro</button>' +
    '</section>' +
    '<section class="film-ready">' +
      '<p class="fr-kicker">A Ronny Huynh Film</p>' +
      '<button class="fr-play" type="button" aria-label="Play the film">' +
        '<span class="fr-disc" aria-hidden="true"><svg viewBox="0 0 24 24" width="40%" height="40%" focusable="false"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span>' +
        '<span class="fr-label">Play the film</span>' +
      '</button>' +
      '<p class="fr-meta">Sound on · ~30s</p>' +
    '</section>' +
    '<div class="film-stage" aria-hidden="true">' +
      '<div class="fl-layer fl-count">' +
        '<svg class="fl-count-svg" viewBox="0 0 200 200" focusable="false">' +
          '<line x1="0" y1="100" x2="200" y2="100" class="fl-cross"/><line x1="100" y1="0" x2="100" y2="200" class="fl-cross"/>' +
          '<circle cx="100" cy="100" r="78" class="fl-ring"/>' +
          '<circle cx="100" cy="100" r="62" class="fl-ring fl-ring-in"/>' +
          '<circle cx="100" cy="100" r="70" class="fl-sweep" pathLength="1" transform="rotate(-90 100 100)"/>' +
        '</svg>' +
        '<span class="fl-num">3</span>' +
      '</div>' +
      '<div class="fl-layer fl-presents"><p><span>Ronny Huynh</span> <span>presents</span></p></div>' +
      '<div class="fl-layer fl-hero">' +
        '<img class="fl-poster" src="assets/hero-poster.jpg" alt="">' +
        '<video class="fl-video" muted playsinline preload="auto" poster="assets/hero-poster.jpg"></video>' +
        '<div class="fl-shade"></div>' +
        '<h2 class="fl-lines"><span class="fl-mask"><span class="fl-line">Every moment happens</span></span>' +
        '<span class="fl-mask"><span class="fl-line fl-accent">Once.</span></span></h2>' +
      '</div>' +
      '<div class="fl-clips"></div>' +
      '<div class="fl-layer fl-title">' +
        '<h2 class="fl-name"></h2>' +
        '<span class="fl-rule"></span>' +
        '<p class="fl-role">Videographer · Ho Chi Minh City</p>' +
      '</div>' +
      '<div class="fl-layer fl-now">' +
        '<p class="fl-now-big">Now <span class="fl-accent">showing</span></p>' +
        '<p class="fl-now-sub">Scroll to enter ↓</p>' +
      '</div>' +
      '<div class="fl-flash"></div>' +
    '</div>' +
    '<button class="film-skip" type="button" hidden>Skip ›</button>';

  const $ = (s) => film.querySelector(s);
  const gateEl = $(".film-gate");
  const gateSub = $("[data-gate-sub]");
  const gateBig = $(".fg-big");
  const tapBtn = $(".fg-tap");
  const gateSkip = $(".fg-skip");
  const readyEl = $(".film-ready");
  const playBtn = $(".fr-play");
  const stage = $(".film-stage");
  const skipBtn = $(".film-skip");

  // Big title split into letters for a stagger
  const nameEl = $(".fl-name");
  "RONNY HUYNH".split("").forEach((ch) => {
    const s = document.createElement("span");
    s.className = "fl-ch";
    s.textContent = ch === " " ? " " : ch;
    nameEl.appendChild(s);
  });
  nameEl.setAttribute("aria-label", "Ronny Huynh");

  const CLIPS = [
    // Effects-heavy picks; "from" = densest cut window in each reel (ffmpeg scene detect)
    { n: "01", from: 34.2, label: "YourFit" },
    { n: "05", from: 7.4, label: "BFOA" },
    { n: "14", from: 6.0, label: "Cykas 2" },
    { n: "09", from: 13.1, label: "Thermal 01" },
    { n: "10", from: 11.7, label: "Thermal 02" },
  ];
  const SLOT = 12 / CLIPS.length; // montage fills 11s -> 23s
  const clipsWrap = $(".fl-clips");
  const clipEls = CLIPS.map((c, i) => {
    const el = document.createElement("div");
    el.className = "fl-layer fl-clip";
    el.innerHTML =
      '<img class="fl-poster" src="assets/trailer/' + c.n + '.jpg" alt="">' +
      '<video class="fl-video" muted playsinline preload="none" poster="assets/trailer/' + c.n + '.jpg"></video>' +
      '<div class="fl-slate"><span class="fl-scene">Scene 0' + (i + 1) + '</span><span class="fl-label"></span></div>';
    el.querySelector(".fl-label").textContent = c.label;
    clipsWrap.appendChild(el);
    return el;
  });

  // Android: fullscreen + orientation lock. Hidden where unsupported (iOS).
  const canLock = !!(root.requestFullscreen && window.screen && screen.orientation && typeof screen.orientation.lock === "function");
  if (canLock) tapBtn.hidden = false;

  /* ---------------- Fullscreen / orientation ---------------- */
  async function goLandscape() {
    if (!isTouch()) return;
    try {
      if (!document.fullscreenElement && root.requestFullscreen) {
        await root.requestFullscreen({ navigationUI: "hide" });
        usedFullscreen = true;
      }
    } catch (e) { /* not allowed */ }
    try {
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock("landscape");
        usedLock = true;
      }
    } catch (e) { /* iOS / desktop / not fullscreen */ }
  }
  function releaseLandscape() {
    try { if (usedLock && screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* ignore */ }
    try {
      if (usedFullscreen && document.fullscreenElement && document.exitFullscreen) {
        const p = document.exitFullscreen(); p && p.catch && p.catch(() => {});
      }
    } catch (e) { /* ignore */ }
  }

  /* ---------------- Views ---------------- */
  function show(el, on) { el.classList.toggle("is-on", on); }

  function render() {
    if (ended) return;
    const g = needsGate();
    if (g !== gated) {
      gated = g;
      if (gated && phase === "trailer") pauseTrailer();
      if (!gated && phase === "trailer" && !hiddenPause) resumeTrailer();
    }
    if (gated && readySeen) {
      gateBig.textContent = "Rotate your phone";
      gateSub.textContent = "Rotate back to continue";
    }
    show(gateEl, gated);
    // Escape route for rotation lock: offer "Skip intro" after a few seconds on the gate
    if (gated && !gateTimer) gateTimer = setTimeout(() => { gateSkip.hidden = false; gateHere.hidden = false; }, 6000);
    if (window.__inApp) gateHere.hidden = false;
    show(readyEl, !gated && phase === "ready");
    show(stage, !gated && phase === "trailer");
    skipBtn.classList.toggle("is-gated", gated);
    if (!gated && phase === "ready") {
      readySeen = true;
      skipBtn.hidden = false;
      requestAnimationFrame(() => { try { playBtn.focus({ preventScroll: true }); } catch (e) { playBtn.focus(); } });
    }
    if (!gated && phase === "trailer") readySeen = true;
  }

  /* ---------------- Media ---------------- */
  function prepVideo(v, src, from) {
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    v.preload = "auto";
    const seek = () => { try { if (from && v.currentTime < from - 0.5) v.currentTime = from; } catch (e) { /* ignore */ } };
    v.addEventListener("loadedmetadata", seek, { once: true });
    v.addEventListener("canplay", seek, { once: true }); // retry if the first seek was dropped
    v.addEventListener("playing", () => v.classList.add("is-live"));
    v.addEventListener("error", () => v.classList.remove("is-live"));
    v.src = from ? src + "#t=" + from : src; // media fragment: browser starts at `from` natively
    try { v.load(); } catch (e) { /* ignore */ }
    videos.push(v);
    return v;
  }
  function playVideo(v) {
    active.add(v);
    if (gated || hiddenPause) return;
    try { const p = v.play(); p && p.catch && p.catch(() => {}); } catch (e) { /* poster stays */ }
  }
  function stopVideo(v) {
    active.delete(v);
    try { v.pause(); } catch (e) { /* ignore */ }
  }

  // The music is the trailer's clock: hold it with the picture, then line it up again.
  let musicHeld = false;
  function pauseTrailer() {
    if (tl) tl.pause();
    const au = document.getElementById("hero-audio");
    if (au && !au.paused) { au.pause(); musicHeld = true; }
    active.forEach((v) => { try { v.pause(); } catch (e) { /* ignore */ } });
  }
  function resumeTrailer() {
    if (ended || !tl) return;
    const au = document.getElementById("hero-audio");
    if (au && (musicHeld || !au.paused)) {
      try { au.currentTime = tl.time(); } catch (e) { /* ignore */ }
      if (musicHeld) { musicHeld = false; const q = au.play(); q && q.catch && q.catch(() => {}); }
    }
    tl.resume();
    active.forEach((v) => { try { const p = v.play(); p && p.catch && p.catch(() => {}); } catch (e) { /* ignore */ } });
  }

  /* ---------------- Trailer ---------------- */
  function buildTimeline() {
    const R = reduce();
    const g = window.gsap;
    const heroV = $(".fl-hero .fl-video");
    // Clips load just in time (4s before their cut) so they do not fight each other for bandwidth.
    const clipVs = clipEls.map((el) => el.querySelector(".fl-video"));

    const L = (s) => stage.querySelector(s);
    const count = L(".fl-count"), num = L(".fl-num"), sweep = L(".fl-sweep");
    const presents = L(".fl-presents"), hero = L(".fl-hero"), title = L(".fl-title"), now = L(".fl-now");
    const flash = L(".fl-flash");
    const layers = stage.querySelectorAll(".fl-layer");

    g.set(layers, { autoAlpha: 0 });
    g.set(flash, { autoAlpha: 0 });
    g.set(sweep, { strokeDasharray: 1, strokeDashoffset: 1 });

    const t = g.timeline({ paused: true, onComplete: finish, defaults: { ease: "power3.out" } });

    // Everything below is locked to the hero music: 149.7 BPM, the drop lands at 21.55s.
    const D = 21.55, B = 0.4008;
    const T = (k) => +(D + k * B).toFixed(3); // time of beat k (k = 0 is the drop)

    // leader countdown: one number every 2 beats
    t.set(count, { autoAlpha: 1 }, 0);
    [3, 2, 1].forEach((n, i) => {
      const at = i * 2 * B;
      t.call(() => { num.textContent = String(n); sfx("tick"); }, null, at);
      if (!R) {
        t.fromTo(sweep, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2 * B, ease: "none" }, at);
        t.fromTo(num, { scale: 1.25, autoAlpha: 0.2 }, { scale: 1, autoAlpha: 1, duration: 0.35 }, at);
      } else {
        t.set(sweep, { strokeDashoffset: 0 }, at);
      }
    });
    t.to(count, { autoAlpha: 0, duration: 0.15, ease: "none" }, 2.3);

    // presents (beat -47 .. -40)
    t.call(() => sfx("boom"), null, T(-47));
    t.set(presents, { autoAlpha: 1 }, T(-47));
    if (!R) t.fromTo(presents.querySelector("p"), { letterSpacing: "0.9em", autoAlpha: 0 }, { letterSpacing: "0.42em", autoAlpha: 1, duration: 1.6, ease: "power2.out" }, T(-47));
    else t.fromTo(presents.querySelector("p"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, T(-47));
    t.to(presents, { autoAlpha: 0, duration: 0.4, ease: "power1.in" }, T(-40));

    // hero video + lines (beat -39 .. -30)
    t.call(() => playVideo(heroV), null, T(-39) - 0.25);
    t.fromTo(hero, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, ease: "none" }, T(-39));
    if (!R) t.fromTo(heroV.parentNode.querySelectorAll(".fl-poster, .fl-video"), { scale: 1.14 }, { scale: 1, duration: T(-30) - T(-39), ease: "none" }, T(-39));
    const lines = hero.querySelectorAll(".fl-line");
    if (!R) {
      t.fromTo(lines[0], { yPercent: 110 }, { yPercent: 0, duration: 0.8 }, T(-37));
      t.fromTo(lines[1], { yPercent: 110 }, { yPercent: 0, duration: 0.8 }, T(-33));
    } else {
      t.fromTo(lines[0], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, T(-37));
      t.fromTo(lines[1], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, T(-33));
    }
    t.call(() => sfx("riser"), null, T(-2)); // 0.8s riser peaks right on the drop

    // montage: cuts accelerate (8, 8, 6, 4, 4 beats) and land on the drop
    const CUT_BEATS = [-30, -22, -14, -8, -4];
    const FX = ["punch", "whipR", "whipL", "punch", "glitch"]; // transition per clip
    const clipsEl = $(".fl-clips");
    const blur = (px) => "blur(" + px + "px)";
    const burst = (at, color, a) => {
      t.set(flash, { autoAlpha: R ? 0.3 : a, backgroundColor: color }, at);
      t.to(flash, { autoAlpha: 0, duration: R ? 0.2 : 0.34, ease: "power2.out" }, at + 0.04);
    };
    clipEls.forEach((el, i) => {
      const at = T(CUT_BEATS[i]);
      const nextAt = i + 1 < CUT_BEATS.length ? T(CUT_BEATS[i + 1]) : D;
      const v = clipVs[i];
      const kind = FX[i % FX.length];
      const prev = i > 0 ? clipEls[i - 1] : hero;
      t.call(() => playVideo(v), null, at - 0.3);
      t.call(() => sfx("whoosh"), null, at - 0.12);
      const media = el.querySelectorAll(".fl-poster, .fl-video");

      if (R) {
        t.set(el, { autoAlpha: 1 }, at);
        burst(at, "#ffffff", 0.3);
      } else if (kind === "punch") {
        // zoom punch: the new shot slams in from close, out of focus
        t.set(el, { autoAlpha: 1 }, at - 0.04);
        t.fromTo(el, { scale: 1.42, filter: blur(16) }, { scale: 1, filter: blur(0), duration: 0.5, ease: "expo.out", clearProps: "filter", immediateRender: false }, at - 0.04);
        burst(at, "#ffffff", 0.55);
      } else if (kind === "whipR" || kind === "whipL") {
        // whip pan: old shot streaks away, new shot sweeps in with motion blur
        const dir = kind === "whipR" ? 1 : -1;
        t.set(el, { autoAlpha: 1 }, at - 0.05);
        t.fromTo(el, { xPercent: 16 * dir, filter: blur(18) }, { xPercent: 0, filter: blur(0), duration: 0.5, ease: "power4.out", clearProps: "filter", immediateRender: false }, at - 0.05);
        t.to(prev, { xPercent: -12 * dir, filter: blur(14), duration: 0.32, ease: "power2.in" }, at - 0.05);
        burst(at, ACCENT, 0.4);
      } else {
        // glitch: stutter + accent flash, lands hard before the drop
        t.set(el, { autoAlpha: 1 }, at - 0.03);
        t.fromTo(el, { xPercent: -4, scale: 1.1 }, { xPercent: 0, scale: 1, duration: 0.3, ease: "steps(5)", immediateRender: false }, at - 0.03);
        t.fromTo(el, { autoAlpha: 0.4 }, { autoAlpha: 1, duration: 0.16, ease: "steps(3)", immediateRender: false }, at - 0.03);
        burst(at, ACCENT, 0.6);
      }
      // old shot is fully covered a moment later: hide and reset it
      t.set(prev, { autoAlpha: 0, clearProps: "transform,filter" }, at + 0.5);
      if (i === 0) t.call(() => stopVideo(heroV), null, at + 0.55);
      else t.call(() => stopVideo(clipVs[i - 1]), null, at + 0.55);

      if (!R) t.fromTo(media, { scale: 1.1 }, { scale: 1, duration: nextAt - at, ease: "none" }, at);
      const slate = el.querySelector(".fl-slate");
      t.call(() => sfx("clack"), null, at + 0.3);
      if (!R) t.fromTo(slate, { xPercent: -30, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: 0.45 }, at + 0.2);
      else t.fromTo(slate, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, at + 0.2);
    });
    // every beat of the montage pulses the picture a little (not on the cut beats)
    if (!R) {
      for (let k = -30; k < 0; k++) {
        if (CUT_BEATS.indexOf(k) >= 0) continue;
        t.fromTo(clipsEl, { scale: 1.028 }, { scale: 1, duration: B * 0.85, ease: "power2.out", overwrite: false }, T(k));
      }
    }

    // THE DROP: title slams in on the kick (beat 0 .. +14)
    t.call(() => stopVideo(clipVs[clipVs.length - 1]), null, D + 0.1);
    t.set(clipEls[clipEls.length - 1], { autoAlpha: 0, clearProps: "transform,filter" }, D + 0.02);
    burst(D, "#ffffff", 0.95);
    t.call(() => sfx("boom"), null, D);
    t.set(title, { autoAlpha: 1 }, 21.33); // just before the first bass hit
    // Each letter of the name is struck on a bass hit measured from the hero track (seconds).
    const BASS = [21.52, 21.77, 21.97, 22.14, 22.58, 22.94, 23.15, 23.35, 23.55, 24.75];
    const chars = Array.prototype.filter.call(title.querySelectorAll(".fl-ch"), (c) => c.textContent.trim());
    t.set(chars, { autoAlpha: 0 }, 0); // hidden until its own hit
    chars.forEach((c, i) => {
      const at = BASS[Math.min(i, BASS.length - 1)];
      if (R) { t.set(c, { autoAlpha: 1 }, at); return; }
      t.fromTo(c, { autoAlpha: 0, scale: 2.3, yPercent: -12, color: ACCENT },
        { autoAlpha: 1, scale: 1, yPercent: 0, duration: 0.17, ease: "power4.in", immediateRender: false }, at - 0.17); // lands exactly on the hit
      t.to(c, { color: "#BFD4E3", duration: 0.35, ease: "none", clearProps: "color" }, at + 0.03);
      // the whole line takes the hit
      t.fromTo(title, { scale: 1.05 }, { scale: 1, duration: 0.17, ease: "power2.out", overwrite: false, immediateRender: false }, at);
    });
    burst(24.75, ACCENT, 0.3); // last letter lands on the big hit
    if (!R) t.fromTo(title, { scale: 1.08 }, { scale: 1, duration: 0.4, ease: "expo.out", overwrite: false, immediateRender: false }, 26.77);
    t.fromTo(title.querySelector(".fl-rule"), { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: "power4.inOut" }, 24.75);
    t.fromTo(title.querySelector(".fl-role"), { autoAlpha: 0, y: R ? 0 : 14 }, { autoAlpha: 1, y: 0, duration: 0.6 }, 25.41);
    t.to(title, { autoAlpha: 0, duration: 0.4, ease: "power1.in" }, 27.5);

    // now showing (beat +16 .. +24)
    t.call(() => sfx("shutter"), null, T(16));
    t.set(now, { autoAlpha: 1 }, T(16));
    t.fromTo(now.querySelector(".fl-now-big"), { autoAlpha: 0, y: R ? 0 : 20 }, { autoAlpha: 1, y: 0, duration: 0.7 }, T(16) + 0.05);
    t.fromTo(now.querySelector(".fl-now-sub"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, T(17));
    if (!R) t.fromTo(now.querySelector(".fl-now-sub"), { y: 0 }, { y: 8, duration: B * 2, ease: "sine.inOut", yoyo: true, repeat: 1 }, T(19));

    // Skip appears after 3s of trailer
    t.call(() => { skipBtn.hidden = false; }, null, 3);
    t.set({}, {}, T(24) + 0.3); // pad end
    return t;
  }

  // Keep the picture on the music: nudge the timeline speed toward the audio clock (no jumps).
  function syncToMusic() {
    const au = document.getElementById("hero-audio");
    if (ended || !tl || !au || au.paused || tl.paused() || au.currentTime < 0.2) return;
    const drift = au.currentTime - tl.time();
    if (Math.abs(drift) < 1.5) tl.timeScale(1 + Math.max(-0.12, Math.min(0.12, drift * 0.8)));
  }
  function startTrailer() {
    if (ended || phase === "trailer") return;
    if (!window.gsap) { end(); return; }
    phase = "trailer";
    skipBtn.hidden = true;
    try {
      tl = buildTimeline();
    } catch (e) { end(); return; }
    render();
    if (!gated && !hiddenPause) tl.play(0);
    window.gsap.ticker.add(syncToMusic);
  }

  function finish() {
    if (ended) return;
    try {
      window.gsap.to(film, { autoAlpha: 0, duration: 0.8, ease: "power1.inOut", onComplete: end });
    } catch (e) { end(); }
    setTimeout(end, 1500); // safety
  }

  /* ---------------- END ---------------- */
  function toast(wasLocked) {
    // When we locked orientation, unlocking already returns the screen to the sensor orientation.
    if (wasLocked || !isTouch() || (mqPortrait.matches && !sideways)) return;
    const t = document.createElement("div");
    t.className = "film-toast";
    t.setAttribute("role", "status");
    t.textContent = "You can turn your phone back now ↺";
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add("is-on"));
    setTimeout(() => { t.classList.remove("is-on"); setTimeout(() => t.remove(), 500); }, 3000);
  }

  function end() {
    if (ended) return;
    ended = true;
    if (musicHeld) {
      musicHeld = false;
      const au = document.getElementById("hero-audio");
      const q = au && au.play(); q && q.catch && q.catch(() => {});
    }
    try { if (window.gsap) window.gsap.ticker.remove(syncToMusic); if (tl) tl.kill(); } catch (e) { /* ignore */ }
    videos.forEach((v) => {
      try { v.pause(); v.removeAttribute("src"); v.load(); } catch (e) { /* ignore */ }
    });
    active.clear();
    const wasLocked = usedLock;
    clearTimeout(gateTimer);
    releaseLandscape();
    unbind();
    try { if (window.gsap) window.gsap.killTweensOf(film); } catch (e) { /* ignore */ }
    film.hidden = true;
    film.classList.add("is-done");
    contract();
    try { toast(wasLocked); } catch (e) { /* ignore */ }
    setTimeout(() => { try { film.innerHTML = ""; } catch (e) { /* ignore */ } }, 50);
  }

  /* ---------------- Events ---------------- */
  const safe = (fn) => function () { try { return fn.apply(this, arguments); } catch (e) { end(); } };

  // In-app browsers only let a video play if it was started by a tap, so wake them all inside that tap.
  function primeVideos() {
    const list = [[$(".fl-hero .fl-video"), "assets/hero.mp4"]]
      .concat(clipEls.map((el, i) => [el.querySelector(".fl-video"), "assets/trailer/" + CLIPS[i].n + ".mp4"]));
    list.forEach(([v, src]) => {
      if (v.dataset.prepped) return;
      v.dataset.prepped = "1";
      prepVideo(v, src, 0);
      try {
        const p = v.play();
        p && p.then(() => { if (!active.has(v)) { v.pause(); v.currentTime = 0; } }).catch(() => {});
      } catch (e) { /* poster stays */ }
    });
  }
  const onPlay = safe(function () {
    if (ended || gated || phase !== "ready") return;
    try { window.SFX && window.SFX.unlock(); } catch (e) { /* ignore */ }
    sfx("click");
    primeVideos();
    try {
      const RH = window.RH;
      const au = document.getElementById("hero-audio");
      if (au) { try { au.currentTime = 0; } catch (e) { /* ignore */ } } // trailer clock = music clock
      if (RH && RH.startSound && (!RH.soundWanted || RH.soundWanted())) {
        goLandscape();
        const p = RH.startSound(1500);
        // start the picture the moment the music starts so the beats line up
        Promise.race([Promise.resolve(p).catch(() => {}), new Promise((r) => setTimeout(r, 600))]).then(() => { if (!ended) startTrailer(); });
        return;
      }
    } catch (e) { /* ignore */ }
    goLandscape(); // async; does not block the trailer
    startTrailer();
  });
  const onSkip = safe(function () { sfx("click"); end(); });
  const onTap = safe(function () {
    try { window.SFX && window.SFX.unlock(); } catch (e) { /* ignore */ }
    goLandscape().then(() => render());
  });
  const onKey = safe(function (e) {
    if (e.key === "Escape" && !ended) { e.preventDefault(); end(); }
  });
  const onUnlockGesture = function () { try { window.SFX && window.SFX.unlock(); } catch (e) { /* ignore */ } };
  const onChange = safe(function () { render(); });
  const onVis = safe(function () {
    if (phase !== "trailer" || ended) return;
    if (document.hidden) { hiddenPause = true; pauseTrailer(); }
    else { hiddenPause = false; if (!gated) resumeTrailer(); }
  });

  function listenMQ(mq, fn, on) {
    if (on) { mq.addEventListener ? mq.addEventListener("change", fn) : mq.addListener(fn); }
    else { mq.removeEventListener ? mq.removeEventListener("change", fn) : mq.removeListener(fn); }
  }
  function bind(on) {
    const m = on ? "addEventListener" : "removeEventListener";
    [mqPortrait, mqCoarse].forEach((mq) => listenMQ(mq, onChange, on));
    window[m]("resize", onChange);
    window[m]("orientationchange", onChange);
    document[m]("keydown", onKey);
    document[m]("visibilitychange", onVis);
    film[m]("pointerdown", onUnlockGesture);
  }
  function unbind() { try { bind(false); } catch (e) { /* ignore */ } }

  const gateHere = $(".fg-here");
  gateHere.addEventListener("click", safe(function () {
    try { window.SFX && window.SFX.unlock(); } catch (e) { /* ignore */ }
    sideways = true;
    root.classList.add("film-rotate");
    render();
  }));
  playBtn.addEventListener("click", onPlay);
  skipBtn.addEventListener("click", onSkip);
  tapBtn.addEventListener("click", onTap);
  gateSkip.addEventListener("click", onSkip);
  bind(true);

  window.FILM = { end: function () { end(); }, replay: function () { location.search = "?film=on"; } };

  try { render(); } catch (e) { end(); }
})();
