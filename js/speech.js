let supported = null;

export function isTTSAvailable() {
  if (supported !== null) return supported;
  supported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  return supported;
}

export function speak(text, rate = 0.8) {
  if (!isTTSAvailable()) return Promise.resolve();

  return new Promise((resolve) => {
    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.pitch = 1.1;
    utterance.lang = 'en-US';
    utterance.onend = resolve;
    utterance.onerror = resolve;

    const voices = speechSynthesis.getVoices();
    if (voices.length > 0) {
      const english = voices.find(v => v.lang.startsWith('en'));
      if (english) utterance.voice = english;
    }

    speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking() {
  if (isTTSAvailable()) {
    speechSynthesis.cancel();
  }
}
