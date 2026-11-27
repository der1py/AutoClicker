(() => {
  if (location.origin !== 'https://student.iclicker.com') {
    throw new Error('Run the recorder on the iClicker Student web app.');
  }

  const root = document.querySelector('app-root');
  if (!root || window.autoClickerCapture) {
    throw new Error('Wait for iClicker to load, or stop the recorder already running.');
  }

  const captures = [];
  const imagePaths = new Map();
  const inertDocument = document.implementation.createHTMLDocument();
  const maxCaptures = 150;
  const omittedTags = new Set(['script', 'style', 'svg', 'iframe', 'object', 'embed', 'link', 'template']);
  const safeAttributes = /^(class|role|hidden|disabled|checked|required|type|tabindex|aria-(hidden|disabled|pressed|checked|selected|expanded|live))$/;
  const uiText = /^(?:Question \d+(?: of \d+)?|[A-E]|Answer|Your Answer|Correct Answer|All Results|Next Question|Previous Question|Submit|Send Answer|Multiple Choice|Multiple Answer|Short Answer|Numeric|Target|Formula\/Symbol|Poll (?:Ended|Closed)|Quiz Ended|You're checked in!)$/i;
  let scheduled;
  let previous;

  function safeLabel(value) {
    const label = value.trim().replace(/\s+/g, ' ');
    return uiText.test(label) ? label : '[redacted]';
  }

  function sanitize(node, deep = true) {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent.trim() ? inertDocument.createTextNode(safeLabel(node.textContent)) : null;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || omittedTags.has(node.localName)) {
      return null;
    }

    const clean = inertDocument.createElement(node.localName);
    for (const { name, value } of node.attributes) {
      if (safeAttributes.test(name) ||
          (name === 'id' && /^(multiple-choice-[a-e]|status-text-container-id)$/i.test(value))) {
        clean.setAttribute(name, value);
      } else if (name === 'alt' || name === 'aria-label') {
        clean.setAttribute(name, value ? safeLabel(value) : '');
      } else if (name === 'src' && node.localName === 'img' && value.trim()) {
        let path = value;
        try {
          const url = new URL(value, location.href);
          // Compare paths within this recording without exposing them or their query strings.
          path = url.origin + url.pathname;
        } catch {
          // A malformed URL still gets a placeholder.
        }
        if (!imagePaths.has(path)) {
          imagePaths.set(path, imagePaths.size + 1);
        }
        clean.setAttribute('data-capture-image', String(imagePaths.get(path)));
      }
    }

    if (deep) {
      for (const child of node.childNodes) {
        const sanitized = sanitize(child);
        if (sanitized) clean.append(sanitized);
      }
    }
    return clean;
  }

  function record() {
    const main = root.querySelector('main');
    if (!main || captures.length >= maxCaptures) return;

    let host = main.parentElement;
    while (host && host !== root && !host.localName.startsWith('app-')) {
      host = host.parentElement;
    }
    const activity = sanitize(host ?? root, false);
    activity.append(sanitize(main));
    const html = activity.outerHTML.replace(/ data-capture-image="(\d+)"/g, ' src="https://example.invalid/image-$1"');
    if (html === previous) return;

    previous = html;
    captures.push({ sequence: captures.length + 1, html });
    if (captures.length === maxCaptures) {
      observer.disconnect();
      console.info('AutoClicker recorder reached 150 snapshots. Run autoClickerCapture.stop() to download them.');
    }
  }

  const observer = new MutationObserver(() => {
    if (scheduled !== undefined) return;
    scheduled = setTimeout(() => {
      scheduled = undefined;
      record();
    }, 120);
  });

  function stop() {
    observer.disconnect();
    clearTimeout(scheduled);
    record();
    delete window.autoClickerCapture;

    const file = new Blob([JSON.stringify({ captures }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'iclicker-captures.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    console.info(`Saved ${captures.length} iClicker snapshots.`);
  }

  window.autoClickerCapture = { stop };
  record();
  observer.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
  console.info('AutoClicker recorder is running. Run autoClickerCapture.stop() to download the captures.');
})();
