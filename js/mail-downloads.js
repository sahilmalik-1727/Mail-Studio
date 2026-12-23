'use strict';

// Export a separate expanded copy. No preview scroll, reader preferences,
// attachments, unsent drafts or unrelated mailbox entries are serialized.
const MailDownloads=(()=>{
  let busy=false;
  function controls(i) {
    return `<div class="conversation-downloads" role="group" aria-label="${roles[i]} full conversation">
      <strong>Full conversation</strong>
      <div>
        <button type="button" data-act="save-conversation" data-value="pdf" title="Save every email in one searchable PDF">${icon('FileText',16)}PDF</button>
        <button type="button" data-act="save-conversation" data-value="zip" title="Save numbered screenshots at the selected size">${icon('FileArchive',16)}PNG ZIP</button>
        <button type="button" data-act="save-conversation" data-value="html" title="Save just this conversation as an offline webpage">${icon('File',16)}HTML</button>
      </div>
    </div>`;
  }

  function threadMarkup(i,thread,mode,html=false) {
    const state={...views[i],collapsed:new Set()};
    if(html) {
      state.details=new Set(thread.messages.map(m=>m.id));
      state.quotes=new Set();
    }
    return renderThread(thread,i,state,mode);
  }

  function htmlDocument(i,thread,mode) {
    const main=document.createElement('main');
    main.className='mail-screen '+mode;
    main.innerHTML=threadMarkup(i,thread,mode,true);
    for(const node of $$('.mt-controls,.mt-security,.mt-quote-toggle,.mt-recipient svg,.mt-file > svg:last-child',main))node.remove();
    for(const b of $$('button',main)){
      const part=document.createElement('span');
      part.className=b.className;
      if(b.getAttribute('aria-pressed')==='true')part.setAttribute('aria-pressed','true');
      part.append(...b.childNodes);
      if(b.matches('.mt-link')&&b.dataset.url){
        part.title=b.dataset.url;
        if(part.textContent!==b.dataset.url)part.append(' ('+b.dataset.url+')');
      }
      b.replaceWith(part);
    }
    for(const node of $$('[data-id],[data-act],[data-message]',main)) {
      for(const attr of ['data-id','data-act','data-message','title'])node.removeAttribute(attr);
    }
    const title=esc(thread.subject||'Conversation');
    return new Blob([`<!doctype html><html lang="en"><head>
      <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
      <title>${title}</title>
      <style>${window.mailExportCSS}
      html,body{background:#e8edf4;margin:0}
      .mail-screen{position:relative;margin:0 auto;min-height:100vh;height:auto;width:100%;max-width:520px;overflow:visible;box-shadow:0 0 22px #18294712}
      .mail-screen.web{max-width:1040px;background:white}
      .mail-screen .mt-thread,.mail-screen.web .mt-thread{padding-block:16px;min-width:0}
      .mail-screen .mt-thread *{cursor:auto}
      .mail-screen .mt-thread .mt-photo,.mail-screen .mt-thread .mt-recipient{display:block}
      .mail-screen .mt-file{min-width:0;max-width:100%}
      .mail-screen .mt-file strong{white-space:normal;overflow-wrap:anywhere}
      .mail-screen .mt-addresses{max-width:100%;overflow-wrap:anywhere}
      .mail-screen .mt-thread img{max-width:100%}
      @media(max-width:580px){.mail-screen.web .mt-title{padding-left:16px}.mail-screen.web .mt-message{padding:14px}.mail-screen.web .mt-body{margin-left:0}.mail-screen.web .mt-email{display:none}.mail-screen .mt-date{font-size:10px}}
      @media print{.mail-screen,.mail-screen .mt-messages{display:block;box-shadow:none;max-width:none;min-height:0}.mt-title,.mt-heading{break-after:avoid}img,.mt-addresses,.mt-signature,.mt-file{break-inside:avoid}}
      </style></head><body>${main.outerHTML}${StudioAccess.htmlMark()}</body></html>`],{type:'text/html;charset=utf-8'});
  }

  // Split each text node by measured browser lines. Lines are also used for
  // page breaks so a long paragraph can continue on the next phone screen.
  function textBoxes(content,origin) {
    const walker=document.createTreeWalker(content,NodeFilter.SHOW_TEXT);
    const range=document.createRange(), lines=[];
    let node;
    while((node=walker.nextNode())) {
      if(!node.data.trim()||node.parentElement.closest('svg'))continue;
      const pieces=[];
      function visit(start,end) {
        range.setStart(node,start);range.setEnd(node,end);
        const rects=range.getClientRects();
        if(!rects.length)return;
        let mid=Math.floor((start+end)/2);
        if(node.data.charCodeAt(mid)>=0xdc00&&node.data.charCodeAt(mid)<=0xdfff)mid++;
        if(start<mid&&mid<end&&Math.abs(rects[0].top-rects[rects.length-1].top)>4){
          visit(start,mid);visit(mid,end);return;
        }
        const r=range.getBoundingClientRect();
        const part=node.data.slice(start,end),last=pieces.at(-1);
        if(last&&Math.abs(last.top-r.top)<4){
          last.left=Math.min(last.left,r.left);
          last.right=Math.max(last.right,r.right);
          last.text+=part;
        }else pieces.push({top:r.top,left:r.left,right:r.right,height:r.height,text:part});
      }
      for(const match of node.data.matchAll(/[^\r\n]+/g))visit(match.index,match.index+match[0].length);
      for(const r of pieces)if(r.height>0&&r.right>r.left&&r.text.trim()){
        lines.push({x:r.left-origin.left,y:r.top-origin.top,width:r.right-r.left,height:r.height,text:r.text});
      }
    }
    return lines;
  }

  function pageLayout(screen) {
    const scroller=$('.mail-scroll',screen),content=$('.mail-content',scroller);
    const frame=screen.getBoundingClientRect(),origin=content.getBoundingClientRect();
    const capacity=scroller.getBoundingClientRect().height;
    if(capacity<96)throw new Error('Choose a taller screen size to save the thread.');
    // Fit tall photos on one page without cropping their visible image.
    for(const img of $$('.mt-photo img',content))img.style.maxHeight=Math.min(capacity-14,parseFloat(getComputedStyle(img).maxHeight)||capacity)+'px';
    const height=content.getBoundingClientRect().height;
    const lines=textBoxes(content,origin);
    const spans=lines.map(l=>({top:l.y+1.3,bottom:l.y+l.height-1.3}));
    function box(el) {
      const rect=el.getBoundingClientRect();
      return {top:rect.top-origin.top,bottom:rect.bottom-origin.top};
    }
    for(const node of $$('img,.mt-heading,.mt-signature,.mt-file,.mt-reactions,.web-actions,.mt-title',content)){
      const span=box(node);
      if(span.bottom-span.top<capacity-6)spans.push(span);
    }
    // Reserve at least the first line of the body with its author where possible.
    for(const message of $$('.mt-message',content)){
      const body=$('.mt-body',message);
      if(!body)continue;
      const top=box(message).top,bottom=Math.min(box(message).bottom,box(body).top+20);
      if(bottom-top<capacity*.75)spans.push({top,bottom});
    }
    spans.sort((a,b)=>a.top-b.top);
    const merged=[];
    for(const s of spans){
      const last=merged.at(-1);
      if(last&&last.bottom>s.top&&Math.max(last.bottom,s.bottom)-last.top<capacity-6)last.bottom=Math.max(last.bottom,s.bottom);
      else merged.push({...s});
    }
    const pages=[];
    let y=0;
    while(y<height){
      let end=Math.min(height,y+capacity);
      if(end<height){
        for(let j=merged.length-1;j>=0;j--){
          const block=merged[j];
          if(block.top<end&&block.bottom>end&&block.top>y+1)end=block.top;
        }
        // Avoid a final screen containing only the bottom padding.
        if(!spans.some(s=>s.bottom>end+.1))end=height;
      }
      const at=y;
      const text=lines.filter(l=>l.y+l.height/2>=at&&l.y+l.height/2<end).map(l=>({
        ...l,x:l.x+origin.left-frame.left,y:l.y+origin.top-frame.top-at
      }));
      pages.push({scrollTop:at,clipHeight:Math.min(capacity,end-at),text});
      y=end;
    }
    return pages;
  }

  function applyDimensions() {
    const form=$('.sizes');
    if(!form.reportValidity())return false;
    const {wide,high}=form.elements;
    const size=M.project.device[M.project.device.mode];
    if(size.width!==+wide.value||size.height!==+high.value){
      if(+wide.value*+high.value>33554432){form.requestSubmit();return false;}
      form.requestSubmit();
    }
    return true;
  }
  async function exportFile(i,format) {
    const thread=current(i),mode=M.project.device.mode;
    if(!thread||busy)return;
    const title=thread.subject||'Conversation';
    const name=title.replace(/[\\/:*?"<>|\u0000-\u001F\u202a-\u202e\u2066-\u2069]/g,' ').trim().replace(/\s+/g,'-').slice(0,65)||'Conversation';
    const file='Mail-'+name+'-'+roles[i]+'-'+mode;
    if(format==='html'){
      MailCapture.download(htmlDocument(i,thread,mode),file+'.html');
      toast('Conversation saved as HTML');return;
    }
    if(!applyDimensions())return;
    updateClock();
    const source=$('.mail-screen',paneOf(i)),screen=source.cloneNode(true);
    const size=M.project.device[mode],zip=format==='zip';
    const width=parseFloat(source.style.width),height=parseFloat(source.style.height);
    const scale=zip?1:Math.max(1,Math.min((mode==='phone'?3:1.5)*width/size.width,4096/Math.max(size.width,size.height)));
    const pixels={width:Math.round(scale*size.width),height:Math.round(scale*size.height)};
    Object.assign(screen.style,{position:'relative',transform:'none',inset:'auto'});
    for(const overlay of $$('.drawer-scrim,.ph-drawer,[data-omit]',screen))overlay.remove();
    for(const input of $$('input.mail-search',screen)){input.value='';input.removeAttribute('value');}
    $('.mt-thread',screen).outerHTML=threadMarkup(i,thread,mode);
    const stage=document.createElement('div');
    stage.style.cssText='position:fixed;left:0;top:0;visibility:hidden;width:1px;height:1px;overflow:hidden;pointer-events:none';
    stage.inert=true;stage.append(screen);document.body.append(stage);
    const dialog=modal(zip?'Saving screenshots':'Creating PDF',`<p class="export-mail-subject">${esc(title)}</p>
      <progress class="mail-progress"></progress><div class="actions"><span role="status">Preparing messages…</span>
      <button class="secondary" data-act="close">Cancel</button></div>`,'small mail-export-dialog');
    busy=true;
    try{
      await document.fonts.ready;
      await Promise.all($$('img',screen).map(img=>img.decode().catch(()=>{})));
      if(!dialog.open)return;
      const pages=pageLayout(screen);
      if(!pages.length)throw new Error('Open a conversation with messages first.');
      const writer=zip?ChatFiles.zip():ChatFiles.pdf({width,height},pixels);
      const progress=$('progress',dialog);
      progress.max=pages.length;
      for(const [n,page] of pages.entries()){
        if(!dialog.open)return;
        progress.value=n;
        $('[role="status"]',dialog).textContent=(zip?'Screen ':'Page ')+(n+1)+' of '+pages.length;
        const frame={...pixels,logicalWidth:width,logicalHeight:height,scrollTop:page.scrollTop,clipHeight:page.clipHeight};
        const blob=await MailCapture.render(screen,frame,zip?'image/png':'image/jpeg');
        if(!dialog.open)return;
        if(zip)await writer.add(String(n+1).padStart(Math.max(4,String(pages.length).length),'0')+'.png',blob);
        else writer.add(blob,page.text);
        progress.value=n+1;
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(!dialog.open)return;
      MailCapture.download(writer.finish(),file+(zip?'-'+pixels.width+'x'+pixels.height+'.zip':'.pdf'));
      toast(zip?'Saved '+pages.length+' PNGs in one ZIP':'Conversation saved as PDF');
    }finally{
      stage.remove();busy=false;
      if(dialog.open)dialog.close();
    }
  }
  function start(i,format) {
    if(!current(i)||busy)return;
    return StudioAccess.requireDownload(async()=>{
      try{await exportFile(i,format)}catch(error){failure(error)}
    });
  }
  return Object.freeze({controls,start});
})();
