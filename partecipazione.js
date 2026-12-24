(() => {
  "use strict";

  const byId = id => document.getElementById(id);
  const form = byId("proposta-form");
  if (!form) return;

  const field = byId("proposta-testo");
  const clear = byId("proposta-cancella");
  const clearAll = byId("proposta-cancella-tutte");
  const useDraft = byId("proposta-ripristina");
  const counter = byId("proposta-conteggio");
  const status = byId("proposta-stato");
  const result = byId("proposta-risultato");
  // Mostra direttamente la tela. La lettura del PNG serve solo per il file.
  const preview = document.createElement("canvas");
  preview.id = "proposta-immagine";
  preview.setAttribute("role", "img");
  byId(preview.id).replaceWith(preview);
  const download = byId("proposta-scarica");
  const copy = byId("proposta-copia");
  const share = byId("proposta-condividi");
  const topics = byId("tema-regola");
  const heading = byId("domanda-regola");
  const source = byId("fonte-regola");
  const label = byId("proposta-etichetta");
  const mark = document.querySelector("img.pd-brand-mark");
  const choices = [...topics.options];
  const limit = field.maxLength;
  const drafts = new Map();
  const channel = "politicodigitale.eu";
  const segmenter = typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("it", { granularity: "grapheme" })
    : null;
  let topic, question, attribution, posterText, manualCopy, timer, saveTimer;
  const recentWrites = [];

  function topicFromUrl() {
    const slug = new URLSearchParams(location.search).get("tema");
    return choices.find(option => option.value === slug) || choices[0];
  }

  function statement() {
    return field.value.trim().replace(/\s+/gu, " ");
  }

  function characters(value) {
    return segmenter
      ? Array.from(segmenter.segment(value), part => part.segment)
      : Array.from(value);
  }

  function showTopic(option) {
    topics.value = topic = option.value;
    question = heading.textContent = option.dataset.question;
    source.href = option.dataset.source;
    source.textContent = option.dataset.source.startsWith("/episodio-")
      ? "Guarda il racconto →" : "Leggi la proposta →";
    // An intentionally empty field stays empty when revisiting this topic.
    field.value = drafts.get(topic) ?? option.dataset.draft;
    updateField();
  }

  function renderPoster() {
    clearTimeout(timer);
    if (!posterText) return;
    try {
      makePoster(statement());
      preview.setAttribute("aria-label", question + " " + attribution + " «" + statement() + "». " + channel);
      result.hidden = false;
      const png = preview.toDataURL("image/png");
      if (!png.startsWith("data:image/png;base64,")) throw new Error("PNG non disponibile");
      download.href = png;
      download.download = "politico-digitale-" + topic + ".png";
      download.hidden = false;
    } catch {
      download.hidden = true;
      download.removeAttribute("href");
      status.textContent = "Immagine non disponibile. Puoi comunque copiare il testo.";
    }
  }

  function updateField(event) {
    if (event?.isComposing) return;
    const parts = characters(field.value);
    if (parts.length > limit) {
      const caret = field.selectionStart;
      field.value = parts.slice(0, limit).join("");
      const position = Math.min(caret, field.value.length);
      field.setSelectionRange(position, position);
    }
    const option = topics.selectedOptions[0];
    const value = statement();
    const editorial = value === option.dataset.draft;
    if (editorial) drafts.delete(topic);
    else drafts.set(topic, field.value);
    const personalCount = [...drafts.values()].filter(text => text.trim()).length;
    const now = performance.now();
    while (recentWrites.length && now - recentWrites[0] > 30000) recentWrites.shift();
    if (event && value && event.data?.length === 1 && recentWrites.length >= 50) {
      // Leave room for topic changes and erasure under Safari's history rate limit.
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveDrafts, 320);
    } else {
      saveDrafts();
    }
    attribution = editorial ? "Bozza dell’IA" : "Proposta personale";
    label.textContent = editorial ? "Bozza dell’IA · puoi modificarla" : "La tua regola";
    clear.textContent = editorial ? "Scrivi da zero" : "Cancella questa bozza";
    clear.hidden = !field.value;
    useDraft.hidden = Boolean(field.value);
    clearAll.hidden = personalCount <= (value && !editorial ? 1 : 0);
    clearAll.textContent = "Cancella tutte le bozze (" + personalCount + ")";
    counter.textContent = Math.min(parts.length, limit) + " / " + limit;
    status.textContent = parts.length > limit ? "Puoi usare fino a 160 caratteri." : "";
    manualCopy?.remove();
    manualCopy = undefined;
    posterText = value ? "Politico Digitale\n" + question + "\n\n" + attribution + ": " + value
      + "\n\n" + new URL(option.dataset.source, "https://" + channel).href : "";
    copy.hidden = !value;
    share.hidden = !value || typeof navigator.share !== "function";
    byId("condividi-regola").hidden = !value;
    clearTimeout(timer);
    if (!value) {
      result.hidden = download.hidden = true;
      preview.width = preview.width;
      preview.removeAttribute("aria-label");
      download.removeAttribute("href");
    } else if (event && !result.hidden) {
      // Avoid encoding a new PNG on every keystroke. Flush before a download.
      timer = setTimeout(renderPoster, 135);
    } else {
      renderPoster();
    }
  }

  function wrap(context, value, maxWidth) {
    const lines = [];
    let line = "";
    for (const word of value.split(" ")) {
      const candidate = line ? line + " " + word : word;
      if (context.measureText(candidate).width <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const character of characters(word)) {
        if (line && context.measureText(line + character).width > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += character;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function makePoster(statement) {
    const canvas = preview;
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    const system = getComputedStyle(document.documentElement);
    const ink = system.getPropertyValue("--pd-green").trim();
    const tint = system.getPropertyValue("--pd-tint").trim();
    const red = system.getPropertyValue("--pd-red").trim();
    const paper = system.getPropertyValue("--pd-paper").trim();
    const bodyFont = system.getPropertyValue("--pd-font-body").trim();
    const displayFont = system.getPropertyValue("--pd-font-display").trim();
    const margin = 78;
    const width = canvas.width - 2 * margin;
    function type(weight, size, family = bodyFont) {
      ctx.font = weight + " " + size + "px " + family;
    }
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, canvas.width, 138);
    ctx.fillStyle = paper;
    type(900, 52, displayFont);
    ctx.fillText("POLITICO DIGITALE", margin, 84, width - 190);

    if (mark?.complete && mark.naturalWidth) ctx.drawImage(mark, canvas.width - margin - 80, 29, 80, 80);

    ctx.fillStyle = ink;
    const title = question.toLocaleUpperCase("it");
    let titleSize = 100;
    let titleLines;
    do {
      type(900, titleSize, displayFont);
      titleLines = wrap(ctx, title, width);
      if (titleLines.length * titleSize * 1.05 <= 260) break;
      titleSize -= 2;
    } while (titleSize > 28);
    const step = titleSize * 1.05;
    const first = 303 - (titleLines.length - 1) * step / 2 + titleSize * .34;
    titleLines.forEach((line, i) => ctx.fillText(line, margin, first + i * step, width));
    ctx.fillStyle = tint;
    ctx.fillRect(0, 469, canvas.width, canvas.height - 469);
    ctx.fillStyle = red;
    ctx.fillRect(margin, 531, 75, 8);
    ctx.fillStyle = ink;
    type(650, 37);
    ctx.fillText(attribution, margin, 601);

    const top = 650;
    const footerTop = 1230;
    const availableHeight = footerTop - top - 42;
    let size = 94;
    let lines;
    let lineHeight;
    while (true) {
      type(750, size);
      lines = wrap(ctx, statement, width);
      lineHeight = Math.ceil(size * 1.21);
      if (lines.length * lineHeight <= availableHeight || size <= 28) break;
      size -= 2;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(margin, top - 24, width, availableHeight + 48);
    ctx.clip();
    ctx.textBaseline = "alphabetic";
    let baseline = top + size;
    for (const line of lines) {
      ctx.fillText(line, margin, baseline, width);
      baseline += lineHeight;
    }
    ctx.restore();
    ctx.fillStyle = ink;
    ctx.fillRect(0, footerTop, canvas.width, canvas.height - footerTop);
    ctx.fillStyle = paper;
    type(700, 47);
    ctx.fillText(channel, margin, 1305, width);
  }

  // Keep text local to this history entry. Never put it in a query or form URL.
  function saveDrafts() {
    clearTimeout(saveTimer);
    try {
      const { pdDrafts, pdDraft, ...state } = history.state || {};
      if (drafts.size) state.pdDrafts = { topic, texts: Object.fromEntries(drafts) };
      else if (!pdDrafts && !pdDraft) return;
      if (!pdDraft && JSON.stringify(pdDrafts) === JSON.stringify(state.pdDrafts)) return;
      history.replaceState(state, "");
      recentWrites.push(performance.now());
    } catch { /* The current page still works with history disabled. */ }
  }

  function restoreDrafts() {
    try {
      const { pdDrafts, pdDraft } = history.state || {};
      if (!pdDrafts && !pdDraft) return;
      const saved = pdDrafts || { topic: pdDraft.topic, texts: { [pdDraft.topic]: pdDraft.text } };
      for (const { value } of choices) {
        const text = saved.texts[value];
        if (typeof text === "string") drafts.set(value, text);
      }
    } catch { /* Browser history may be unavailable. */ }
  }

  function clearDrafts(all) {
    if (all && !window.confirm("Cancellare tutte le tue bozze in questa scheda?")) return;
    if (all) drafts.clear();
    field.value = "";
    updateField();
    status.textContent = all ? "Tutte le tue bozze sono state cancellate." : "";
    field.focus();
  }

  async function copyText() {
    const text = posterText;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      if (text !== posterText) return;
      if (!manualCopy) {
        manualCopy = document.createElement("textarea");
        manualCopy.readOnly = true;
        manualCopy.rows = 5;
        manualCopy.className = "pd-textarea";
        manualCopy.setAttribute("aria-label", "Testo del manifesto da copiare");
        status.after(manualCopy);
      }
      manualCopy.value = text;
      manualCopy.focus();
      manualCopy.select();
      manualCopy.setSelectionRange(0, text.length);
      let copied = false;
      try { copied = document.execCommand("copy"); } catch { /* Use manual selection. */ }
      if (!copied) {
        status.textContent = "Testo selezionato. Usa il comando Copia del dispositivo.";
        return;
      }
      manualCopy.remove();
      manualCopy = undefined;
      copy.focus();
    }
    if (text === posterText) status.textContent = "Testo copiato.";
  }

  async function sharePoster() {
    const text = posterText;
    if (!text) return;
    renderPoster();
    let data = { text };
    if (!result.hidden && navigator.canShare) {
      try {
        const bytes = Uint8Array.from(atob(download.href.split(",")[1]), c => c.charCodeAt(0));
        const files = [new File([bytes], download.download, { type: "image/png" })];
        if (navigator.canShare({ files })) data = { files };
      } catch { /* Share the text when file sharing isn't supported. */ }
    }
    try {
      await navigator.share(data);
    } catch (error) {
      if (error.name !== "AbortError" && text === posterText) {
        status.textContent = "Condivisione non disponibile. Puoi copiare il testo o scaricare il PNG.";
      }
    }
  }

  function selectTopic(option) {
    if (option.value !== topic) showTopic(option);
    const url = new URL("/partecipa", location.href);
    if (topic !== choices[0].value) url.searchParams.set("tema", topic);
    url.hash = "manifesto";
    try { history.replaceState(history.state, "", url); } catch { /* The editor still works. */ }
  }

  topics.addEventListener("change", () => selectTopic(topics.selectedOptions[0]));
  document.querySelectorAll(".board-stories a[href^='/partecipa?tema=']").forEach(link => {
    link.addEventListener("click", event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const slug = new URL(link.href).searchParams.get("tema");
      const option = choices.find(item => item.value === slug);
      if (!option) return;
      event.preventDefault();
      try {
        // Back returns to the board without leaving a second copy of draft text.
        const { pdDrafts, pdDraft, ...state } = history.state || {};
        history.replaceState(state, "");
        history.pushState(state, "", link.href);
      } catch { /* Keep the in-page navigation available. */ }
      selectTopic(option);
      saveDrafts();
      byId("manifesto").scrollIntoView({ block: "start" });
      field.focus({ preventScroll: true });
    });
  });
  window.addEventListener("popstate", () => {
    const option = topicFromUrl();
    if (option.value !== topic) showTopic(option);
    else saveDrafts();
  });
  // Native maxlength counts UTF-16 units, not visible letters or emoji.
  field.removeAttribute("maxlength");
  field.addEventListener("input", updateField);
  field.addEventListener("compositionend", updateField);
  field.addEventListener("blur", saveDrafts);
  form.addEventListener("submit", event => event.preventDefault());
  clear.addEventListener("click", () => clearDrafts(false));
  clearAll.addEventListener("click", () => clearDrafts(true));
  useDraft.addEventListener("click", () => {
    field.value = topics.selectedOptions[0].dataset.draft;
    updateField();
    field.focus();
  });
  copy.addEventListener("click", copyText);
  share.addEventListener("click", sharePoster);
  download.addEventListener("click", event => {
    renderPoster();
    if (download.hidden) event.preventDefault();
  });
  form.hidden = false;
  topics.closest(".rule-choice").hidden = false;
  heading.hidden = source.hidden = false;
  restoreDrafts();
  showTopic(topicFromUrl());
  // La bacheca crea il secondo selettore dopo questo script. Il testo
  // completo resta disponibile per il titolo delle discussioni.
  document.addEventListener("DOMContentLoaded", () => {
    if (!window.ResizeObserver) return;
    const sizes = new ResizeObserver(entries => {
      for (const { target, contentRect } of entries) {
        const compact = contentRect.width < 21 * parseFloat(getComputedStyle(target).fontSize);
        for (const option of target.options) {
          const label = compact ? option.text.split(" · ")[0] : option.text;
          if (option.label !== label) option.label = label;
        }
      }
    });
    document.querySelectorAll("#tema-regola, #bacheca .topic-picker select")
      .forEach(select => sizes.observe(select));
  });
  // Fonts and branding enhance the preview but must not block it.
  document.fonts?.ready.then(renderPoster);
  mark?.addEventListener("load", renderPoster, { once: true });
  window.addEventListener("pagehide", saveDrafts);
})();
