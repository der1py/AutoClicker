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

  return { number, key: `${number} ${url.origin}${url.pathname}` };
}

function describeStudentScreen(root) {
  const openPoll = readOpenPoll(root);
  if (openPoll) {
    return `Open poll · Question ${openPoll.number}`;
  }
  if (root.querySelector('app-question-result')) {
    return 'Poll results';
  }
  if (root.querySelector('app-quiz, app-quiz-status')) {
    return 'Quiz';
  }
  if (root.querySelector('app-home .unified-home-container')) {
    return 'Waiting for an activity';
  }
  if (root.querySelector('app-course')) {
    return 'Course overview';
  }
  if (root.querySelector('app-poll')) {
    return 'Poll screen. The detector could not identify an open question.';
  }
  return 'Unrecognized screen';
}
