function readOpenPoll(root) {
  const question = root.querySelector('app-poll main app-multiple-choice-question');
  if (!question || question.closest('[hidden], [aria-hidden="true"]')) {
    return null;
  }

  const answer = question.querySelector(
    'button[id^="multiple-choice-"]:enabled:not([aria-disabled="true"])'
  );
  const image = question.querySelector('.question-image-container img[alt][src]');
  const number = image?.alt.match(/^Question\s+(\d+)$/i)?.[1];
  if (!answer || !number || !image.getAttribute('src').trim()) {
    return null;
  }

  let url;
  try {
    url = new URL(image.src);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') {
    return null;
  }

  return `${number} ${url.origin}${url.pathname}`;
}
