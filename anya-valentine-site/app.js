(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ROSE_SRC = "assets/rose.png";
  const ROSE_COUNT = 101;
  const SHOWER_MS = 5200;
  const CHAR_STAGGER_S = 0.145;
  const CHAR_DURATION_MS = 1380;

  const COMPLIMENTS =
    typeof window !== "undefined" && window.ROSE_COMPLIMENTS && window.ROSE_COMPLIMENTS.length
      ? window.ROSE_COMPLIMENTS
      : ["Нежность", "Свет", "Тепло", "Радость"];

  /** @type {number | null} */
  let heartbeatTimer = null;

  const screens = Array.from(document.querySelectorAll(".screen"));
  const eggDots = document.querySelectorAll(".egg-dot");
  const eggToast = document.getElementById("egg-toast");

  let eggStep = 0;
  let bouquetBuilt = false;
  /** @type {AudioContext | null} */
  let audioCtx = null;

  function getAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    return audioCtx;
  }

  function unlockAudio() {
    const ctx = getAudio();
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  document.body.addEventListener(
    "pointerdown",
    () => {
      unlockAudio();
    },
    { once: true }
  );

  function stopHeartbeat() {
    if (heartbeatTimer !== null) {
      window.clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  /** Тихое сердцебиение (lub–dub), повторяется на титрах */
  function startHeartbeat() {
    stopHeartbeat();
    const ctx = getAudio();
    if (!ctx || prefersReducedMotion) return;
    const beat = () => {
      try {
        if (ctx.state === "suspended") ctx.resume();
        playHeartbeatLubDub(ctx);
      } catch (_) {
        /* ignore */
      }
    };
    beat();
    heartbeatTimer = window.setInterval(beat, 880 + Math.round(Math.random() * 120));
  }

  function playHeartbeatLubDub(ctx) {
    const t = ctx.currentTime;

    function oneHit(offset, freqStart, dur) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      const g = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 200;
      osc.frequency.setValueAtTime(freqStart, t + offset);
      osc.frequency.exponentialRampToValueAtTime(freqStart * 0.52, t + offset + dur * 0.88);
      g.gain.setValueAtTime(0, t + offset);
      g.gain.linearRampToValueAtTime(0.09, t + offset + 0.016);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + dur + 0.03);
    }

    oneHit(0, 56, 0.12);
    oneHit(0.17, 48, 0.13);
  }

  function playRosePing() {
    const ctx = getAudio();
    if (!ctx) return;
    try {
      if (ctx.state === "suspended") ctx.resume();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, t);
      osc.frequency.exponentialRampToValueAtTime(784, t + 0.12);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    } catch (_) {
      /* ignore */
    }
  }

  /** Короткий «щелчок» при фиксации буквы */
  function playSoftClick() {
    if (prefersReducedMotion) return;
    const ctx = getAudio();
    if (!ctx) return;
    try {
      if (ctx.state === "suspended") ctx.resume();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 600;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1650, t);
      osc.frequency.exponentialRampToValueAtTime(380, t + 0.045);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    } catch (_) {
      /* ignore */
    }
  }

  function wrapChars(container, text, indexStart) {
    container.textContent = "";
    let idx = indexStart;
    for (const ch of text) {
      const span = document.createElement("span");
      span.className = "char";
      span.style.setProperty("--ci", String(idx));
      if (ch === " ") {
        span.classList.add("char--space");
        span.innerHTML = "&nbsp;";
      } else {
        span.textContent = ch;
      }
      container.appendChild(span);
      idx += 1;
    }
    return idx;
  }

  function bindCharLit(container) {
    container.querySelectorAll(".char").forEach((charEl) => {
      charEl.addEventListener(
        "animationend",
        (e) => {
          const name = e.animationName || "";
          if (!name.includes("charAssemble")) return;
          charEl.classList.add("char--lit");
          playSoftClick();
        },
        { once: true }
      );
    });
  }

  function runCharIntro(container, onDone) {
    if (!container) {
      onDone();
      return;
    }
    const chars = container.querySelectorAll(".char");
    const n = chars.length;
    if (n === 0) {
      onDone();
      return;
    }
    bindCharLit(container);
    if (prefersReducedMotion) {
      chars.forEach((c) => c.classList.add("char--lit"));
      onDone();
      return;
    }
    container.classList.add("is-playing");
    const ms = (n - 1) * CHAR_STAGGER_S * 1000 + CHAR_DURATION_MS + 220;
    window.setTimeout(onDone, ms);
  }

  function fillHeroTitle() {
    const el = document.getElementById("hero-title");
    if (!el || el.dataset.filled === "1") return;
    el.dataset.filled = "1";
    el.textContent = "";
    const inner = document.createElement("span");
    inner.className = "title-chars";
    inner.id = "hero-title-chars";
    wrapChars(inner, "Аня", 0);
    el.appendChild(inner);
  }

  function fillLead() {
    const l1 = document.getElementById("lead-line1");
    const l2 = document.getElementById("lead-line2");
    if (!l1 || l1.dataset.filled === "1") return;
    l1.dataset.filled = "1";
    l2.dataset.filled = "1";
    let idx = 0;
    idx = wrapChars(l1, "Я не успел тебе кое-что подарить,", idx);
    wrapChars(l2, "но всё ещё впереди", idx);
  }

  function fillCaptionOnce(section) {
    const cap = section.querySelector("#caption-bouquet");
    if (!cap || cap.dataset.filled === "1") return;
    cap.dataset.filled = "1";
    wrapChars(cap, "Пока что на этом всё", 0);
  }

  function complimentAt(index) {
    return COMPLIMENTS[index % COMPLIMENTS.length];
  }

  function attachRoseInteractions(unit) {
    unit.addEventListener("click", (e) => {
      e.stopPropagation();
      unlockAudio();
      unit.classList.remove("rose-unit--tap");
      void unit.offsetWidth;
      unit.classList.add("rose-unit--tap");
      playRosePing();
      window.setTimeout(() => unit.classList.remove("rose-unit--tap"), 520);
    });
    unit.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        unit.click();
      }
    });
  }

  function createRoseUnit(index) {
    const wrap = document.createElement("div");
    wrap.className = "rose-unit";
    wrap.setAttribute("data-rose-index", String(index));
    wrap.setAttribute("role", "button");
    wrap.setAttribute("tabindex", "0");
    const phrase = complimentAt(index);
    wrap.setAttribute("aria-label", `Роза ${index + 1}: ${phrase}`);

    const face = document.createElement("div");
    face.className = "rose-face";

    const img = document.createElement("img");
    img.className = "rose-img";
    img.src = ROSE_SRC;
    img.alt = "";
    img.draggable = false;
    img.loading = "lazy";
    img.decoding = "async";

    const cap = document.createElement("p");
    cap.className = "rose-compliment";
    cap.textContent = phrase;

    face.appendChild(img);
    wrap.appendChild(face);
    wrap.appendChild(cap);
    attachRoseInteractions(wrap);
    return wrap;
  }

  function rosePositions101(w, h) {
    const cx = w / 2;
    const cy = h * 0.45;
    const scaleR = Math.min(w, h) * 0.46;
    const out = [];

    for (let i = 0; i < ROSE_COUNT; i++) {
      const t = (i + 0.65) / ROSE_COUNT;
      const r = Math.sqrt(t) * scaleR;
      const theta = i * 2.39996322972865332;
      const jitter = (Math.random() - 0.5) * 5;
      const tx = cx + r * Math.cos(theta) * 0.96 + jitter - cx;
      const ty = cy + r * Math.sin(theta) * 0.9 + jitter - cy;
      const depth = 1 - Math.sqrt(t) * 0.85;
      const sc0 = 0.14 + (1 - depth) * 0.1;
      const sc1 = 0.48 + depth * 0.52;
      out.push({ tx, ty, sc0, sc1 });
    }
    return out;
  }

  function runPetalShower(container, done) {
    if (!container) {
      done();
      return;
    }
    container.innerHTML = "";
    container.classList.remove("petal-shower--fade");
    const N = prefersReducedMotion ? 0 : 88;
    for (let i = 0; i < N; i++) {
      const p = document.createElement("div");
      p.className = "fly-petal";
      const skin = document.createElement("span");
      skin.className = "fly-petal__skin";
      const dur = 5.2 + Math.random() * 2.9;
      const delay = Math.random() * 1.15;
      const durStr = `${dur.toFixed(2)}s`;
      p.style.top = `${6 + Math.random() * 86}%`;
      p.style.animationDuration = durStr;
      p.style.animationDelay = `${delay.toFixed(2)}s`;
      skin.style.animationDuration = durStr;
      skin.style.animationDelay = `${delay.toFixed(2)}s`;
      p.style.setProperty("--rise", `${(Math.random() - 0.5) * 62}px`);
      p.style.setProperty("--zf", `${25 + Math.round(Math.random() * 85)}px`);
      skin.style.setProperty("--ax0", `${(-22 + Math.random() * 14).toFixed(1)}deg`);
      skin.style.setProperty("--axm", `${(95 + Math.random() * 75).toFixed(1)}deg`);
      skin.style.setProperty("--aym", `${(160 + Math.random() * 110).toFixed(1)}deg`);
      skin.style.setProperty("--ax1", `${(220 + Math.random() * 140).toFixed(1)}deg`);
      skin.style.setProperty("--ay1", `${(380 + Math.random() * 220).toFixed(1)}deg`);
      skin.style.setProperty("--az1", `${(300 + Math.random() * 420).toFixed(1)}deg`);
      p.appendChild(skin);
      container.appendChild(p);
    }
    window.setTimeout(() => {
      container.classList.add("petal-shower--fade");
      window.setTimeout(done, prefersReducedMotion ? 0 : 950);
    }, prefersReducedMotion ? 0 : SHOWER_MS);
  }

  function showScreen(id) {
    const num = String(id);
    if (num !== "4") stopHeartbeat();
    document.body.dataset.activeScreen = num;
    screens.forEach((s) => {
      const active = s.dataset.screen === num;
      s.classList.toggle("active", active);
      if (!active) return;
      initScreenContent(s);
    });
    syncEggHints();

    if (num === "4" && !prefersReducedMotion) {
      const s4 = document.querySelector('.screen[data-screen="4"]');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => playCreditsOnce(s4));
      });
    }
    if (num === "4" && prefersReducedMotion) {
      stopHeartbeat();
    }
  }

  function initScreenContent(section) {
    const n = section.dataset.screen;

    section.querySelectorAll(".reveal, .reveal-delay, .reveal--after-bouquet").forEach((el) => {
      el.classList.remove("visible");
    });

    if (n === "1") {
      fillHeroTitle();
      const inner = document.getElementById("hero-title-chars");
      const btn = section.querySelector(".btn-next--hero");
      if (btn) btn.disabled = true;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (inner) {
            runCharIntro(inner, () => {
              if (btn) btn.disabled = false;
            });
          }
        });
      });
    }

    if (n === "2") {
      fillLead();
      const wrap = section.querySelector(".screen__content");
      const btn = section.querySelector(".btn-next--lead");
      if (btn) btn.disabled = true;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const l1 = document.getElementById("lead-line1");
          const l2 = document.getElementById("lead-line2");
          if (!l1 || !l2) return;
          bindCharLit(l1);
          bindCharLit(l2);
          l1.classList.add("is-playing");
          l2.classList.add("is-playing");
          const n1 = l1.querySelectorAll(".char").length;
          const n2 = l2.querySelectorAll(".char").length;
          const totalMs =
            (n1 + n2 - 1) * CHAR_STAGGER_S * 1000 + CHAR_DURATION_MS + 280;
          window.setTimeout(() => {
            if (btn) btn.disabled = false;
          }, prefersReducedMotion ? 0 : totalMs);
        });
      });
    }

    if (n === "3") {
      const wrap = section.querySelector("#bouquet-wrap");
      const shower = section.querySelector("#petal-shower");
      const root = section.querySelector("#bouquet-root");

      if (prefersReducedMotion) {
        if (wrap) wrap.classList.add("is-revealed");
        if (shower) shower.classList.add("petal-shower--fade");
        if (!bouquetBuilt) buildBouquetInstant(section);
        else {
          fillCaptionOnce(section);
          showBouquetCaption(section);
        }
      } else if (!bouquetBuilt && root && root.dataset.done !== "1") {
        if (wrap) wrap.classList.remove("is-revealed");
        runPetalShower(shower, () => {
          if (wrap) wrap.classList.add("is-revealed");
          requestAnimationFrame(() => {
            requestAnimationFrame(() => buildBouquet(section));
          });
        });
      } else {
        if (wrap) wrap.classList.add("is-revealed");
        fillCaptionOnce(section);
        showBouquetCaption(section);
      }
    }

    if (n === "4" && prefersReducedMotion) {
      const track = section.querySelector("#credits-track");
      if (track) {
        track.getAnimations().forEach((a) => a.cancel());
        track.style.transform = "";
      }
    }
  }

  function showBouquetCaption(section) {
    fillCaptionOnce(section);
    const cap = section.querySelector("#caption-bouquet");
    const btn = section.querySelector("button.reveal--after-bouquet");
    if (cap) cap.classList.add("visible");
    requestAnimationFrame(() => {
      runCharIntro(cap, () => {
        if (btn) btn.classList.add("visible");
      });
    });
  }

  function playCreditsOnce(section) {
    if (!section) return;
    stopHeartbeat();
    const scrollBox = section.querySelector(".credits-scroll");
    const track = section.querySelector("#credits-track");
    const inner = section.querySelector(".credits-inner");
    if (!scrollBox || !track || !inner) return;

    track.getAnimations().forEach((a) => a.cancel());
    track.style.transform = "";

    requestAnimationFrame(() => {
      const startY = scrollBox.clientHeight;
      const endY = -inner.offsetHeight;
      const distance = startY - endY;
      const pxPerSec = 48;
      const durationMs = Math.min(
        Math.max((distance / pxPerSec) * 1000, 28000),
        92000
      );

      unlockAudio();
      startHeartbeat();

      const anim = track.animate(
        [
          { transform: `translateY(${startY}px)` },
          { transform: `translateY(${endY}px)` },
        ],
        {
          duration: durationMs,
          easing: "linear",
          fill: "forwards",
        }
      );
      anim.onfinish = () => stopHeartbeat();
      anim.oncancel = () => stopHeartbeat();
    });
  }

  function buildBouquet(section) {
    const root = section.querySelector("#bouquet-root");
    if (!root || root.dataset.done === "1") return;
    root.innerHTML = "";
    root.dataset.done = "1";

    const rect = root.getBoundingClientRect();
    const w = rect.width || 520;
    const h = rect.height || 520;
    const placements = rosePositions101(w, h);

    const maxDur = 5.2;
    const stagger = 0.017;

    placements.forEach((pos, i) => {
      const el = createRoseUnit(i);
      const rw = 26 + Math.random() * 10;
      el.style.setProperty("--rw", `${rw}px`);

      const angle = Math.random() * Math.PI * 2;
      const dist = Math.max(w, h) * (0.5 + Math.random() * 0.52);
      const sx = Math.cos(angle) * dist;
      const sy = Math.sin(angle) * dist;

      el.style.setProperty("--sx", `${sx}px`);
      el.style.setProperty("--sy", `${sy}px`);
      el.style.setProperty("--ex", `${pos.tx}px`);
      el.style.setProperty("--ey", `${pos.ty}px`);
      el.style.setProperty("--sc0", String(pos.sc0));
      el.style.setProperty("--sc1", String(pos.sc1));
      el.style.setProperty("--r0", `${Math.random() * 360}deg`);
      el.style.setProperty("--r1", `${pos.tx * 0.05 + pos.ty * 0.035 + Math.random() * 22}deg`);
      el.style.setProperty("--dur", `${2.85 + Math.random() * (maxDur - 2.85)}s`);
      el.style.setProperty("--delay", `${i * stagger}s`);

      root.appendChild(el);
      requestAnimationFrame(() => {
        el.classList.add("is-flight");
      });
    });

    const totalMs = (ROSE_COUNT * stagger + maxDur) * 1000 + 700;
    window.setTimeout(() => {
      bouquetBuilt = true;
      showBouquetCaption(section);
    }, prefersReducedMotion ? 0 : totalMs);
  }

  function buildBouquetInstant(section) {
    const root = section.querySelector("#bouquet-root");
    if (!root || root.dataset.done === "1") return;
    root.dataset.done = "1";
    bouquetBuilt = true;
    root.innerHTML = "";

    const rect = root.getBoundingClientRect();
    const w = rect.width || 520;
    const h = rect.height || 520;
    const placements = rosePositions101(w, h);

    placements.forEach((pos, i) => {
      const el = createRoseUnit(i);
      const rw = 28 + (i % 6);
      el.style.setProperty("--rw", `${rw}px`);
      el.style.setProperty("--ex", `${pos.tx}px`);
      el.style.setProperty("--ey", `${pos.ty}px`);
      el.style.setProperty("--r1", `${i * 2.2}deg`);
      el.style.setProperty("--sc1", String(pos.sc1));
      el.style.opacity = "1";
      el.style.transform = `translate(${pos.tx}px, ${pos.ty}px) rotate(${i * 2.2}deg) scale(${pos.sc1})`;
      root.appendChild(el);
    });
    fillCaptionOnce(section);
    showBouquetCaption(section);
  }

  function syncEggHints() {
    eggDots.forEach((dot) => {
      dot.classList.add("is-active");
    });
  }

  function showEggMessage(text) {
    if (!eggToast) return;
    eggToast.textContent = text;
    eggToast.hidden = false;
    eggToast.classList.add("show");
    window.clearTimeout(showEggMessage._t);
    showEggMessage._t = window.setTimeout(() => {
      eggToast.classList.remove("show");
      window.setTimeout(() => {
        eggToast.hidden = true;
      }, 500);
    }, 3200);
  }

  eggDots.forEach((dot) => {
    dot.addEventListener("click", () => {
      unlockAudio();
      const step = parseInt(dot.dataset.egg, 10);
      if (step !== eggStep) {
        eggStep = 0;
        showEggMessage("Почти… начни с первой искры — «А».");
        return;
      }
      eggStep += 1;
      if (eggStep === 3) {
        eggStep = 0;
        showEggMessage("Получилось имя — «Аня». Ты всё собрала. С любовью 💕");
      } else {
        showEggMessage(`Дальше — ${eggStep === 1 ? "«н»" : "«я»"}.`);
      }
    });
  });

  document.querySelectorAll(".btn-next[data-next]").forEach((btn) => {
    btn.addEventListener("click", () => {
      unlockAudio();
      if (btn.disabled) return;
      const next = btn.getAttribute("data-next");
      if (next) showScreen(next);
    });
  });

  showScreen("1");
  syncEggHints();
})();
