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
  if (!topics || !heading) return;
  const initialTopic = new URLSearchParams(location.search).get("tema");
  const choices = [...topics.options];
  const initial = choices.find(option => option.value === initialTopic) || choices[0];
  const channel = "politicodigitale.eu";
  let question, projectUrl, topic;
  function showTopic(option) {
    topics.value = topic = option.value;
    question = heading.textContent = option.dataset.question;
    projectUrl = new URL(option.dataset.source, "https://politicodigitale.eu").href;
  }
  showTopic(initial);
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
    submit.disabled = !field.value.trim();
    if (clear) clear.hidden = !field.value;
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

  // Keep the draft with this history entry only. Never put the PNG, the
  // clipboard text or the draft in the URL or in persistent web storage.
  function saveDraft() {
    if (!field.value.trim()) return;
    const draft = { text: field.value, topic, generated: posterValue === statement() };
    try {
      history.replaceState({ ...history.state, pdDraft: draft }, "");
    } catch {
      // The in-memory page still works when the browser restricts history.
    }
  }

  function removeDraft() {
    try {
      if (!history.state?.pdDraft) return;
      const { pdDraft, ...rest } = history.state;
      history.replaceState(Object.keys(rest).length ? rest : null, "");
      return pdDraft;
    } catch {
      return undefined;
    }
  }

  function restoreDraft(event) {
    const draft = removeDraft();
    const returning = event.persisted ||
      performance.getEntriesByType("navigation")[0]?.type === "back_forward";
    if (returning && draft?.topic) {
      showTopic(choices.find(option => option.value === draft.topic) || initial);
    } else {
      topics.value = topic;
    }
    if (returning && typeof draft?.text === "string" && !field.value) {
      field.value = draft.text;
    }
    updateField();
    // A cached page already has a working image and its download link.
    if (returning && draft?.generated && field.value === draft.text && !posterText && statement()) {
      create();
    }
  }

  function clearDraft() {
    removeDraft();
    field.value = "";
    resetResult();
    updateField();
    status.textContent = "Bozza cancellata.";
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

  // The native maxlength fallback counts UTF-16 units. Once active, the
  // counter treats accented letters and emoji sequences as single characters.
  topics.addEventListener("change", () => {
    const next = topics.selectedOptions[0];
    if (!next || next.value === topic) return;
    showTopic(next);
    resetResult();
    const url = new URL("/", location.href);
    if (topic === "governo") url.searchParams.delete("tema");
    else url.searchParams.set("tema", topic);
    url.hash = "manifesto";
    try { history.replaceState(history.state, "", url); } catch { /* Il tema resta attivo. */ }
    status.textContent = statement() ? "Tema cambiato. Controlla la bozza prima di creare il manifesto." : "";
  });
  field.removeAttribute("maxlength");
  form.noValidate = true;
  field.addEventListener("input", updateField);
  field.addEventListener("compositionend", updateField);
  form.addEventListener("submit", create);
  copy.addEventListener("click", copyText);
  clear?.addEventListener("click", clearDraft);
  updateField();
  window.addEventListener("pagehide", saveDraft);
  window.addEventListener("pageshow", restoreDraft);
})();
