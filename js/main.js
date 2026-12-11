(() => {
  "use strict";

  const nav = document.querySelector(".site-nav");
  const menu = nav.querySelector(".menu-toggle");
  const navLinks = Array.from(nav.querySelectorAll('.nav-links a[href^="#"]'));
  const sections = navLinks.map((link) => document.querySelector(link.hash));
  const compactNav = matchMedia("(max-width: 820px)");

  document.querySelector("[data-year]").textContent = new Date().getFullYear();
  menu.hidden = false;
  nav.dataset.ready = "";

  function setMenu(open) {
    nav.toggleAttribute("data-menu-open", open);
    menu.setAttribute("aria-expanded", String(open));
  }

  menu.addEventListener("click", () => setMenu(!nav.hasAttribute("data-menu-open")));

  navLinks.forEach((link, index) => {
    link.addEventListener("click", () => {
      if (!nav.hasAttribute("data-menu-open")) return;

      setMenu(false);
      sections[index].focus({ preventScroll: true });
    });
  });

  compactNav.addEventListener("change", () => setMenu(false));
  document.addEventListener("pointerdown", (event) => {
    if (nav.hasAttribute("data-menu-open") && !nav.contains(event.target)) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !nav.hasAttribute("data-menu-open")) return;

    event.preventDefault();
    setMenu(false);
    menu.focus();
  });

  let activeIndex = -1;
  let navFrame = null;

  function updateActiveSection() {
    navFrame = null;
    const marker = nav.offsetHeight + Math.min(window.innerHeight * 0.2, 140);
    let nextIndex = -1;

    for (const [index, section] of sections.entries()) {
      if (section.getBoundingClientRect().top > marker) break;
      nextIndex = index;
    }

    if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      const fragmentIndex = navLinks.findIndex((link) => link.hash === window.location.hash);
      const fragmentBounds = sections[fragmentIndex]?.getBoundingClientRect();
      const fragmentVisible = fragmentBounds
        && fragmentBounds.top < window.innerHeight
        && fragmentBounds.bottom > nav.offsetHeight;
      nextIndex = fragmentVisible ? fragmentIndex : sections.length - 1;
    }

    if (nextIndex === activeIndex) return;

    navLinks[activeIndex]?.removeAttribute("aria-current");
    navLinks[nextIndex]?.setAttribute("aria-current", "location");
    activeIndex = nextIndex;
  }

  function scheduleNavUpdate() {
    if (navFrame === null) navFrame = requestAnimationFrame(updateActiveSection);
  }

  window.addEventListener("scroll", scheduleNavUpdate, { passive: true });
  window.addEventListener("resize", scheduleNavUpdate, { passive: true });
  window.addEventListener("hashchange", scheduleNavUpdate);
  window.addEventListener("pageshow", scheduleNavUpdate);
  updateActiveSection();

  if ("IntersectionObserver" in window) {
    const reveal = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;

        entry.target.classList.add("reveal-in");
        observer.unobserve(entry.target);
      }
    }, {
      rootMargin: "0px 0px -20px",
      threshold: 0.12
    });

    document.querySelectorAll("[data-reveal]").forEach((item) => reveal.observe(item));
  }

  const projects = document.querySelector(".project-grid");
  const dialog = document.querySelector("#project-dialog");
  const dialogTitle = dialog.querySelector("#project-dialog-title");
  const dialogPlatform = dialog.querySelector("[data-dialog-platform]");
  const dialogArtwork = dialog.querySelector("[data-dialog-art]");
  const dialogDetails = dialog.querySelector("[data-dialog-details]");
  const dialogStack = dialog.querySelector("[data-dialog-stack]");
  const closeButton = dialog.querySelector(".dialog-close");
  const triggers = new Map(Array.from(projects.querySelectorAll("[data-project]"), (button) => [
    "#project/" + button.dataset.project, button
  ]));
  let opener;
  let renderedRoute;
  let backdropPressed = false;

  function syncProject() {
    const route = location.hash;
    const trigger = triggers.get(route);
    if (!trigger) {
      renderedRoute = undefined;
      if (dialog.open) dialog.close();
      return;
    }
    if (renderedRoute === route && dialog.open) return;
    renderedRoute = route;
    setMenu(false);
    opener = trigger;
    const card = trigger.closest(".project-card");
    const details = document.getElementById(trigger.dataset.project + "-detail");
    const preview = document.getElementById(trigger.dataset.project + "-preview");
    const technologies = card.querySelector('.tech-list[aria-label="Technologies"]');

    dialogTitle.textContent = card.querySelector("h3").textContent;
    dialogPlatform.textContent = card.dataset.platform;
    const artwork = preview?.content || card.querySelector(".project-art");
    dialogArtwork.classList.toggle("detail-art--preview", Boolean(preview));
    dialogArtwork.replaceChildren(artwork.cloneNode(true));
    dialogDetails.replaceChildren(details.content.cloneNode(true));
    dialogStack.replaceChildren();
    dialogStack.hidden = !technologies;

    if (technologies) {
      const heading = document.createElement("h3");
      heading.textContent = "Technologies";
      dialogStack.append(heading, technologies.cloneNode(true));
    }

    document.body.classList.add("has-dialog");
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    closeButton.focus({ preventScroll: true });
  }

  projects.addEventListener("click", (event) => {
    const trigger = event.target.closest(".project-card")?.querySelector("[data-project]");
    if (!trigger || dialog.open) return;
    history.pushState({ projectOpenedFromPage: true }, "", "#project/" + trigger.dataset.project);
    syncProject();
  });

  window.addEventListener("hashchange", syncProject);
  window.addEventListener("popstate", syncProject);
  syncProject();

  function dismissProject() {
    if (history.state?.projectOpenedFromPage) {
      history.back();
    } else {
      history.replaceState(null, "", "#work");
      syncProject();
    }
  }

  closeButton.addEventListener("click", dismissProject);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    dismissProject();
  });
  dialog.addEventListener("pointerdown", (event) => {
    backdropPressed = event.target === dialog;
  });
  dialog.addEventListener("click", (event) => {
    if (backdropPressed && event.target === dialog) dismissProject();
    backdropPressed = false;
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    document.body.classList.remove("has-dialog");
    opener?.focus({ preventScroll: true });
  });

  const spotlight = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");

  for (const card of document.querySelectorAll(".project-card")) {
    let frameId = null;
    let clientX = 0;
    let clientY = 0;

    function followPointer(event) {
      if (event.pointerType !== "mouse" || !spotlight.matches) return;

      clientX = event.clientX;
      clientY = event.clientY;
      if (frameId !== null) return;

      frameId = requestAnimationFrame(() => {
        frameId = null;
        const bounds = card.getBoundingClientRect();
        card.style.setProperty("--spot-x", `${clientX - bounds.left}px`);
        card.style.setProperty("--spot-y", `${clientY - bounds.top}px`);
        card.classList.add("has-spotlight");
      });
    }

    function clearSpotlight() {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
      card.classList.remove("has-spotlight");
    }

    card.addEventListener("pointerenter", followPointer);
    card.addEventListener("pointermove", followPointer, { passive: true });
    card.addEventListener("pointerleave", clearSpotlight);
  }
})();
