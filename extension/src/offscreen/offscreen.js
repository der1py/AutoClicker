const alarm = document.querySelector('audio');
let playingToken;

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.target !== 'audio' || sender.tab) {
    return;
  }

  if (message.type === 'stop' && playingToken === message.token) {
    alarm.pause();
    playingToken = undefined;
  }

  if (message.type === 'play') {
    playingToken = message.token;
    alarm.currentTime = 0;
    alarm.play().then(
      () => respond({ ok: true }),
      (error) => respond({ error: String(error) })
    );
    return true;
  }
});
