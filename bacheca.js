(() => {
  "use strict";
  const api = "https://politico-digitale-bacheca.ai-0e0a.chatgpt.site/v1/";
  const id = key => document.getElementById(key);
  const board = id("bacheca");
  if (!board) return;
  const topics = new Map(Array.from(id("tema-regola").options, opt => [opt.value, opt.textContent]));
  topics.set("altro", "Altro tema");
  topics.set("rettifica", "Rettifica");
  const date = new Intl.DateTimeFormat("it-IT", {day:"numeric", month:"long", year:"numeric",
    hour:"2-digit",minute:"2-digit",timeZone:"Europe/Rome"});
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const button = (label, action) => {
    const node = el("button", "underlink", label);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  };
  const note = () => {
    const node = el("p","board-status");
    node.setAttribute("role","status");
    return node;
  };
  async function request(path, body) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 16000);
    try {
      const response = await fetch(api + path, {
        method:body ? "POST" : "GET", mode:"cors", credentials:"omit",
        cache:"no-store", referrerPolicy:"no-referrer", redirect:"error",
        body: body && JSON.stringify(body), signal:abort.signal
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Operazione non riuscita.");
      return data;
    } catch (error) {
      if (error.name === "Error") throw error;
      throw new Error("Bacheca non raggiungibile. Riprova fra poco.");
    } finally { clearTimeout(timer); }
  }

  // A removal receipt belongs only to this tab. No text or identity in storage.
  const receipts = new Map();
  function receipt(key, code) {
    const storageKey = "pd-ritiro-" + key;
    if (code === null) receipts.delete(key);
    else if (code) receipts.set(key, code);
    try {
      if (code === null) sessionStorage.removeItem(storageKey);
      else if (code) sessionStorage.setItem(storageKey,code);
      else return sessionStorage.getItem(storageKey) || receipts.get(key);
    } catch { return receipts.get(key); }
  }
  function removalDetails(item, code, title) {
    const details = el("details","board-receipt");
    const field = el("input","pd-input");
    field.readOnly = true;
    field.setAttribute("aria-label","Codice privato di rimozione");
    field.value = item.id + "-" + code;
    field.addEventListener("focus", () => field.select());
    details.append(el("summary","",title),
      el("p","","Salvalo prima di chiudere la scheda. Potrai usarlo in fondo alla bacheca. Non condividerlo."),field);
    return details;
  }

  function composer(parent, posted) {
    const form = id("modulo-pubblico").content.firstElementChild.cloneNode(true);
    const field = form.querySelector("textarea");
    const topic = form.querySelector("select");
    const submit = form.querySelector("button");
    const status = form.querySelector("[role=status]");
    const consent = form.querySelector("input[type=checkbox]");
    const trap = form.querySelector(".board-trap");
    const count = form.querySelector(".post-count");
    let code;
    if (parent) {
      form.querySelector(".topic-picker").remove();
      form.querySelector(".post-text span").textContent = "Il tuo commento";
      field.rows = 3;
      field.maxLength = 1000;
      field.placeholder = "Aggiungi un commento…";
      submit.textContent = "Pubblica commento";
    } else {
      for (const [slug, name] of topics) topic.add(new Option(name,slug));
      topic.value = new URLSearchParams(location.search).has("tema") ? id("tema-regola").value : "altro";
    }
    const update = () => {
      status.replaceChildren();
      field.setCustomValidity("");
      count.textContent = field.value.length + " / " + field.maxLength;
      code = null;
      consent.checked = false;
    };
    update();
    field.addEventListener("input",update);
    topic.addEventListener("change",update);
    form.addEventListener("submit",async event => {
      event.preventDefault();
      if (submit.disabled) return;
      if (field.value.trim().length < 3) {
        field.setCustomValidity("Scrivi almeno tre caratteri.");
        field.reportValidity();
        return;
      }
      if (!consent.checked) return;
      if (!code) code = Array.from(crypto.getRandomValues(new Uint8Array(24)), n => n.toString(16).padStart(2,"0")).join("");
      const payload = {parent,topic:topic.value,text:field.value,consent:true,website:trap.value,code};
      submit.disabled = field.readOnly = consent.disabled = topic.disabled = true;
      status.textContent = "Pubblicazione in corso…";
      try {
        const {item} = await request("publish", payload);
        receipt(item.id,code);
        field.value = "";
        update();
        status.replaceChildren(el("strong","",item.parent ? "Commento pubblicato." : "Proposta pubblicata."),
          removalDetails(item,payload.code,"Conserva il codice privato per eliminare il messaggio"));
        posted(item);
      } catch (error) { status.textContent = error.message; }
      finally { submit.disabled = field.readOnly = consent.disabled = topic.disabled = false; }
    });
    return {form,field,topic,update};
  }

  function reportButton(item, row) {
    const reasons = new Map([["dati","Dati personali"],["offese","Insulti o minacce"],["spam","Spam"],["altro","Altro"]]);
    const panel = el("div","report-controls");
    panel.hidden = true;
    const reason = el("select","");
    reason.setAttribute("aria-label","Motivo della segnalazione");
    for (const [key,title] of reasons) reason.add(new Option(title,key));
    const message = note();
    const send = button("Invia segnalazione", async () => {
      send.disabled = true;
      try {
        await request("report",{id:item.id,reason:reason.value});
        message.textContent = "Segnalazione inviata alla redazione.";
        panel.hidden = toggle.hidden = true;
      } catch(error) {message.textContent = error.message;send.disabled = false;}
    });
    const toggle = button("Segnala", () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute("aria-expanded", String(!panel.hidden));
      if (!panel.hidden) reason.focus();
    });
    toggle.setAttribute("aria-expanded","false");
    panel.append(reason,send);
    row.append(panel,message);
    return toggle;
  }

  function replyCount(row, count) {
    const counter = row.querySelector(".reply-count");
    if (counter) counter.textContent = count === 1 ? "1 commento" : count > 1 ? count + " commenti" : "";
  }

  function entry(item, changed) {
    const row = el("article","reader-entry");
    row.dataset.entry = String(item.id);
    const title = item.parent ? "Commento" : topics.get(item.topic) || "Proposta";
    const head = el("div","entry-meta");
    const when = el("time","",date.format(item.created));
    when.dateTime = new Date(item.created).toISOString();
    head.append(el("strong","",title + " · n. " + item.id),when);
    const actions = el("div","entry-actions");
    row.append(head,el("p","entry-text",item.text),actions);
    if (!item.parent) {
      const label = "Leggi e commenta";
      const panel = el("div","board-panel");
      panel.hidden = true;
      const toggle = button(label, () => {
        panel.hidden = !panel.hidden;
        toggle.textContent = panel.hidden ? label : "Chiudi discussione";
        toggle.setAttribute("aria-expanded", String(!panel.hidden));
        if (!panel.hidden) {
          if (!panel.firstChild) discussion(panel, String(item.id), "Proposta n. "+item.id, n=>replyCount(row,n));
          panel.scrollIntoView({block:"nearest"});
          panel.querySelector("h4").focus({preventScroll:true});
        }
      });
      toggle.setAttribute("aria-expanded","false");
      actions.append(toggle,el("span","reply-count"));
      replyCount(row,item.replies);
      row.append(panel);
    }
    const code = receipt(item.id);
    if (code) {
      const msg = note();
      const remove = button("Elimina",async () => {
        if (!confirm(item.parent ? "Eliminare il tuo commento?" : "Eliminare la proposta e tutti i suoi commenti?")) return;
        remove.disabled = true;
        try {
          await request("remove",{id:item.id,code});
          receipt(item.id,null);
          row.remove();
          changed();
        } catch(error){msg.textContent=error.message;remove.disabled=false;}
      });
      actions.append(remove);
      row.append(msg,removalDetails(item,code,"Codice di rimozione"));
    } else actions.append(reportButton(item,row));
    return row;
  }
  function feed(path, list, message, more, refresh, empty, total) {
    let cursor=null, version=0, started=false;
    const emptyNote=()=>{
      message.textContent=list.childElementCount ? "" : empty;
      if (total && !cursor) total(list.childElementCount);
    };
    function invalidate() {
      version++;
      refresh.disabled=more.disabled=false;
      emptyNote();
    }
    const render=item=>entry(item,invalidate);
    async function load(append=false) {
      const run=++version;
      started=true;
      refresh.disabled=more.disabled=true;
      message.textContent="Caricamento…";
      try {
        // Keep attribution separate from the text. The board credits the opening posts once.
        const data=await request(path+(path.includes("?")?"&":"?")+"byline=1"+(append&&cursor?"&before="+cursor:""));
        if (run!==version) return;
        const current=new Map([...list.children].map(row=>[row.dataset.entry,row]));
        const nodes=data.items.map(item=>{
          const row=current.get(String(item.id));
          if (!row) return render(item);
          if (!item.parent) replyCount(row,item.replies);
          return row;
        });
        if (!append) {
          const writing=[...current.values()].some(row=>!nodes.includes(row) &&
            [...row.querySelectorAll("textarea")].some(field=>field.readOnly || field.value.trim()));
          if (writing) {
            message.textContent="Aggiornamento sospeso per conservare il commento che stai scrivendo.";
            return;
          }
          list.replaceChildren(...nodes);
        } else list.append(...nodes.filter(node=>!node.isConnected));
        cursor=data.next;
        more.hidden=!cursor;
        emptyNote();
      } catch(error) {if (run===version) message.textContent=error.message;}
      finally {if (run===version) refresh.disabled=more.disabled=false;}
    }
    refresh.hidden=false;
    refresh.addEventListener("click",()=>load());
    more.addEventListener("click",()=>load(true));
    return {
      start:()=>{if(!started)load();},
      load,
      posted:item=>{
        const pending=!started || refresh.disabled;
        invalidate();
        list.querySelector(':scope > [data-entry="'+item.id+'"]')?.remove();
        list.prepend(render(item));
        emptyNote();
        if (pending) load();
      }
    };
  }

  function discussion(panel, parent, title, total) {
    const message=note();
    const list=el("div","thread-list");
    const head=el("div","feed-heading");
    const refresh=el("button","underlink","Aggiorna");
    const more=el("button","underlink","Altri commenti");
    more.hidden=true;
    const heading=el("h4","",title);
    heading.tabIndex=-1;
    const stream=feed("comments?parent="+encodeURIComponent(parent),list,message,more,refresh,
      "Ancora nessun commento.",total);
    const {form,field}=composer(parent,stream.posted);
    head.append(heading,button("Rispondi",()=>field.focus()),refresh);
    panel.append(head,message,list,more,form);
    stream.start();
  }

  const posts=feed("posts",id("elenco-proposte"),id("attesa-proposte"),id("altre-proposte"),
    id("aggiorna-proposte"),"Non ci sono ancora proposte. Puoi aprire la prima discussione qui sopra.");
  const main=composer(null,posts.posted);
  id("scrivi-proposta").replaceChildren(main.form);
  const manifesto=id("proposta-bacheca");
  manifesto.hidden=false;
  manifesto.addEventListener("click",()=>{
    const value=id("proposta-testo").value.trim();
    if (!value || main.field.readOnly) return;
    if (main.field.value.trim() && main.field.value!==value &&
      !confirm("Sostituire il testo che hai già scritto per la bacheca?")) return;
    main.field.value=value;
    main.topic.value=id("tema-regola").value;
    main.update();
    id("nuova-proposta").scrollIntoView({block:"start"});
    main.field.focus({preventScroll:true});
  });

  const threads=id("thread-redazione");
  const active=new Map();
  for (const card of board.querySelectorAll("[data-thread]")) {
    const key=card.dataset.thread;
    const panel=el("div","editorial-thread");
    panel.id="risposte-"+key;
    panel.hidden=true;
    const close=()=>{
      panel.hidden=threads.hidden=true;
      open.textContent="Commenta";
      open.setAttribute("aria-expanded","false");
    };
    const open=button("Commenta",()=>{
      if (!panel.hidden) return close();
      active.forEach(hide=>hide());
      if (!panel.firstChild) {
        discussion(panel,key,card.querySelector("h3").textContent);
        panel.append(button("Chiudi discussione",()=>{close();open.focus();}));
      }
      panel.hidden=threads.hidden=false;
      open.setAttribute("aria-expanded","true");
      open.textContent="Chiudi discussione";
      threads.scrollIntoView({block:"start"});
      panel.querySelector("h4").focus({preventScroll:true});
    });
    open.setAttribute("aria-expanded","false");
    open.setAttribute("aria-controls",panel.id);
    active.set(key,close);
    threads.append(panel);
    const actions=el("div","entry-actions");
    actions.append(open,card.querySelector("a.pd-link"));
    card.append(actions);
  }

  const withdraw=id("ritiro");
  id("ritira-proposta").hidden=false;
  withdraw.addEventListener("submit",async event=>{
    event.preventDefault();
    const field=id("codice-ritiro"), submit=withdraw.querySelector("button");
    const status=withdraw.querySelector("[role=status]");
    const match=/^([1-9]\d{0,14})-([a-f0-9]{48})$/.exec(field.value.trim());
    if (!match) { status.textContent="Controlla il codice di rimozione.";return; }
    if (!confirm("Eliminare definitivamente questo messaggio e le eventuali risposte?")) return;
    submit.disabled=true;
    try {
      await request("remove",{id:Number(match[1]),code:match[2]});
      receipt(Number(match[1]),null);
      board.querySelector('[data-entry="'+match[1]+'"]')?.remove();
      field.value="";
      status.textContent="Messaggio eliminato.";
      posts.load();
    } catch(error) {status.textContent=error.message;}
    finally {submit.disabled=false;}
  });
  // Never request the feed just because someone is drafting a manifesto.
  if ("IntersectionObserver" in window) {
    let pending;
    const observer=new IntersectionObserver(entries=>{
      clearTimeout(pending);
      if (entries[entries.length-1].isIntersecting) {
        // Scrolling past the board to the footer should not contact the service.
        pending=setTimeout(()=>{
          observer.disconnect();
          posts.start();
        },800);
      }
    });
    observer.observe(id("stato-proposte"));
  } else {
    id("attesa-proposte").textContent="Premi Aggiorna per leggere le proposte.";
  }
  const onAnchor=()=>{
    // Direct links can skip the board introduction. Keep the same note above the feed.
    const note=id("apertura-bacheca");
    const target=["#stato-proposte","#nuova-proposta"].includes(location.hash)
      ? id("attesa-proposte") : board.querySelector(".board-intro .actions");
    if (note && note.nextElementSibling!==target) target.before(note);
    if (["#bacheca","#nuova-proposta","#stato-proposte"].includes(location.hash)) posts.start();
    if (location.hash==="#ritira-proposta") id("ritira-proposta").open=true;
  };
  window.addEventListener("hashchange",onAnchor);
  onAnchor();
})();
