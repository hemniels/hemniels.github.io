/* =========================================================
   Niels Hempelmann – Portfolio (v4: Warm Professional UI)
   Leichtgewichtiges Vanilla-JS ohne Abhängigkeiten.
   - Header/Zustand + Scroll-Top in einem rAF-gedrosselten
     Scroll-Handler (statt zwei separaten Listenern)
   - Robustes Projekte-Dropdown: keine Hover-Lücke, öffnet
     per Maus (:hover), Tastatur (:focus-within) und Touch
     (erster Tipp öffnet, zweiter navigiert)
   - Scrollspy, Reveal-Animationen, Footer-Jahr
   ========================================================= */
(function () {
  "use strict";

  /* ---------- Header-Zustand + Scroll-Top (ein Handler, rAF) ---------- */
  const header = document.getElementById("header");
  const scrollTop = document.getElementById("scroll-top");
  let scrollTicking = false;

  function applyScrollState() {
    scrollTicking = false;
    const y = window.scrollY;
    if (header) header.classList.toggle("scrolled", y > 24);
    if (scrollTop) scrollTop.classList.toggle("show", y > 520);
  }
  window.addEventListener("scroll", () => {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(applyScrollState);
    }
  }, { passive: true });
  applyScrollState();

  /* ---------- Mobile Navigation ---------- */
  const toggle = document.querySelector(".nav-toggle");
  const navmenu = document.getElementById("navmenu");

  if (toggle && navmenu) {
    const closeNav = () => {
      navmenu.classList.remove("nav-open");
      toggle.setAttribute("aria-expanded", "false");
    };

    toggle.addEventListener("click", () => {
      const open = navmenu.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", String(open));
    });

    // Menü nach Klick auf einen Haupt-/Unterpunkt schließen
    navmenu.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => closeNav());
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeNav();
    });
  }

  /* ---------- Projekte-Dropdown ----------
     Problem bis v3: Das Panel hing mit 8px Abstand unter dem
     Trigger – beim Überfahren der Lücke ging :hover verloren,
     das Menü klappte zu und ließ sich nicht anklicken.
     Neu: Panel sitzt direkt am Trigger (CSS, keine Lücke).
     Zusätzlich: auf Touch-Geräten öffnet der erste Tipp das
     Menü, der zweite navigiert; Klick außerhalb und Escape
     schließen. */
  const TOUCH_NAV = window.matchMedia("(hover: none)");
  const dropdowns = Array.from(document.querySelectorAll(".navmenu .dropdown"));

  const closeAllDropdowns = (except) => {
    dropdowns.forEach((dd) => {
      if (dd !== except) {
        dd.classList.remove("open");
        const t = dd.querySelector(":scope > a");
        if (t) t.setAttribute("aria-expanded", "false");
      }
    });
  };

  dropdowns.forEach((dd) => {
    const trigger = dd.querySelector(":scope > a");
    if (!trigger) return;
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-haspopup", "true");

    trigger.addEventListener("click", (e) => {
      if (!TOUCH_NAV.matches) return; // Maus/Tastatur: Link navigiert normal
      if (!dd.classList.contains("open")) {
        e.preventDefault();          // erster Tipp: nur aufklappen
        closeAllDropdowns(dd);
        dd.classList.add("open");
        trigger.setAttribute("aria-expanded", "true");
      }
      // zweiter Tipp: Navigation wie gewohnt
    });

    dd.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && dd.classList.contains("open")) {
        dd.classList.remove("open");
        trigger.setAttribute("aria-expanded", "false");
        trigger.focus();
      }
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".navmenu .dropdown")) closeAllDropdowns(null);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAllDropdowns(null);
  });
  window.addEventListener("resize", () => closeAllDropdowns(null));

  /* ---------- Scrollspy: aktiven Menüpunkt markieren ---------- */
  const navLinks = Array.from(document.querySelectorAll('.navmenu a[href^="#"]'));
  const sections = navLinks
    .map((a) => document.querySelector(a.getAttribute("href")))
    .filter(Boolean);

  if (sections.length && "IntersectionObserver" in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navLinks.forEach((a) => {
            a.classList.toggle("active", a.getAttribute("href") === "#" + entry.target.id);
          });
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    sections.forEach((s) => spy.observe(s));
  }

  /* ---------- Reveal-Animationen ---------- */
  const revealEls = document.querySelectorAll(".reveal");
  if (revealEls.length) {
    if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("in-view");
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.14, rootMargin: "0px 0px -40px 0px" }
      );
      revealEls.forEach((el) => io.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("in-view"));
    }
  }

  /* ---------- Jahr im Footer ---------- */
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
