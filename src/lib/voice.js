let cachedVoices = [];

function loadVoices() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }
  const voices = window.speechSynthesis.getVoices();
  if (voices.length) {
    cachedVoices = voices;
  }
  return cachedVoices;
}

export function warmUpVoices() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  loadVoices();
  if ("onvoiceschanged" in window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => {
      loadVoices();
    };
  }
}

function pickTurkishFemaleVoice() {
  const voices = loadVoices();
  if (!voices.length) return null;

  const trVoices = voices.filter((v) =>
    v.lang.toLowerCase().replace("_", "-").startsWith("tr")
  );
  if (!trVoices.length) return null;

  // Bilinen Türkçe kadın sesleri (Windows / macOS / Chrome)
  const female = trVoices.find((v) =>
    /emel|yelda|filiz|seda|deniz|aylin|zeynep|sibel|eda|selin|female|kadın|kadin/i.test(
      v.name
    )
  );
  if (female) return { voice: female, isFemaleMatch: true };

  // Erkek olmayan ilk Türkçe sesi seç (Ahmet / Tolga / Mehmet hariç)
  const notMale = trVoices.find(
    (v) => !/ahmet|tolga|mehmet|cem|kerem|male|erkek/i.test(v.name)
  );
  if (notMale) return { voice: notMale, isFemaleMatch: false };

  return { voice: trVoices[0], isFemaleMatch: false };
}

export function stopNese() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
}

export function speakNese(text, { enabled = true, rate = 1.02 } = {}) {
  if (!enabled || !text) return;
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

  const synth = window.speechSynthesis;
  synth.cancel();
  if (synth.paused) synth.resume();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "tr-TR";
  utterance.rate = rate;
  utterance.volume = 1;

  const picked = pickTurkishFemaleVoice();
  if (picked?.voice) {
    utterance.voice = picked.voice;
    // Doğal kadın sesi yoksa pitch'i biraz yükselterek kadın tonuna yaklaştır
    utterance.pitch = picked.isFemaleMatch ? 1.06 : 1.28;
  } else {
    utterance.pitch = 1.28;
  }

  synth.speak(utterance);
}