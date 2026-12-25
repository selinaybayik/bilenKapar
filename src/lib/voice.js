let cachedVoices = [];
let activeUtterance = null;
let speakTimer = null;
let voicesListenerAttached = false;

function getSynth() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  return window.speechSynthesis;
}

function loadVoices() {
  const synth = getSynth();
  if (!synth) return [];
  const voices = synth.getVoices();
  if (voices && voices.length) {
    cachedVoices = voices;
  }
  return cachedVoices;
}

export function warmUpVoices() {
  const synth = getSynth();
  if (!synth) return;

  loadVoices();

  if (!voicesListenerAttached) {
    voicesListenerAttached = true;
    const handleVoicesChanged = () => loadVoices();

    if (typeof synth.addEventListener === "function") {
      synth.addEventListener("voiceschanged", handleVoicesChanged);
    } else if ("onvoiceschanged" in synth) {
      synth.onvoiceschanged = handleVoicesChanged;
    }
  }
}

function pickTurkishFemaleVoice() {
  const voices = loadVoices();
  if (!voices.length) return null;

  const trVoices = voices.filter((v) =>
    (v.lang || "").toLowerCase().replace("_", "-").startsWith("tr")
  );
  if (!trVoices.length) return null;

  // Bilinen Türkçe kadın sesleri (Windows / macOS / iOS / Android)
  const female = trVoices.find((v) =>
    /emel|yelda|filiz|seda|deniz|aylin|zeynep|sibel|eda|selin|female|kadın|kadin/i.test(
      v.name || ""
    )
  );
  if (female) return { voice: female, isFemaleMatch: true };

  // Erkek olmayan ilk Türkçe sesi seç
  const notMale = trVoices.find(
    (v) => !/ahmet|tolga|mehmet|cem|kerem|male|erkek/i.test(v.name || "")
  );
  if (notMale) return { voice: notMale, isFemaleMatch: false };

  return { voice: trVoices[0], isFemaleMatch: false };
}

export function stopNese() {
  if (speakTimer) {
    clearTimeout(speakTimer);
    speakTimer = null;
  }
  activeUtterance = null;
  const synth = getSynth();
  if (!synth) return;
  try {
    synth.cancel();
  } catch {
    // Sessizce geç
  }
}

export function speakNese(text, { enabled = true, rate = 1.02 } = {}) {
  if (!enabled || !text) return;
  const synth = getSynth();
  if (!synth) return;

  warmUpVoices();

  if (speakTimer) {
    clearTimeout(speakTimer);
    speakTimer = null;
  }

  const wasActive = synth.speaking || synth.pending;
  if (wasActive) {
    try {
      synth.cancel();
    } catch {
      // Sessizce geç
    }
  }

  const runSpeak = () => {
    try {
      if (synth.paused) {
        synth.resume();
      }
    } catch {
      // Sessizce geç
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "tr-TR";
    utterance.rate = rate;
    utterance.volume = 1;

    const picked = pickTurkishFemaleVoice();
    if (picked?.voice) {
      utterance.voice = picked.voice;
      utterance.pitch = picked.isFemaleMatch ? 1.06 : 1.2;
    } else {
      utterance.pitch = 1.15;
    }

    utterance.onend = () => {
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
    };
    utterance.onerror = () => {
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
    };

    activeUtterance = utterance;
    synth.speak(utterance);
  };

  // Mobilde cancel() hemen ardından speak() çağrısı sesi yutabiliyor
  if (wasActive) {
    speakTimer = setTimeout(runSpeak, 90);
  } else {
    runSpeak();
  }
}