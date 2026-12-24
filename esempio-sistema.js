// Campo dimostrativo del manuale. Nessun invio o memorizzazione.
(() => {
  "use strict";
  const field = document.getElementById("campo-regola");
  const count = document.getElementById("campo-conto");
  const preview = document.getElementById("campo-stato");
  const button = document.getElementById("verifica-campo");
  function refresh() {
    count.textContent = field.value.length + " / " + field.maxLength;
    button.disabled = !field.value.trim();
    preview.textContent = "";
  }
  field.addEventListener("input", refresh);
  button.addEventListener("click", () => {
    preview.textContent = "«" + field.value.trim() + "»";
  });
  window.addEventListener("pageshow", refresh);
  refresh();
})();
