// Local PNG export for a single phone or web mailbox. The editor stays untouched.
(() => {
  'use strict';

  function download(blob,filename){return StudioAccess.deliver(()=>saveBlob(blob,filename));}
  function saveBlob(blob, filename) {
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = filename;
    link.href = href;
    document.body.append(link);
    try {
      link.click();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 60000);
    }
  }

  function dimensions(screen, width, height, full) {
    const rect = screen.getBoundingClientRect();
    const logicalWidth = parseFloat(screen.style.width) || screen.offsetWidth;
    let logicalHeight = parseFloat(screen.style.height) || screen.offsetHeight;
    if (!rect.width || !rect.height || !logicalWidth || !logicalHeight) {
      throw new Error('Open the mailbox preview before saving it.');
    }
    if (![width, height].every(n => Number.isSafeInteger(n) && n > 0)) {
      throw new Error('Choose positive whole numbers for the screenshot width and height.');
    }

    const scroller = screen.querySelector('.mail-scroll');
    const content = scroller?.querySelector('.mail-content');
    if (full && content) {
      // Rectangle measurements include the preview transform. scrollHeight and
      // clientHeight do not, but they round to whole logical pixels.
      const scale = rect.height / logicalHeight;
      const difference = content.getBoundingClientRect().height - scroller.getBoundingClientRect().height;
      const overflow = Math.max(0, scroller.scrollHeight - scroller.clientHeight,
        Math.round(difference / scale * 64) / 64);
      const extra = Math.ceil(overflow * height / logicalHeight);
      logicalHeight += extra * logicalHeight / height;
      height += extra;
    }

    // Large captures need both a decoded image and a separate canvas in memory.
    if (width > 32767 || height > 32767 || width * height > 64 * 1024 * 1024) {
      throw new Error(full
        ? 'The full mailbox is too tall for one PNG. Reduce the output width or save the visible screen.'
        : 'This PNG is too large for the browser. Reduce the output dimensions and try again.');
    }
    return {width, height, logicalWidth, logicalHeight, scrollTop: full ? 0 : (scroller?.scrollTop || 0)};
  }

  function snapshot(screen, frame) {
    const {width, height, logicalWidth, logicalHeight, scrollTop} = frame;
    const copy = screen.cloneNode(true);
    Object.assign(copy.style, {
      position: 'relative', inset: 'auto', width: '100%', height: '100%', transform: 'none',
      overflow: 'hidden', margin: '0', borderRadius: '0', boxShadow: 'none'
    });
    // XML serialization otherwise records the initial search text only.
    const selector = 'input.mail-search, .mail-search input';
    const fields = screen.querySelectorAll(selector);
    copy.querySelectorAll(selector).forEach((input, i) => input.setAttribute('value', fields[i].value));
    copy.querySelectorAll('[data-omit]').forEach(node => node.remove());
    const scroller = copy.querySelector('.mail-scroll');
    if (scroller) {
      scroller.style.overflow = 'hidden';
      if (frame.clipHeight!=null) scroller.style.clipPath='inset(0 0 max(0px, calc(100% - '+frame.clipHeight+'px)) 0)';
      const content = scroller.querySelector('.mail-content');
      if (content) content.style.transform = 'translateY(' + -scrollTop + 'px)';
    }

    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'width:100%;height:100%;overflow:hidden;';
    const style = document.createElement('style');
    style.textContent = window.mailExportCSS;
    wrapper.append(style, copy);
    const html = new XMLSerializer().serializeToString(wrapper)
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '\ufffd');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"
      viewBox="0 0 ${logicalWidth} ${logicalHeight}" preserveAspectRatio="none">
      <foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
  }

  function imageFromSVG(svg) {
    // A self-contained data URL avoids foreignObject canvas taint on file://.
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      const image = new Image();
      reader.onerror = image.onerror = () => reject(new Error(
        'Unable to draw this preview. Try a smaller image or open Mail Studio in Chrome.'));
      image.onload = () => resolve(image);
      reader.onload = () => { image.src = reader.result; };
      reader.readAsDataURL(new Blob([svg], {type: 'image/svg+xml;charset=utf-8'}));
    });
  }

  async function render(screen, frame, type = 'image/png') {
    const image = await imageFromSVG(snapshot(screen, frame));
    const canvas = document.createElement('canvas');
    canvas.width = frame.width;
    canvas.height = frame.height;
    try {
      const context = canvas.getContext('2d');
      if (!context) throw new Error('The browser could not allocate this PNG. Try a smaller size.');
      context.drawImage(image, 0, 0);
      StudioAccess.markCanvas(context);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, type, .96));
      if (!blob || blob.type!==type) throw new Error('The browser could not save the image. Try a smaller size.');
      return blob;
    } finally {
      canvas.width = canvas.height = 0;
    }
  }

  async function save(screen, {width, height, full = false, filename = 'mail.png'}) {
    if (!window.mailExportCSS) throw new Error('Missing preview styles. Open the complete Mail Studio package.');
    await document.fonts.ready;
    const frame = dimensions(screen, width, height, full);
    download(await render(screen, frame), filename);
    return {width: frame.width, height: frame.height};
  }
  window.MailCapture = Object.freeze({save, download, render});
})();
