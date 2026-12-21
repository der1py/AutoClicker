const alarm = document.querySelector('audio');
const audioContext = new AudioContext();
const gain = audioContext.createGain();
audioContext.createMediaElementSource(alarm).connect(gain).connect(audioContext.destination);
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
    gain.gain.value = Math.max(0, Math.min(200, message.volume ?? 100)) / 100;
    alarm.currentTime = 0;
    Promise.all([audioContext.resume(), alarm.play()]).then(
      () => respond({ ok: true }),
      (error) => respond({ error: String(error) })
    );
    return true;
  }
});
