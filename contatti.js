(() => {
  "use strict";
  const open = document.getElementById("apri-modulo");
  const area = document.getElementById("modulo");
  const link = document.getElementById("link-modulo");
  if (!open || !area || !link) return;
  const narrow = window.matchMedia("(max-width: 640px)");
  function layout() {
    // Keep an active form available if the phone rotates or the window shrinks.
    const externalOnly = narrow.matches && !area.firstElementChild;
    open.hidden = externalOnly;
    link.className = externalOnly ? "pd-button pd-button-primary" : "pd-link";
    link.textContent = externalOnly ? "Apri il modulo riservato ↗︎" : "Apri in una nuova scheda ↗︎";
  }
  layout();
  narrow.addEventListener?.("change", layout);
  open.addEventListener("click", () => {
    if (!area.firstElementChild) {
      // Only a fixed public form address is passed to the embed. No drafts or URL input.
      const url = new URL(link.href);
      url.searchParams.set("embedded", "true");
      const frame = document.createElement("iframe");
      frame.title = "Messaggio riservato alla redazione di Politico Digitale";
      frame.referrerPolicy = "no-referrer";
      frame.src = url.href;
      area.append(frame);
    }
    area.hidden = !area.hidden;
    open.setAttribute("aria-expanded", String(!area.hidden));
    open.textContent = area.hidden ? "Mostra il modulo ↓" : "Nascondi il modulo ↑";
    if (!area.hidden) {
      area.firstElementChild.focus({preventScroll:true});
      area.scrollIntoView({block:"start"});
    }
  });
})();
