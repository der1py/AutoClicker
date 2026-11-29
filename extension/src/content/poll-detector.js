const pollRules = [
  ['app-multiple-choice-question', '.answer-controls-container button[id^="multiple-choice-"]:enabled'],
  ['app-multiple-answer-question', '.answer-controls-container button[id^="multiple-answer-"]:enabled'],
  ['app-short-answer-question', '.answer-controls-container textarea:enabled:not([readonly])'],
  ['app-target-answer-question', 'app-target [role="application"][tabindex="0"]:has(canvas)']
];
const hiddenScreen = '[hidden], [aria-hidden="true"]';
const pollResults = 'app-question-result, app-multiple-choice-question-result';
const waitingScreen = '.unified-home-container';
const joinedActivityList = 'app-home > main > .unified-home-activity-container';
const quizEndedScreen = '.quiz-end-container';
const quizScreen = 'app-quiz, app-quiz-status';
const courseOverview = 'app-course, .course-join-container #btnJoin';

function findVisible(root, selector, excluded = hiddenScreen) {
  return Array.from(root.querySelectorAll(selector)).find(element => !element.closest(excluded));
}

function readPollIdentity(question) {
  const image = question.querySelector('.question-image-container img[alt][src]');
  const number = image?.alt.match(/^Question\s+(\d{1,10})$/i)?.[1];
  if (!number || !image.getAttribute('src').trim()) {
    return { number };
  }

  let url;
  try {
    url = new URL(image.src);
  } catch {
    return { number };
  }
  if (url.protocol !== 'https:') {
    return { number };
  }

  return { number, key: `${number} ${url.origin}${url.pathname}` };
}

function readLegacyOpenPoll(root) {
  const question = root.querySelector('app-poll main app-multiple-choice-question');
  if (!question || question.closest(hiddenScreen)) {
    return null;
  }
  const answer = question.querySelector(
    'button[id^="multiple-choice-"]:enabled:not([aria-disabled="true"])'
  );
  const identity = readPollIdentity(question);
  return answer && identity.key ? { question, ...identity } : null;
}

function readOpenPoll(root) {
  const container = findVisible(root, 'app-poll main .question-type-container');
  if (container) {
    for (const [component, answerControl] of pollRules) {
      const question = findVisible(container, component);
      if (question && findVisible(question, answerControl, `${hiddenScreen}, [aria-disabled="true"]`)) {
        return { question, ...readPollIdentity(question) };
      }
    }
  }
  return readLegacyOpenPoll(root);
}

function readOpenQuiz(root) {
  const header = findVisible(root, 'main .quiz-question-header', `${hiddenScreen}, app-poll, ${quizEndedScreen}`);
  const number = header?.textContent.trim().match(/^Question\s+(\d{1,10})\s+of\s+\d+\b/i)?.[1];
  return number ? { number } : null;
}

function readClassJoined(root) {
  if (findVisible(root, `${waitingScreen}, ${joinedActivityList}, app-poll main, ${pollResults}, ${quizScreen}, ${quizEndedScreen}`) ||
      readOpenQuiz(root)) {
    return true;
  }
  // iClicker can hide or disable its Join button until the instructor starts class.
  return root.querySelector(courseOverview) ? false : null;
}

function describeStudentScreen(root) {
  const openPoll = readOpenPoll(root);
  if (openPoll) {
    return openPoll.number ? `Open poll · Question ${openPoll.number}` : 'Open poll';
  }
  if (findVisible(root, pollResults)) {
    return 'Poll results';
  }
  const openQuiz = readOpenQuiz(root);
  if (openQuiz) {
    return `Open quiz · Question ${openQuiz.number}`;
  }
  if (findVisible(root, quizEndedScreen)) {
    return 'Quiz ended';
  }
  if (findVisible(root, quizScreen)) {
    return 'Quiz';
  }
  if (findVisible(root, waitingScreen)) {
    return 'Waiting for an activity';
  }
  if (findVisible(root, joinedActivityList)) {
    return 'Activity list';
  }
  if (root.querySelector(courseOverview)) {
    return 'Course overview';
  }
  if (root.querySelector('app-poll')) {
    return 'Poll screen. The detector could not identify an open question.';
  }
  return 'Unrecognized screen';
}
