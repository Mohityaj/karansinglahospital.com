/* Karan Singla Surgical & General Hospital — what the home page does.
   No library. Each part below stands on its own: if one fails, the others still run, and the page stays readable. */
(function () {
  "use strict";

  // ── The hospital's details, in one place. Change them here and every button on the page follows.
  const HOSPITAL = {
    // WhatsApp number: country code then the number, digits only.
    whatsapp: "917087630845",
    // The first message a patient's WhatsApp opens with (they can change it before sending).
    hello: "Hello, I would like to book an appointment at Karan Singla Hospital, Jagraon.",
    helloAbout: (department) => `Hello, I would like to ask about ${department} at Karan Singla Hospital, Jagraon.`,
    // The hospital's own Google Maps link ("Share" on its Maps page). Empty = Maps is searched by name and address.
    map: "",
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const part = (name, run) => { try { run(); } catch (error) { console.error(`[site] ${name}`, error); } };
  const waLink = (text) => `https://wa.me/${HOSPITAL.whatsapp}?text=${encodeURIComponent(text)}`;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── WhatsApp and Maps buttons
  part("links", () => {
    $$("[data-wa]").forEach((a) => {
      a.href = waLink(HOSPITAL.hello);
      a.target = "_blank";
      a.rel = "noopener";
    });
    if (HOSPITAL.map) $$("[data-map]").forEach((a) => { a.href = HOSPITAL.map; });
  });

  // ── The bar at the top: its shadow once the page has moved, the menu on a phone, the section being read
  part("header", () => {
    const top = $(".top");
    const button = $(".top__menu");
    const nav = $("#nav");
    const stuck = () => top.classList.toggle("is-stuck", window.scrollY > 6);
    stuck();
    window.addEventListener("scroll", stuck, { passive: true });

    const isOpen = () => top.classList.contains("is-open");
    const open = (on) => {
      top.classList.toggle("is-open", on);
      button.setAttribute("aria-expanded", String(on));
      $("use", button).setAttribute("href", on ? "#i-close" : "#i-menu");
    };
    button.addEventListener("click", () => open(!isOpen()));
    nav.addEventListener("click", (event) => { if (event.target.closest("a")) open(false); });
    document.addEventListener("click", (event) => { if (isOpen() && !top.contains(event.target)) open(false); });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isOpen()) { open(false); button.focus(); }
    });

    if (!("IntersectionObserver" in window)) return;
    const links = new Map($$("a[href^='#']", nav).map((a) => [a.getAttribute("href").slice(1), a]));
    const watcher = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const link = links.get(entry.target.id);
        if (!link) return;
        link.classList.toggle("is-here", entry.isIntersecting);
        if (entry.isIntersecting) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current");
      });
    }, { rootMargin: "-45% 0px -50% 0px" });   // a thin band across the middle of the screen: one section at a time
    links.forEach((_, id) => { const section = document.getElementById(id); if (section) watcher.observe(section); });
  });

  // ── What we treat: nine departments as tabs, in English or Punjabi
  part("departments", () => {
    const root = $("[data-depts]");
    if (!root) return;
    const section = root.closest("section");
    const tabs = $$("[role=tab]", root);
    const panels = $$("[role=tabpanel]", root);
    const ask = $("[data-wa-dept]", root);
    const englishName = (tab) => $("[data-en]", tab).dataset.en;

    const select = (tab, moveFocus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle("is-on", on);
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach((panel) => panel.classList.toggle("is-on", panel.id === tab.getAttribute("aria-controls")));
      if (ask) ask.href = waLink(HOSPITAL.helloAbout(englishName(tab)));
      if (moveFocus) tab.focus();
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => {
        select(tab);
        // On a phone the answer opens under the nine buttons: if it is out of sight, bring the buttons to the top
        // of the screen so the answer shows beneath them.
        const box = $(".depts__panels", root);
        if (box.getBoundingClientRect().top > window.innerHeight * 0.6) {
          root.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
        }
      });
      tab.addEventListener("keydown", (event) => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        let to = null;
        if (step) to = tabs[(index + step + tabs.length) % tabs.length];
        else if (event.key === "Home") to = tabs[0];
        else if (event.key === "End") to = tabs[tabs.length - 1];
        if (to) { event.preventDefault(); select(to, true); }
      });
    });
    select(tabs.find((t) => t.classList.contains("is-on")) || tabs[0]);

    const buttons = $$(".lang button", section);
    const setLanguage = (to) => {
      $$("[data-en]", section).forEach((el) => {
        el.textContent = el.dataset[to] || el.dataset.en;
        if (to === "pa") el.lang = "pa"; else el.removeAttribute("lang");
      });
      $$("[data-list]", section).forEach((list) => { list.hidden = list.dataset.list !== to; });
      buttons.forEach((b) => {
        const on = b.dataset.lang === to;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", String(on));
      });
      try { localStorage.setItem("ks-language", to); } catch { /* private window: the choice simply is not kept */ }
    };
    buttons.forEach((b) => b.addEventListener("click", () => setLanguage(b.dataset.lang)));
    let kept = null;
    try { kept = localStorage.getItem("ks-language"); } catch { /* nothing kept */ }
    if (kept === "pa") setLanguage("pa");
  });

  // ── "Is my insurer on the panel?": type a name, the list narrows to it
  part("insurers", () => {
    const input = $("#ins-q");
    const list = $("#ins-list");
    const count = $("#ins-count");
    const none = $("#ins-none");
    const more = $("#ins-more");
    if (!input || !list) return;
    // letters and digits only, so "medi assist", "Medi-Assist" and "mediassist" all find the same name
    const plain = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "");
    // each name is a tile: its logo (or initials) and, under it, the name — the search reads and marks the name only
    const items = $$("li", list).map((li) => { const label = $(".tile__name", li) || li; const text = (li.dataset.name || label.textContent).trim(); return { li, label, text, key: plain(text) }; });

    const show = () => {
      const typed = input.value.trim();
      const wanted = plain(typed);
      let found = 0;
      items.forEach((item) => {
        const hit = !wanted || item.key.includes(wanted);
        item.li.hidden = !hit;
        if (hit) found += 1;
        // mark the typed letters where they stand together in the name
        const at = wanted ? item.text.toLowerCase().indexOf(typed.toLowerCase()) : -1;
        item.label.textContent = "";
        if (hit && at >= 0) {
          const mark = document.createElement("mark");
          mark.textContent = item.text.slice(at, at + typed.length);
          item.label.append(item.text.slice(0, at), mark, item.text.slice(at + typed.length));
        } else {
          item.label.textContent = item.text;
        }
      });
      if (!wanted) count.textContent = `${items.length} on the panel`;
      else if (found === 0) count.textContent = `Nothing found for “${typed}”`;
      else count.textContent = `${found} found for “${typed}”`;
      none.hidden = !(wanted && found === 0);
      list.classList.toggle("is-searching", Boolean(wanted));
    };
    input.addEventListener("input", show);
    show();

    // On a phone the list starts with its first ten names; this button opens the rest (the style sheet hides the
    // button on wide screens, where the whole list is already in view).
    if (more) {
      const label = () => { more.textContent = list.classList.contains("is-open") ? "Show fewer" : `Show all ${items.length}`; };
      more.addEventListener("click", () => {
        const open = list.classList.toggle("is-open");
        more.setAttribute("aria-expanded", String(open));
        label();
        if (!open) list.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest" });
      });
      label();
    }
  });

  // ── Each part of the page comes up once, as it is reached
  const reveal = (el) => el.classList.add("is-in");
  try {
    const waiting = $$(".reveal, .ribbon--top");
    if (!("IntersectionObserver" in window)) {
      waiting.forEach(reveal);
    } else {
      // What is already on screen when the page opens is simply there; only what is reached later comes up.
      waiting.forEach((el) => {
        const box = el.getBoundingClientRect();
        if (box.top < window.innerHeight && box.bottom > 0) { el.classList.add("is-now"); reveal(el); }
      });
      const watcher = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          reveal(entry.target);
          watcher.unobserve(entry.target);
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
      waiting.forEach((el) => { if (!el.classList.contains("is-in")) watcher.observe(el); });
    }
  } catch (error) {
    console.error("[site] reveal", error);
    $$(".reveal").forEach(reveal);   // never leave a part of the page hidden
  }

  part("year", () => { $("#year").textContent = String(new Date().getFullYear()); });

  // first.js waits for this: if it never comes (the script did not arrive), the page is opened fully.
  window.siteReady = true;
})();
