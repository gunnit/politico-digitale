(() => {
  "use strict";

  const form = document.getElementById("proposta-form");
  if (!form) return;

  const field = document.getElementById("proposta-testo");
  const clear = document.getElementById("proposta-cancella");
  const counter = document.getElementById("proposta-conteggio");
  const status = document.getElementById("proposta-stato");
  const submit = form.querySelector('button[type="submit"]');
  const result = document.getElementById("proposta-risultato");
  const preview = document.getElementById("proposta-immagine");
  const download = document.getElementById("proposta-scarica");
  const copy = document.getElementById("proposta-copia");
  const limit = 160;
  const topics = document.getElementById("tema-regola");
  const heading = document.getElementById("domanda-regola");
  if (!topics || !heading || !clear) return;
  const choices = [...topics.options];
  const drafts = new Map();
  clear.textContent = "Cancella questa bozza";
  const clearAll = clear.cloneNode(false);
  clearAll.id = "proposta-cancella-tutte";
  clear.after(clearAll);
  const channel = "politicodigitale.eu";
  let question, projectUrl, topic;
  function topicFromUrl() {
    const slug = new URLSearchParams(location.search).get("tema");
    return choices.find(option => option.value === slug) || choices[0];
  }
  function showTopic(option) {
    topics.value = topic = option.value;
    question = heading.textContent = option.dataset.question;
    projectUrl = new URL(option.dataset.source, "https://politicodigitale.eu").href;
  }
  showTopic(topicFromUrl());
  topics.closest(".rule-choice").hidden = false;
  const segmenter = typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("it", { granularity: "grapheme" })
    : null;
  let posterText = "";
  let posterValue = "";
  let manualCopy;

  function statement() {
    return field.value.trim().replace(/\s+/gu, " ");
  }

  function rememberDraft() {
    if (field.value.trim()) drafts.set(topic, field.value);
    else drafts.delete(topic);
  }

  function characters(value) {
    return segmenter
      ? Array.from(segmenter.segment(value), part => part.segment)
      : Array.from(value);
  }

  function resetResult() {
    result.hidden = true;
    preview.removeAttribute("src");
    preview.alt = "Anteprima del manifesto";
    download.removeAttribute("href");
    manualCopy?.remove();
    manualCopy = undefined;
    posterText = "";
    posterValue = "";
  }

  function updateField(event) {
    if (event?.isComposing) return;
    const parts = characters(field.value);
    const tooLong = parts.length > limit;
    if (tooLong) {
      const caret = field.selectionStart;
      field.value = parts.slice(0, limit).join("");
      const position = Math.min(caret, field.value.length);
      field.setSelectionRange(position, position);
    }
    rememberDraft();
    submit.disabled = !drafts.has(topic);
    clear.hidden = !field.value;
    clearAll.hidden = drafts.size === 0 || (drafts.size === 1 && drafts.has(topic));
    clearAll.textContent = "Cancella tutte le bozze (" + drafts.size + ")";
    counter.textContent = Math.min(parts.length, limit) + " / " + limit;
    field.removeAttribute("aria-invalid");
    field.setCustomValidity("");
    if (posterText && posterValue === statement() && !tooLong) return;
    const hadPoster = Boolean(posterText);
    if (hadPoster) resetResult();
    if (tooLong) {
      status.textContent = "Puoi usare fino a 160 caratteri.";
    } else if (hadPoster) {
      status.textContent = "Hai modificato la proposta. Crea di nuovo il manifesto per aggiornarlo.";
    } else {
      status.textContent = "";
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

  function makePoster(statement, mark) {
    const canvas = document.createElement("canvas");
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

    ctx.drawImage(mark, canvas.width - margin - 80, 29, 80, 80);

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
    ctx.fillText("Proposta personale", margin, 601);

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
    return canvas.toDataURL("image/png");
  }

  async function create(event) {
    event?.preventDefault();
    if (topics.value !== topic) {
      switchTopic(topics.selectedOptions[0]);
      return;
    }
    const value = statement();
    const requestedTopic = topic;
    resetResult();
    if (!value) {
      const message = "Scrivi la tua proposta prima di creare il manifesto.";
      status.textContent = message;
      field.setAttribute("aria-invalid", "true");
      field.setCustomValidity(message);
      field.reportValidity();
      field.focus();
      return;
    }
    try {
      const mark = document.querySelector("img.pd-brand-mark");
      await Promise.all([mark.decode(), document.fonts.ready]);
      if (statement() !== value || topic !== requestedTopic) return;
      const png = makePoster(value, mark);
      preview.src = png;
      preview.alt = question + " Proposta personale «" + value + "». " + channel;
      download.href = png;
      download.download = "politico-digitale-" + topic + ".png";
      posterValue = value;
      posterText = "Politico Digitale\n" + question + "\n\nProposta personale: " + value
        + "\n\n" + projectUrl;
      result.hidden = false;
      status.textContent = "Il manifesto è pronto. Nessun invio effettuato.";
      if (event) {
        download.focus({ preventScroll: true });
        status.scrollIntoView({ block: "start" });
      }
    } catch {
      if (statement() !== value || topic !== requestedTopic) return;
      status.textContent = "Questo browser non ha creato l’immagine. La tua proposta è ancora nel campo di testo.";
    }
  }

  function selectForCopy() {
    if (!manualCopy) {
      manualCopy = document.createElement("textarea");
      manualCopy.readOnly = true;
      manualCopy.rows = 4;
      manualCopy.style.width = "100%";
      manualCopy.style.boxSizing = "border-box";
      manualCopy.setAttribute("aria-label", "Testo del manifesto da copiare");
      preview.before(manualCopy);
    }
    manualCopy.value = posterText;
    manualCopy.focus();
    manualCopy.select();
    manualCopy.setSelectionRange(0, manualCopy.value.length);
  }

  // Keep drafts in memory and use only this history entry for Back/Forward.
  // No draft text in URLs, persistent web storage or network requests.
  function saveDrafts() {
    rememberDraft();
    if (!drafts.size) return;
    const saved = { topic, texts: Object.fromEntries(drafts), generated: Boolean(posterText) };
    try {
      history.replaceState({ ...history.state, pdDrafts: saved }, "");
    } catch {
      // The in-memory page still works when the browser restricts history.
    }
  }

  function takeDrafts() {
    try {
      const { pdDrafts, pdDraft, ...rest } = history.state || {};
      if (!pdDrafts && !pdDraft) return;
      history.replaceState(Object.keys(rest).length ? rest : null, "");
      // Older history entries hold a single draft.
      return pdDrafts || { ...pdDraft, texts: { [pdDraft.topic]: pdDraft.text } };
    } catch {
      return undefined;
    }
  }

  function restoreDrafts(event) {
    const saved = takeDrafts();
    const returning = event.persisted ||
      performance.getEntriesByType("navigation")[0]?.type === "back_forward";
    if (returning && saved?.texts) {
      drafts.clear();
      for (const { value } of choices) {
        const text = saved.texts[value];
        if (typeof text === "string" && text.trim()) drafts.set(value, text);
      }
      showTopic(choices.find(option => option.value === saved.topic) || topicFromUrl());
      field.value = drafts.get(topic) || "";
    }
    topics.value = topic;
    updateField();
    // A cached page already has a working image and its download link.
    if (returning && saved?.generated && saved.topic === topic && !posterText && statement()) {
      create();
    }
  }

  function clearDrafts(all) {
    if (all && !window.confirm("Cancellare le bozze di tutti i temi in questa pagina?")) return;
    takeDrafts();
    if (all) drafts.clear();
    field.value = "";
    resetResult();
    updateField();
    status.textContent = all ? "Tutte le bozze di questa pagina sono state cancellate."
      : "Bozza cancellata per il tema «" + topics.selectedOptions[0].textContent + "».";
    field.focus();
  }

  async function copyText() {
    const currentText = posterText;
    if (!currentText) return;
    try {
      await navigator.clipboard.writeText(currentText);
    } catch {
      if (currentText !== posterText) return;
      selectForCopy();
      let copied = false;
      try {
        copied = document.execCommand("copy");
      } catch {
        // Leave the selected text available for the browser's Copy command.
      }
      if (!copied) {
        status.textContent = "Il testo è selezionato. Usa il comando Copia del dispositivo.";
        return;
      }
      manualCopy.remove();
      manualCopy = undefined;
      copy.focus();
    }
    if (currentText === posterText) status.textContent = "Testo del manifesto copiato.";
  }

  function switchTopic(next) {
    if (!next || next.value === topic) return;
    rememberDraft();
    resetResult();
    showTopic(next);
    field.value = drafts.get(topic) || "";
    updateField();
    status.textContent = drafts.has(topic) ? "Bozza ripristinata per questo tema."
      : drafts.size ? "Per questo tema il campo è vuoto. Le altre bozze restano disponibili." : "";
  }

  topics.addEventListener("change", () => {
    switchTopic(topics.selectedOptions[0]);
    const url = new URL("/partecipa", location.href);
    if (topic !== choices[0].value) url.searchParams.set("tema", topic);
    url.hash = "manifesto";
    try { history.replaceState(history.state, "", url); } catch { /* Il tema resta attivo. */ }
  });
  window.addEventListener("popstate", () => switchTopic(topicFromUrl()));
  // The native maxlength fallback counts UTF-16 units. Once active, the
  // counter treats accented letters and emoji sequences as single characters.
  field.removeAttribute("maxlength");
  form.noValidate = true;
  field.addEventListener("input", updateField);
  field.addEventListener("compositionend", updateField);
  form.addEventListener("submit", create);
  copy.addEventListener("click", copyText);
  clear.addEventListener("click", () => clearDrafts(false));
  clearAll.addEventListener("click", () => clearDrafts(true));
  updateField();
  window.addEventListener("pagehide", saveDrafts);
  window.addEventListener("pageshow", restoreDrafts);
})();
