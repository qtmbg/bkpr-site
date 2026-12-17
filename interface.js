(() => {
  const themeKey = "bkpr-theme";
  const systemTheme = matchMedia("(prefers-color-scheme: dark)");
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const root = document.documentElement;
  let themeToggle;
  let darkSources = [];
  let preference;

  try {
    const saved = localStorage.getItem(themeKey);
    if (saved === "light" || saved === "dark") preference = saved;
  } catch {
    // The theme stays available when the browser blocks storage.
  }

  function renderTheme() {
    const theme = preference ?? (systemTheme.matches ? "dark" : "light");
    const dark = theme === "dark";
    root.dataset.theme = theme;
    if (themeColor) themeColor.content = dark ? "#0E0E0D" : "#F5F5F2";
    themeToggle?.setAttribute("aria-pressed", String(dark));
    for (const source of darkSources) source.media = dark ? "all" : "not all";
  }

  renderTheme();
  systemTheme.addEventListener("change", () => {
    if (!preference) renderTheme();
  });

  function enableTour(tour) {
    const list = tour.querySelector("[data-tour-list]");
    const reel = tour.querySelector("[data-tour-reel]");
    const dialog = tour.querySelector(".reel-detail");
    const tabs = Array.from(list.querySelectorAll("[data-tour-tab]"));
    const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
    const count = tabs.length;
    const direction = getComputedStyle(tour).direction === "rtl" ? -1 : 1;
    const steps = { ArrowLeft: -direction, ArrowRight: direction, ArrowUp: -1, ArrowDown: 1 };
    const hashIndex = () => tabs.findIndex(tab => tab.hash === location.hash);
    let current = Math.max(0, hashIndex());

    function enlarge() {
      const shot = shots[current].querySelector("picture");
      dialog.querySelector("strong").textContent = panels[current].querySelector("h3").textContent;
      dialog.append(shot.cloneNode(true));
      dialog.showModal();
      dialog.scrollTop = 0;
    }

    dialog.querySelector("button").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => dialog.querySelector("picture")?.remove());

    // The screenshots move around a ring. A frame crossing the seam re-enters
    // at the far edge instead of flying across the selected screen.
    function select(index, focus = false) {
      current = (index + count) % count;
      const half = Math.floor(count / 2);
      tabs.forEach((tab, i) => {
        const active = i === current;
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
        panels[i].hidden = !active;
        const offset = (((i - current + count + half) % count) - half) * direction;
        const shot = shots[i];
        shot.toggleAttribute("data-wrap", Math.abs(Number(shot.dataset.offset) - offset) > half);
        shot.dataset.offset = String(offset);
        shot.style.setProperty("--offset", offset);
        shot.style.setProperty("--depth", Math.abs(offset));
        shot.tabIndex = active ? 0 : -1;
        shot.setAttribute("aria-label", active ? reel.dataset.zoom + " · " + tab.textContent : tab.textContent);
      });
      if (focus || list.contains(document.activeElement)) tabs[current].focus({ preventScroll:true });
    }

    list.setAttribute("role", "tablist");
    const shots = tabs.map((tab, index) => {
      const panel = panels[index];
      tab.id = panel.id + "-tab";
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", panel.id);
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", tab.id);
      tab.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        select(index);
      });
      tab.addEventListener("keydown", event => {
        let next;
        if (steps[event.key]) next = index + steps[event.key];
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = count - 1;
        else if (event.key === " ") next = index;
        else return;
        event.preventDefault();
        select(next, true);
      });
      const shot = document.createElement("button");
      shot.type = "button";
      shot.dataset.tourShot = "";
      shot.append(panel.querySelector("picture"));
      shot.addEventListener("click", () => {
        if (index === current) enlarge();
        else select(index);
      });
      reel.append(shot);
      return shot;
    });
    select(current);
    reel.hidden = false;
    tour.querySelector(".reel-arrows").hidden = false;
    tour.querySelector("[data-tour-prev]").addEventListener("click", () => select(current - 1));
    tour.querySelector("[data-tour-next]").addEventListener("click", () => select(current + 1));
    window.addEventListener("hashchange", () => {
      const index = hashIndex();
      if (index < 0) return;
      select(index);
      tour.scrollIntoView();
    });
    if (hashIndex() >= 0) tour.scrollIntoView({ behavior:"instant" });

    let drag;
    reel.addEventListener("pointerdown", event => {
      if (event.isPrimary && event.button === 0) {
        drag = { id:event.pointerId, x:event.clientX, y:event.clientY };
      }
    });
    reel.addEventListener("pointermove", event => {
      if (event.pointerId !== drag?.id) return;
      const dx = event.clientX - drag.x;
      if (!drag.active) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(event.clientY - drag.y)) return;
        drag.active = true;
        reel.setPointerCapture(event.pointerId);
        reel.dataset.dragging = "";
      }
      const limit = shots[current].offsetWidth;
      reel.style.setProperty("--drag", Math.max(-limit, Math.min(limit, dx)) + "px");
    });
    function release(event) {
      if (event.pointerId !== drag?.id) return;
      const dx = event.clientX - drag.x;
      if (drag.active && event.type === "pointerup" && Math.abs(dx) >= 40) {
        select(current - Math.sign(dx) * direction);
      }
      drag = null;
      delete reel.dataset.dragging;
      reel.style.removeProperty("--drag");
    }
    reel.addEventListener("pointerup", release);
    reel.addEventListener("pointercancel", release);
    reel.addEventListener("lostpointercapture", event => {
      // Touch initially captures the tapped button before the strip takes over.
      if (event.target === reel) release(event);
    });
  }

  function enableSwifts(canvas) {
    const ink = canvas.getContext("2d");
    if (!ink) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const flock = [
      { phase: 0.05, level: 46, span: 1.00 },
      { phase: 0.56, level: 30, span: 0.66 },
      { phase: 1.06, level: 53, span: 0.83 },
      { phase: 1.58, level: 35, span: 0.58 },
      { phase: 2.04, level: 65, span: 0.73 },
      { phase: 2.96, level: 48, span: 0.54 },
    ];
    let inView = false;
    let frame = 0;
    let last = 0;
    let time = 0;
    let color = getComputedStyle(canvas).color;

    // Each wing tapers separately as the bird banks. Short beats give way to a glide.
    function wing(lift, width) {
      ink.save();
      ink.scale(width, 1);
      ink.beginPath();
      ink.moveTo(-0.7, 0);
      ink.bezierCurveTo(2, -3, 5, -3 + lift * 0.6, 11, -4 + lift);
      ink.quadraticCurveTo(5, -1 + lift * 0.7, 0.4, 2.1);
      ink.fill();
      ink.restore();
    }

    function paint() {
      ink.clearRect(0, 0, 180, 100);
      ink.fillStyle = color;
      for (const { phase, level, span } of flock) {
        const angle = phase + time * 0.48 + 0.15 * Math.sin(time * 0.82 + phase);
        const bank = Math.cos(angle);
        const depth = Math.sin(angle);
        const flutter = Math.max(0, Math.cos(time * 1.7 + phase * 3));
        const beat = Math.sin(time * (17 + phase) + level) * flutter * flutter;
        const size = span * (1 + depth * 0.21);
        ink.save();
        ink.translate(90 + 62 * bank, level + 16 * depth + 6 * Math.cos(2 * angle + time * 0.3));
        ink.rotate(bank * 0.48 + 0.1 * Math.cos(phase + time));
        ink.scale(size, size);
        wing(beat * 6 - bank, 1 + bank * 0.25);
        wing(beat * 6 + bank, -1 + bank * 0.25);
        ink.restore();
      }
    }

    function animate(now) {
      if (now - last >= 1000 / 30) {
        time += Math.min(now - last, 75) / 1000;
        last = now;
        paint();
      }
      frame = requestAnimationFrame(animate);
    }

    function syncMotion() {
      cancelAnimationFrame(frame);
      if (!inView || document.hidden) return;
      paint();
      if (still.matches) return;
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }

    new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio, 3);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      ink.setTransform(canvas.width / 180, 0, 0, canvas.height / 100, 0, 0);
      paint();
    }).observe(canvas);
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncMotion();
    }).observe(canvas);
    new MutationObserver(() => {
      color = getComputedStyle(canvas).color;
      paint();
    }).observe(document.documentElement, { attributeFilter: ["data-theme"] });
    still.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncMotion);
  }

  function enableHeader() {
    const header = document.querySelector(".top");
    const locale = header.querySelector(".locale");
    const menu = header.querySelector(".menu");
    const nav = header.querySelector(".main-nav");
    const compact = matchMedia("(max-width: 760px)");

    function setOpen(open) {
      menu.setAttribute("aria-expanded", String(open));
      if (open) locale.open = false;
    }

    menu.hidden = false;
    menu.addEventListener("click", () => {
      const open = menu.getAttribute("aria-expanded") !== "true";
      setOpen(open);
      if (open) nav.querySelector("a").focus({ preventScroll: true });
    });
    document.addEventListener("click", event => {
      if (!locale.contains(event.target)) locale.open = false;
      if (!menu.contains(event.target)) setOpen(false);
    });
    header.addEventListener("focusout", event => {
      if (!header.contains(event.relatedTarget)) {
        locale.open = false;
        setOpen(false);
      }
    });
    header.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      if (locale.open) {
        locale.open = false;
        locale.querySelector("summary").focus();
      } else if (compact.matches) {
        setOpen(false);
        menu.focus();
      }
    });
    compact.addEventListener("change", () => setOpen(false));
  }

  document.addEventListener("DOMContentLoaded", () => {
    enableHeader();
    const swifts = document.querySelector("[data-swifts]");
    if (swifts) enableSwifts(swifts);
    themeToggle = document.querySelector("[data-theme-toggle]");
    darkSources = document.querySelectorAll("picture source[data-theme-source]");
    renderTheme();
    if (themeToggle) {
      themeToggle.hidden = false;
      themeToggle.addEventListener("click", () => {
        preference = root.dataset.theme === "dark" ? "light" : "dark";
        try {
          localStorage.setItem(themeKey, preference);
        } catch {
          // Apply the choice for the current page even without storage.
        }
        const noMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!document.startViewTransition || noMotion) {
          renderTheme();
          return;
        }
        const {x, y, width, height} = themeToggle.getBoundingClientRect();
        const center = (x + width / 2) + "px " + (y + height / 2) + "px";
        const sweep = document.startViewTransition(renderTheme);
        sweep.ready.then(() => root.animate(
          { clipPath: ["circle(0px at " + center + ")", "circle(150vmax at " + center + ")"] },
          { duration: 570, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" }
        )).catch(() => {}); // Browsers can skip a transition when the page is hidden.
      });
    }
    for (const tour of document.querySelectorAll("[data-tour]")) enableTour(tour);
  });
})();
