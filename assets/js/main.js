/* session start time (used by the inquiry popup) */
try { if (!sessionStorage.getItem("maritorSessionStart")) sessionStorage.setItem("maritorSessionStart", String(Date.now())); } catch (e) {}

(function () {
  "use strict";
  var doc = document.documentElement;
  doc.classList.remove("no-js");

  /* ---------- Header shadow on scroll ---------- */
  var header = document.querySelector(".site-header");
  function onScroll() { if (header) header.classList.toggle("is-scrolled", window.scrollY > 10); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  var toggle = document.querySelector(".nav-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    document.querySelectorAll(".nav__link").forEach(function (a) {
      a.addEventListener("click", function () { document.body.classList.remove("nav-open"); toggle.setAttribute("aria-expanded", "false"); });
    });
  }

  /* ---------- Hero video: two players, slow cross-dissolve at the loop point ---------- */
  var vA = document.getElementById("heroVideo"), vB = document.getElementById("heroVideoB");
  if (vA && vB) {
    var XFADE = 3; // seconds, also --xfade in CSS
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (false) {}
    else {
      var playing = vA, other = vB, fading = false;
      var safe = function (v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); };
      safe(vA);
      var kick = function () { if (playing.paused) safe(playing); };
      ["touchstart","click","scroll"].forEach(function (ev) { window.addEventListener(ev, kick, { once: true, passive: true }); });
      document.addEventListener("visibilitychange", function () { if (!document.hidden) kick(); });
      var restart = function (v) { try { v.currentTime = 0; } catch (e) {} safe(v); };
      var tick = function () {
        var d = playing.duration;
        if (!fading && d && playing.currentTime >= d - XFADE) {
          fading = true;
          restart(other);
          if (playing === vA) { vB.style.opacity = "1"; }        // B fades in over A
          else { vB.style.opacity = "0"; }                        // B fades out, A plays below
          var done = playing;
          setTimeout(function () {
            done.pause(); try { done.currentTime = 0; } catch (e) {}
            playing = other; other = done; fading = false;
          }, XFADE * 1000 + 200);
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      // safety net: if a player ends without a handoff (e.g. background tab), just restart it
      [vA, vB].forEach(function (v) {
        v.addEventListener("ended", function () { if (v === playing && !fading) restart(v); });
      });
    }
  }

  /* ---------- Reveal on scroll ---------- */
  var items = document.querySelectorAll(".reveal, .reveal-img");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    items.forEach(function (el, i) { el.style.transitionDelay = (i % 4) * 90 + "ms"; io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- Year ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- Contact form ---------- */
  var form = document.getElementById("contactForm");
  if (!form) return;

  var ts = document.getElementById("f-ts");
  if (ts) ts.value = String(Date.now());

  // Preselect service from ?service=...
  var q = new URLSearchParams(location.search).get("service");
  var select = form.querySelector("#f-service");
  if (q && select && select.querySelector('option[value="' + q + '"]')) select.value = q;

  var status = form.querySelector(".form-status");
  var button = form.querySelector('button[type="submit"]');

  var rules = {
    name: function (v) { return v.trim().length >= 2; },
    phone: function (v) { var d = v.replace(/\D/g, ""); return /^[+\d\s().-]{6,30}$/.test(v.trim()) && d.length >= 6 && d.length <= 15; },
    email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); },
    service: function (v) { return v !== ""; },
    message: function (v) { return v.trim().length >= 5; }
  };

  function check(field) {
    var rule = rules[field.name];
    if (!rule) return true;
    var ok = rule(field.value || "");
    field.closest(".field").classList.toggle("is-invalid", !ok);
    field.setAttribute("aria-invalid", ok ? "false" : "true");
    return ok;
  }

  Object.keys(rules).forEach(function (name) {
    var f = form.elements[name];
    if (!f) return;
    f.addEventListener("blur", function () { check(f); });
    f.addEventListener("input", function () { if (f.closest(".field").classList.contains("is-invalid")) check(f); });
  });

  function setStatus(type, msg) {
    status.className = "form-status is-" + type;
    status.textContent = window.MT ? window.MT(msg) : msg;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var firstBad = null;
    Object.keys(rules).forEach(function (name) {
      var f = form.elements[name];
      if (f && !check(f) && !firstBad) firstBad = f;
    });
    if (firstBad) { firstBad.focus(); return; }

    button.disabled = true;
    var label = button.innerHTML;
    button.textContent = window.MT ? window.MT("Sending…") : "Sending…";
    status.className = "form-status";

    fetch(form.action, {
      method: "POST",
      body: new FormData(form),
      headers: { "Accept": "application/json", "X-Requested-With": "fetch" }
    })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (res) {
        if (res && res.ok) {
          form.reset();
          if (ts) ts.value = String(Date.now());
          setStatus("success", "Thank you. Your message has been sent — our Operations Desk will contact you shortly.");
        } else {
          setStatus("error", (res && res.error) || "Sorry, the message could not be sent. Please try again in a moment.");
        }
      })
      .catch(function () { setStatus("error", "Network error. Please check your connection and try again."); })
      .then(function () { button.disabled = false; button.innerHTML = label; });
  });
})();

/* ---------- Home: scroll / swipe past the end goes to About us ---------- */
(function () {
  if (!document.body.classList.contains("page-home")) return;
  var target = "services.html", busy = false, startY = null;
  function atBottom() { return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2; }
  function go() { if (busy) return; busy = true; document.body.style.transition = "opacity .35s"; document.body.style.opacity = "0"; setTimeout(function () { location.href = target; }, 300); }
  window.addEventListener("wheel", function (e) { if (e.deltaY > 30 && atBottom()) go(); }, { passive: true });
  window.addEventListener("keydown", function (e) { if ((e.key === "ArrowDown" || e.key === "PageDown" || e.key === " ") && atBottom()) go(); });
  window.addEventListener("touchstart", function (e) { startY = e.touches[0].clientY; }, { passive: true });
  window.addEventListener("touchend", function (e) {
    if (startY === null) return;
    var dy = startY - e.changedTouches[0].clientY; startY = null;
    if (dy > 70 && atBottom()) go();
  }, { passive: true });
  window.addEventListener("pageshow", function () { busy = false; document.body.style.opacity = ""; });
})();

/* ---------- Inner pages: floating contact button + inquiry popup ---------- */
(function () {
  var body = document.body;
  if (body.classList.contains("page-home")) return;
  var onContact = /contact\.html$/.test(location.pathname);
  var arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  if (onContact) return;

  var modal = document.createElement("div");
  modal.className = "modal"; modal.id = "inquiryModal";
  modal.setAttribute("role", "dialog"); modal.setAttribute("aria-modal", "true"); modal.setAttribute("aria-labelledby", "inqTitle");
  modal.innerHTML =
    '<div class="modal__backdrop" data-close></div>' +
    '<div class="modal__dialog">' +
      '<button class="modal__close" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
      '<div class="modal__top">' +
        '<img src="assets/img/logo-white.svg" alt="Maritor">' +
        '<h2 id="inqTitle">How can we help?</h2>' +
        '<p>Send an inquiry to our Operations Desk.</p>' +
        '<span class="ops-dot">Available 24/7/365</span>' +
      '</div>' +
      '<div class="modal__body">' +
        '<ul class="modal__list">' +
          '<li><a href="contact.html?service=chartering">Chartering Inquiry' + arrow + '</a></li>' +
          '<li><a href="contact.html?service=security">Maritime Security' + arrow + '</a></li>' +
          '<li><a href="contact.html?service=insurance">Marine Insurance' + arrow + '</a></li>' +
          '<li><a href="contact.html?service=general">General Inquiry' + arrow + '</a></li>' +
        '</ul>' +
        '<div class="modal__actions"><a class="btn btn--primary" href="contact.html">Contact us ' + arrow + '</a>' +
        '<button class="modal__later" data-close>Maybe later</button></div>' +
      '</div>' +
    '</div>';
  body.appendChild(modal);

  var fab = document.createElement("button");
  fab.className = "fab"; fab.type = "button";
  fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/></svg><span>Send an inquiry</span>';
  body.appendChild(fab);

  var lastFocus = null;
  function open() {
    lastFocus = document.activeElement;
    modal.classList.add("is-open");
    body.style.overflow = "hidden";
    setTimeout(function () { var c = modal.querySelector(".modal__list a"); if (c) c.focus(); }, 50);
    try { sessionStorage.setItem("maritorPopupSeen", "1"); } catch (e) {}
  }
  function close() {
    modal.classList.remove("is-open");
    body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  modal.addEventListener("click", function (e) { if (e.target.closest("[data-close]")) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && modal.classList.contains("is-open")) close(); });
  fab.addEventListener("click", open);

  setTimeout(function () { fab.classList.add("is-shown"); }, 1200);

  // auto-open once per session after 2 minutes on the site (time counted across pages)
  var seen = false, start = Date.now();
  try {
    seen = sessionStorage.getItem("maritorPopupSeen") === "1";
    start = parseInt(sessionStorage.getItem("maritorSessionStart"), 10) || Date.now();
    sessionStorage.setItem("maritorSessionStart", String(start));
  } catch (e) {}
  if (!seen) {
    var wait = Math.max(0, 120000 - (Date.now() - start));
    setTimeout(function () { if (!modal.classList.contains("is-open")) open(); }, wait);
  }
})();

/* ---------- Language switcher (Google Translate) ---------- */
(function () {
  var box = document.querySelector(".lang");
  if (!box) return;
  var btn = box.querySelector(".lang__btn"), cur = box.querySelector(".lang__current");
  var KEY = "maritorLang";

  function getCookieLang() {
    try { if (localStorage.getItem(KEY) === "ru") return "ru"; } catch (e) {}
    var m = document.cookie.match(/(?:^|;\s*)googtrans=\/[^/]+\/([^;]+)/);
    return m ? decodeURIComponent(m[1]) : "en";
  }
  function label(code) {
    var b = box.querySelector('[data-lang="' + code + '"] .lang__code');
    return b ? b.textContent : "EN";
  }
  function mark(code) {
    cur.textContent = label(code);
    box.querySelectorAll("[data-lang]").forEach(function (el) { el.setAttribute("aria-current", el.dataset.lang === code ? "true" : "false"); });
    document.documentElement.setAttribute("lang", code === "zh-CN" ? "zh" : code);
    document.documentElement.setAttribute("dir", code === "ar" ? "rtl" : "ltr");
  }
  function setCookie(val) {
    var host = location.hostname, parts = host.split("."), base = parts.length > 1 ? "." + parts.slice(-2).join(".") : host;
    var exp = val ? "" : "; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = "googtrans=" + (val || "") + "; path=/" + exp;
    document.cookie = "googtrans=" + (val || "") + "; path=/; domain=" + base + exp;
  }
  function apply(code) {
    try { localStorage.setItem(KEY, code); } catch (e) {}
    if (code === "en" || code === "ru") { setCookie(""); location.reload(); return; }
    setCookie("/en/" + code);
    var combo = document.querySelector(".goog-te-combo");
    if (combo) { combo.value = code; combo.dispatchEvent(new Event("change")); mark(code); }
    else { location.reload(); }
  }

  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    var open = box.classList.toggle("is-open");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  document.addEventListener("click", function () { box.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") box.classList.remove("is-open"); });
  box.querySelectorAll("[data-lang]").forEach(function (el) {
    el.addEventListener("click", function () { box.classList.remove("is-open"); apply(el.dataset.lang); });
  });

  mark(getCookieLang());

  // Load Google Translate only when needed (a language other than English is active),
  // or lazily after first interaction with the switcher.
  var loaded = false;
  window.gtInit = function () {
    /* global google */
    new google.translate.TranslateElement({ pageLanguage: "en", includedLanguages: "uk,ru,en", autoDisplay: false }, "gt_el");
  };
  function load() {
    if (loaded) return; loaded = true;
    var s = document.createElement("script");
    s.src = "https://translate.google.com/translate_a/element.js?cb=gtInit";
    s.async = true;
    document.body.appendChild(s);
  }
  if (getCookieLang() !== "en" && getCookieLang() !== "ru") load();
  if (getCookieLang() === "ru" && window.ruApply) window.ruApply();
  btn.addEventListener("click", load, { once: true });
})();
