(() => {
  const root = document.documentElement, W = root.clientWidth, H = innerHeight;
  const lines=[], flags=[], clips=[], fields=[], broken=[];
  const id = e => e.id || e.className?.baseVal || (typeof e.className==="string" && e.className) || e.tagName;
  const visible = e => e.getClientRects().length && getComputedStyle(e).visibility!=="hidden";
  const walk=document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node=walk.nextNode())) {
    const e=node.parentElement;
    if (!node.data.trim() || !e || e.closest("script,style,option,textarea,svg,[hidden],.board-trap,.sr-only,.visually-hidden,[aria-hidden=true]") || !visible(e)) continue;
    const closed=e.closest('details:not([open])');
    if(closed && !closed.querySelector(':scope>summary')?.contains(e))continue;
    const range=document.createRange();
    range.selectNodeContents(node);
    for(const r of range.getClientRects()) {
      if(r.width<3 || r.height<5 || r.right<=0) continue;
      if(r.left < -2 || r.right > W+2) flags.push(["edge",id(e),Math.round(r.x),Math.round(r.right)]);
      if(!e.closest('dialog')){
        const box=e.getBoundingClientRect();
        const top=Math.max(r.top,box.top), bottom=Math.min(r.bottom,box.bottom);
        if(bottom>top)lines.push([{left:r.left,right:r.right,y:top,top,bottom,height:bottom-top},e]);
      }
    }
  }
  lines.sort((a,b)=>a[0].top-b[0].top);
  for(let i=0;i<lines.length;i++) {
    const [a,x]=lines[i];
    for(let j=i+1;j<lines.length && lines[j][0].top<a.bottom-3;j++) {
      const [b,y]=lines[j];
      if(x===y || x.contains(y) || y.contains(x) || x.closest('p,li,h1,h2,h3,a') && x.closest('p,li,h1,h2,h3,a')===y.closest('p,li,h1,h2,h3,a'))continue;
      const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-b.top;
      if(w>5 && h>Math.min(a.height,b.height)*0.29) flags.push(["overlap",id(x),id(y),Math.round(a.y+scrollY),Math.round(w),Math.round(h)]);
    }
  }
  const ctx=document.createElement('canvas').getContext('2d');
  for(const el of document.querySelectorAll('input:not([hidden]),select,textarea,button,a,h1,h2,h3,p,dialog,summary,article,header,img')) {
    if(!visible(el)||el.closest('.board-trap,[hidden]'))continue;
    const c=getComputedStyle(el), r=el.getBoundingClientRect();
    const name=id(el), y=Math.round(r.y+scrollY);
    if(el.matches('img') && el.complete && !el.naturalWidth)broken.push(name);
    if(el.matches("input,select,textarea") && !el.matches("[type=range],[type=checkbox],[type=radio]")){
      let line=[name,el.type,Math.round(r.width),parseFloat(c.fontSize),el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight];
      if(el.matches("select")){
        ctx.font=c.fontWeight+" "+c.fontSize+" "+c.fontFamily;
        const longest=Math.max(...Array.from(el.options,o=>ctx.measureText(o.label).width));
        line.push(Math.round(el.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)-longest));
      }
      fields.push(line);
    }
    if(el.clientWidth>5 && el.scrollWidth>el.clientWidth+3 && el.tagName!=='IMG') clips.push([name,el.tagName,y,el.scrollWidth-el.clientWidth]);
  }
  return {path:location.pathname,title:document.title.slice(0,65),w:W,h:H,sw:root.scrollWidth,height:root.scrollHeight,
    text:document.body.innerText.trim().length,lines:lines.length,overlay:!!document.querySelector('vite-error-overlay,nextjs-portal'),flags:flags.slice(0,12),
    clips:clips.slice(0,12),fields,broken};
})()
