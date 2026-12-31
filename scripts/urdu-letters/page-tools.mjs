/**
 * Runs inside the page. It paints only the Urdu letters, black on white, and
 * can then take away everything that cuts them, without moving anything.
 */
export function installTools() {
  const URDU = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFC]/;
  const STYLE = `
    *, *::before, *::after, *::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; box-shadow: none !important;
      text-decoration-color: transparent !important; border-color: transparent !important; outline-color: transparent !important; caret-color: transparent !important;
      background-image: none !important; background-color: transparent !important; filter: none !important; transition: none !important; animation: none !important; }
    ::backdrop { background: #fff !important; }
    html, [data-solid] { background-color: #fff !important; }
    svg:not([data-ink]), video { visibility: hidden !important; }
    img { object-position: -9999px 0 !important; background-color: #fff !important; }
    [data-ink], [data-ink-before]::before, [data-ink-placeholder]::placeholder, select[data-ink] option { color: #000 !important; -webkit-text-fill-color: #000 !important; }
    svg[data-ink], svg[data-ink] * { fill: #000 !important; }
    html[data-uncut], html[data-uncut] * { background-color: transparent !important; }
    html[data-uncut] [data-after-end], html[data-uncut] [data-after-end] * { color: transparent !important; -webkit-text-fill-color: transparent !important; }`;
  /** A form with a field called "style" hides its own. */
  const styleOf = (element) => (element instanceof HTMLElement ? Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'style').get.call(element) : element['style']);
  const alpha = (color) => (color === 'transparent' ? 0 : Number(color.match(/rgba\(.*, ([\d.]+)\)|\/ ([\d.]+)\)/)?.slice(1).find(Boolean) ?? 1));
  const isSeen = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !element.closest('.sr-only, [class*="max-sm:sr-only"]:not(:hover)') && element.getBoundingClientRect().width > 1;
  const inks = () => [...document.querySelectorAll('[data-ink], [data-ink-before], [data-ink-placeholder]')];
  const place = () => inks().map((element) => { const box = element.getBoundingClientRect(); return [box.x, box.y, box.width, box.height].map((number) => Math.round(number * 2) / 2); });

  /** Everything around the letters that may cut them. */
  const clippers = () => [...new Set(inks().flatMap((element) => { const list = []; for (let one = element; one && one !== document.body; one = one.parentElement) list.push(one); return list; }))];

  /** `clip` cuts exactly like `hidden`, but its edge can be moved outwards later without touching anything else. */
  function clipInstead() {
    for (const element of clippers()) {
      const style = getComputedStyle(element);
      if (element.matches('svg, input, select, textarea') || (style.overflowX === 'visible' && style.overflowY === 'visible')) continue;
      const before = place();
      const [width, height] = [style.minWidth, style.minHeight].map((least) => (least === 'auto' ? '0' : least));
      Object.assign(styleOf(element), { overflow: 'clip', minWidth: width, minHeight: height, ...(style.display === 'block' ? { display: 'flow-root' } : {}) });
      if (JSON.stringify(place()) !== JSON.stringify(before)) { throw new Error(`Cannot measure ${window.letters.name(element)}`); }
    }
  }

  function markSolid() {
    for (const element of document.querySelectorAll('body, body *')) element.toggleAttribute('data-solid', alpha(getComputedStyle(element).backgroundColor) > 0.9);
    return [...document.querySelectorAll('body, body *')].map((element) => (element.hasAttribute('data-solid') ? 1 : 0)).join('');
  }

  /** Scrolling cuts letters at the edges of its window on purpose, so everything that scrolls is opened to its full size. */
  function openScrollers(root) {
    for (const element of root.querySelectorAll('*')) {
      const style = getComputedStyle(element);
      // A bar that stays at the top covers texts only while they pass under it.
      if (style.position === 'sticky') Object.assign(styleOf(element), { position: 'relative', top: 'auto' });
      if (element.matches('textarea')) Object.assign(styleOf(element), { resize: 'none', height: `${Math.max(element.offsetHeight, element.scrollHeight + 4)}px` });
      if (!/auto|scroll/.test(style.overflowY + style.overflowX) || element.matches('textarea')) continue;
      Object.assign(styleOf(element), { maxHeight: 'none', height: 'auto' });
      if (element.scrollWidth > element.clientWidth + 1) styleOf(element).minWidth = `${element.scrollWidth}px`;
    }
  }

  /** Lines a clamp hides must not show at all; the check takes their letters as unwanted ink. */
  function markHiddenLines(root) {
    for (const box of root.querySelectorAll('*')) {
      const style = getComputedStyle(box);
      if (style.webkitLineClamp === 'none' || !isSeen(box)) continue;
      const end = box.getBoundingClientRect().bottom - parseFloat(style.paddingBottom);
      const texts = [];
      for (const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); walker.nextNode();) texts.push(walker.currentNode);
      for (const text of texts) {
        for (const { index } of text.data.matchAll(/\S+/g)) {
          const range = new Range();
          range.setStart(text, index);
          range.setEnd(text, index + 1);
          const line = range.getBoundingClientRect();
          if ((line.top + line.bottom) / 2 < end) continue;
          const rest = text.splitText(index);
          const span = document.createElement('span');
          span.dataset.afterEnd = '';
          rest.replaceWith(span);
          span.append(rest);
          if (alpha(getComputedStyle(span).color)) span.dataset.ink = '';
          break;
        }
      }
    }
  }

  window.letters = {
    prepare(rootName) {
      const root = rootName ? document.querySelector(rootName) : document.body;
      openScrollers(root);
      markHiddenLines(root);
      for (const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); walker.nextNode();) {
        const parent = walker.currentNode.parentElement;
        if (parent.matches('script, style, option, textarea') || !URDU.test(walker.currentNode.data)) continue;
        if (isSeen(parent) && alpha(getComputedStyle(parent).color)) parent.dataset.ink = '';
      }
      for (const element of root.querySelectorAll('input, textarea, select')) {
        if (!isSeen(element) || element.matches('[type=checkbox], [type=radio], [type=file], [type=date]')) continue;
        if (URDU.test(element.matches('select') ? element.selectedOptions[0]?.text : element.value)) element.dataset.ink = '';
        else if (!element.value && URDU.test(element.placeholder)) element.dataset.inkPlaceholder = '';
      }
      for (const element of root.querySelectorAll('[data-label]')) if (URDU.test(element.dataset.label) && isSeen(element) && getComputedStyle(element, '::before').content !== 'none') element.dataset.inkBefore = '';
      // The names of the prayers and of the language, drawn as shapes.
      for (const word of root.querySelectorAll('[data-prayer] svg, header button svg')) if (isSeen(word)) word.dataset.ink = '';
      clipInstead();
      return inks().length;
    },
    /** What the picture depends on in one theme. */
    look(isDark) {
      document.documentElement.classList.toggle('dark', isDark);
      return markSolid() + JSON.stringify(place());
    },
    paint() {
      // Clocks and slides stand still.
      for (let id = setTimeout(() => undefined); id > 0; id--) clearInterval(id);
      document.head.append(Object.assign(document.createElement('style'), { id: 'only-letters', textContent: STYLE }));
      document.documentElement.toggleAttribute('data-uncut', false);
    },
    /** Returns the texts that moved: for them the comparison would say nothing. */
    uncut() {
      const before = place();
      for (const element of clippers()) {
        const style = getComputedStyle(element);
        if (element.matches('input, select, textarea')) {
          const more = Object.fromEntries(['Top', 'Bottom'].flatMap((side) => [[`padding${side}`, `${parseFloat(style[`padding${side}`]) + 40}px`], [`margin${side}`, `${parseFloat(style[`margin${side}`]) - 40}px`]]));
          Object.assign(styleOf(element), { height: `${element.offsetHeight + 80}px`, ...more });
        } else if (element.matches('svg')) styleOf(element).overflow = 'visible';
        else for (const [name, value] of [['overflow-clip-margin', '400px'], ['clip-path', 'none'], ['mask', 'none']]) styleOf(element).setProperty(name, value, 'important');
      }
      document.documentElement.toggleAttribute('data-uncut', true);
      const after = place();
      return inks().filter((element, index) => !element.matches('input, select, textarea') && before[index].some((number, side) => Math.abs(number - after[index][side]) > 0.5)).map((element) => window.letters.name(element));
    },
    /** Urdu in several lines with the low line height of English: nothing is cut, but the lines run into each other. */
    tight() {
      return inks().filter((element) => !element.matches('svg, input, select, textarea, [data-ink-before]') && getComputedStyle(element).display !== 'contents').filter((element) => {
        const style = getComputedStyle(element);
        const lines = new Set([...element.childNodes].filter((node) => node.nodeType === 3 && URDU.test(node.data)).flatMap((node) => { const range = new Range(); range.selectNodeContents(node); return [...range.getClientRects()].map((box) => Math.round(box.top / 8)); }));
        return lines.size > 1 && parseFloat(style.lineHeight) / parseFloat(style.fontSize) < 1.6;
      }).map((element) => window.letters.name(element));
    },
    /** The text a cut place belongs to. */
    nameAt(x, y) {
      let best = { distance: Infinity };
      for (const element of inks()) {
        const range = new Range();
        range.selectNodeContents(element);
        const boxes = element.matches('svg, input, select, textarea') || !element.firstChild ? [element.getBoundingClientRect()] : [...range.getClientRects()];
        for (const box of boxes) {
          const distance = Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));
          if (distance <= best.distance) best = { distance, element };
        }
      }
      return best.element ? window.letters.name(best.element) : '?';
    },
    name(element) {
      const owner = element.closest('[data-prayer]')?.dataset.prayer;
      const around = [];
      for (let one = element; one && one !== document.body && around.length < 3; one = one.parentElement) around.push(`${one.localName}${one.getAttribute('class') ? `.${one.getAttribute('class').split(' ').slice(0, 5).join('.')}` : ''}`);
      return `${owner ? `prayer name ${owner}` : `"${(element.value ?? element.textContent ?? '').trim().slice(0, 40) || element.dataset.label || element.placeholder || 'word on the button'}"`} in ${around.join(' < ')}`;
    }
  };
}
