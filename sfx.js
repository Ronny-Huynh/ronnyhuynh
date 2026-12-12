/* Ronny Huynh — sfx.js
   1) window.SFX: synthesized Web Audio sound effects (no files, no network)
   2) Cinematic overlays inside #fx: grain, vignette, letterbox, light leak, timecode HUD
   3) Scroll choreography: scene changes, title slates, stat riser, hover/click cues */
(() => {
  "use strict";

  const root = document.documentElement;
  const NAMES = ["whoosh", "tick", "clack", "boom", "shutter", "riser", "flash", "click"];

  /* ================= 1) SFX engine ================= */
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let unlocked = false;
  const lastPlay = Object.create(null);
  const THROTTLE = 120;

  function soundWanted() {
    try { return !window.RH || typeof window.RH.soundWanted !== "function" || !!window.RH.soundWanted(); }
    catch (e) { return true; }
  }

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(comp);
    comp.connect(ctx.destination);
    // 2s of white noise, shared by every noise-based sound
    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  function unlock() {
    try {
      if (!ctx && !build()) return;
      if (ctx.state === "suspended") {
        const p = ctx.resume();
        if (p && p.then) p.then(() => { unlocked = ctx.state === "running"; }, () => {});
      }
      unlocked = true;
    } catch (e) { /* never throw */ }
  }

  function enabled() {
    return !!(unlocked && ctx && ctx.state !== "closed" && soundWanted());
  }

  // --- building blocks ---
  function env(gainNode, t, peak, attack, decay) {
    const g = gainNode.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }
  function noise(t, dur, out) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const off = Math.random() * 1.5;
    src.connect(out);
    src.start(t, off);
    src.stop(t + dur + 0.05);
    return src;
  }
  function filter(type, freq, q) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    if (q != null) f.Q.value = q;
    return f;
  }
  function gain(out, v) {
    const g = ctx.createGain();
    g.gain.value = v == null ? 0.0001 : v;
    g.connect(out);
    return g;
  }
  function osc(type, freq, t, dur, out) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  // --- sounds: each receives (t, out) where out is a per-call gain into master ---
  const SOUNDS = {
    whoosh(t, out) {
      const dur = 0.45;
      const g = gain(out);
      const bp = filter("bandpass", 300, 1.2);
      bp.connect(g);
      bp.frequency.setValueAtTime(260, t);
      bp.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.55);
      bp.frequency.exponentialRampToValueAtTime(700, t + dur);
      const g0 = g.gain;
      g0.setValueAtTime(0.0001, t);
      g0.exponentialRampToValueAtTime(0.55, t + dur * 0.5);
      g0.exponentialRampToValueAtTime(0.0001, t + dur);
      noise(t, dur, bp);
    },
    tick(t, out) {
      const g = gain(out);
      const hp = filter("highpass", 1200);
      hp.connect(g);
      env(g, t, 0.35, 0.001, 0.035);
      osc("square", 1800, t, 0.05, hp);
    },
    clack(t, out) {
      // wooden slate: sharp noise burst + short 180Hz body
      const gn = gain(out);
      const bp = filter("bandpass", 2400, 0.9);
      bp.connect(gn);
      env(gn, t, 0.9, 0.001, 0.07);
      noise(t, 0.1, bp);
      const gb = gain(out);
      env(gb, t, 0.7, 0.002, 0.14);
      const o = osc("triangle", 180, t, 0.18, gb);
      o.frequency.exponentialRampToValueAtTime(120, t + 0.15);
    },
    boom(t, out) {
      const gs = gain(out);
      env(gs, t, 0.95, 0.01, 1.15);
      const o = osc("sine", 55, t, 1.2, gs);
      o.frequency.setValueAtTime(90, t);
      o.frequency.exponentialRampToValueAtTime(38, t + 1.1);
      const gn = gain(out);
      const lp = filter("lowpass", 900);
      lp.connect(gn);
      lp.frequency.exponentialRampToValueAtTime(120, t + 1);
      env(gn, t, 0.4, 0.005, 0.9);
      noise(t, 1.2, lp);
    },
    shutter(t, out) {
      // two quick filtered clicks (curtain open / close)
      [0, 0.075].forEach((dt, i) => {
        const g = gain(out);
        const bp = filter("bandpass", i ? 3200 : 4200, 1.4);
        bp.connect(g);
        env(g, t + dt, i ? 0.5 : 0.7, 0.001, 0.04);
        noise(t + dt, 0.06, bp);
      });
    },
    riser(t, out) {
      const dur = 0.8;
      const g = gain(out);
      const bp = filter("bandpass", 400, 2.5);
      bp.connect(g);
      bp.frequency.setValueAtTime(400, t);
      bp.frequency.exponentialRampToValueAtTime(5200, t + dur);
      const g0 = g.gain;
      g0.setValueAtTime(0.0001, t);
      g0.exponentialRampToValueAtTime(0.45, t + dur * 0.92);
      g0.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);
      noise(t, dur + 0.1, bp);
    },
    flash(t, out) {
      const g = gain(out);
      const hp = filter("highpass", 5000);
      hp.connect(g);
      env(g, t, 0.5, 0.002, 0.12);
      noise(t, 0.15, hp);
    },
    click(t, out) {
      const g = gain(out);
      const bp = filter("bandpass", 2600, 2);
      bp.connect(g);
      env(g, t, 0.35, 0.001, 0.025);
      noise(t, 0.04, bp);
      const g2 = gain(out);
      env(g2, t, 0.18, 0.001, 0.04);
      osc("sine", 900, t, 0.05, g2);
    },
  };

  function play(name, opts) {
    try {
      if (!enabled() || !SOUNDS[name]) return;
      if (ctx.state === "suspended") { const p = ctx.resume(); p && p.catch && p.catch(() => {}); }
      const now = performance.now();
      if (lastPlay[name] && now - lastPlay[name] < THROTTLE) return;
      lastPlay[name] = now;
      const vol = opts && typeof opts.volume === "number" ? Math.max(0, Math.min(1.5, opts.volume)) : 1;
      if (vol <= 0) return;
      const out = ctx.createGain();
      out.gain.value = vol;
      out.connect(master);
      const t = ctx.currentTime + 0.005;
      SOUNDS[name](t, out);
      setTimeout(() => { try { out.disconnect(); } catch (e) {} }, 2000);
    } catch (e) { /* never throw */ }
  }

  window.SFX = { unlock, play, enabled, names: NAMES.slice() };

  ["pointerdown", "keydown", "touchend"].forEach((n) =>
    document.addEventListener(n, unlock, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", () => {
    try {
      if (!ctx) return;
      if (document.hidden) { if (ctx.state === "running") ctx.suspend(); }
      else if (unlocked && ctx.state === "suspended") ctx.resume();
    } catch (e) {}
  });

  /* ================= 2) Overlays ================= */
  const fx = document.getElementById("fx");
  const forced = root.hasAttribute("data-force-motion");
  const mqReduce = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  function reduce() {
    if (window.RH && typeof window.RH.reduce === "boolean") return window.RH.reduce;
    return !forced && !!(mqReduce && mqReduce.matches);
  }
  const filmPending = () => root.classList.contains("film-pending");

  let hud = null, hudScene = null, hudTc = null, bars = null, leak = null;

  if (fx) {
    fx.innerHTML =
      '<div class="fx-grain"></div>' +
      '<div class="fx-vignette"></div>' +
      '<div class="fx-bar fx-bar--top"></div>' +
      '<div class="fx-bar fx-bar--bottom"></div>' +
      '<div class="fx-leak"></div>' +
      '<div class="fx-hud"><span class="fx-rec"><i></i>REC</span>' +
      '<span class="fx-scene">SCENE 01</span><span class="fx-sep">·</span>' +
      '<span class="fx-tc">TC 00:00:00:00</span></div>';
    hud = fx.querySelector(".fx-hud");
    hudScene = fx.querySelector(".fx-scene");
    hudTc = fx.querySelector(".fx-tc");
    bars = fx.querySelectorAll(".fx-bar");
    leak = fx.querySelector(".fx-leak");

    // One-time grain texture: 256x256 grayscale noise -> PNG data URI (CSS animates its offset)
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const g = c.getContext("2d");
      const img = g.createImageData(256, 256);
      const px = img.data;
      for (let i = 0; i < px.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        px[i] = px[i + 1] = px[i + 2] = v;
        px[i + 3] = Math.random() < 0.55 ? 0 : 255;
      }
      g.putImageData(img, 0, 0);
      fx.style.setProperty("--fx-noise", 'url("' + c.toDataURL("image/png") + '")');
    } catch (e) { /* CSS keeps the SVG fallback */ }

    document.addEventListener("visibilitychange", () => fx.classList.toggle("is-paused", document.hidden));
  }

  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  // Timecode from scroll: 6px of scroll = 1 frame, 24 frames per second
  let tcQueued = false;
  function renderTc() {
    tcQueued = false;
    if (!hudTc) return;
    const f = Math.max(0, Math.floor((window.scrollY || 0) / 6));
    const ff = f % 24, s = Math.floor(f / 24), ss = s % 60, m = Math.floor(s / 60), mm = m % 60, hh = Math.floor(m / 60);
    hudTc.textContent = "TC " + pad(hh) + ":" + pad(mm) + ":" + pad(ss) + ":" + pad(ff);
  }
  addEventListener("scroll", () => { if (!tcQueued) { tcQueued = true; requestAnimationFrame(renderTc); } }, { passive: true });
  renderTc();

  function restart(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth; // reflow so the animation restarts
    el.classList.add(cls);
  }

  let cutTimer = 0;
  function sceneCut() {
    if (!fx || reduce()) return;
    fx.classList.add("is-cut");
    clearTimeout(cutTimer);
    cutTimer = setTimeout(() => fx.classList.remove("is-cut"), 620);
    restart(leak, "is-on");
  }
  if (leak) leak.addEventListener("animationend", () => leak.classList.remove("is-on"));

  /* ================= 3) Scroll choreography ================= */
  let active = !filmPending();
  document.addEventListener("film:end", () => { active = true; }, { once: true });

  const sections = Array.prototype.slice.call(document.querySelectorAll("main > section"));
  // HUD label = the section's own slate ("PROLOGUE", "TRAILER", "SCENE 01"...), so HUD and slates never drift apart.
  const sceneNames = sections.map((s) => {
    const b = s.querySelector(".slate b");
    return b && b.textContent.trim() ? b.textContent.trim().toUpperCase() : "OPENING";
  });
  let current = -1;
  let lastCut = 0;
  const COOLDOWN = 1100;

  function setScene(i, withFx) {
    if (i === current || i < 0) return;
    const first = current === -1;
    current = i;
    if (hudScene) hudScene.textContent = sceneNames[i];
    if (!withFx || first || !active) return;
    const now = performance.now();
    if (now - lastCut < COOLDOWN) return;
    lastCut = now;
    play("whoosh");
    sceneCut();
  }

  if ("IntersectionObserver" in window && sections.length) {
    // Track each section's visibility; the most visible one (>= 35% of itself, or filling
    // >= 35% of the viewport for tall sections) is the current scene.
    const ratios = new Map();
    const pick = () => {
      let best = -1, bestScore = 0;
      const vh = window.innerHeight || 1;
      sections.forEach((s, i) => {
        const e = ratios.get(s);
        if (!e || !e.isIntersecting) return;
        const cover = e.intersectionRect.height / vh;
        const score = Math.max(e.intersectionRatio, cover);
        if (score >= 0.35 && score > bestScore) { best = i; bestScore = score; }
      });
      return best;
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => ratios.set(e.target, e));
      const i = pick();
      if (i >= 0) setScene(i, true);
    }, { threshold: [0, 0.2, 0.35, 0.5, 0.75, 1] });
    sections.forEach((s) => io.observe(s));

    // Slate clack the first time each title enters (only once the film is done)
    const once = (selector, name, threshold) => {
      const els = document.querySelectorAll(selector);
      if (!els.length) return;
      const pending = new Set();
      const obs = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          if (!active) { pending.add(e.target); return; }
          obs.unobserve(e.target);
          play(name);
        });
      }, { threshold: threshold });
      els.forEach((el) => obs.observe(el));
      // Elements already on screen when the film ends stay observed; re-check them once
      document.addEventListener("film:end", () => {
        pending.forEach((el) => { obs.unobserve(el); obs.observe(el); });
        pending.clear();
      }, { once: true });
    };
    once(".sec-title, .contact-title", "clack", 0.6);
    once(".stat-grid", "riser", 0.4);
  }

  // Shutter on card hover (fine pointers only), throttled 400ms
  const fine = window.matchMedia ? matchMedia("(pointer: fine)") : null;
  let lastShutter = 0;
  document.addEventListener("pointerover", (e) => {
    try {
      if (!active || !fine || !fine.matches) return;
      const btn = e.target && e.target.closest && e.target.closest(".card-btn");
      if (!btn || (e.relatedTarget && btn.contains(e.relatedTarget))) return;
      const now = performance.now();
      if (now - lastShutter < 400) return;
      lastShutter = now;
      play("shutter", { volume: 0.5 });
    } catch (err) {}
  }, { passive: true });

  // UI click on buttons and links
  document.addEventListener("click", (e) => {
    try {
      const el = e.target && e.target.closest && e.target.closest('a, button, [role="button"], summary');
      if (el) play("click");
    } catch (err) {}
  }, { passive: true });
})();
