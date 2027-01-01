import { useCallback, useEffect, useRef, useState } from 'react';

type TtsRule = {
  pattern: RegExp;
  replace: (match: string) => string;
};

// Non-native letters like `x` cause hu-HU TTS voices (e.g. macOS Tünde / Google magyar)
// to code-switch into English G2P. Rewriting to Hungarian `ksz` (/ks/) keeps display text unchanged.
const TTS_PRONUNCIATION_RULES: TtsRule[] = [
  {
    pattern: /(?<![A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüű])(pilvax)/gi,
    replace: (match) => {
      if (match === match.toUpperCase()) return 'PILVAKSZ';
      if (match[0] === match[0].toUpperCase()) return 'Pilvaksz';
      return 'pilvaksz';
    },
  },
];

export function normalizeHungarianForTts(text: string): string {
  return TTS_PRONUNCIATION_RULES.reduce((acc, rule) => acc.replace(rule.pattern, rule.replace), text);
}

function pickHungarianVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const norm = (lang: string) => lang.toLowerCase().replace(/_/g, '-');
  const isHuHu = (v: SpeechSynthesisVoice) => norm(v.lang) === 'hu-hu';
  const isHu = (v: SpeechSynthesisVoice) => norm(v.lang).startsWith('hu');

  return (
    voices.find((v) => v.localService && isHuHu(v)) ??
    voices.find((v) => v.localService && isHu(v)) ??
    voices.find(isHuHu) ??
    voices.find(isHu) ??
    null
  );
}

export function useHungarianSpeech() {
  const [huVoice, setHuVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [hasSpeechApi, setHasSpeechApi] = useState(false);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const speakTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setHasSpeechApi(true);

    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) setVoicesLoaded(true);
      setHuVoice(pickHungarianVoice(voices));
    };

    pickVoice();
    window.speechSynthesis.addEventListener('voiceschanged', pickVoice);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', pickVoice);
      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
        speakTimerRef.current = null;
      }
    };
  }, []);

  const stop = useCallback(() => {
    if (speakTimerRef.current !== null) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string, rate = 0.9) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      if (voicesLoaded && !huVoice) return;
      const synth = window.speechSynthesis;

      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
        speakTimerRef.current = null;
      }

      const startSpeak = () => {
        if (synth.paused) synth.resume();
        const activeVoice = huVoice ?? pickHungarianVoice(synth.getVoices());
        const utter = new SpeechSynthesisUtterance(normalizeHungarianForTts(text));
        if (activeVoice) {
          utter.voice = activeVoice;
          utter.lang = activeVoice.lang.replace(/_/g, '-') || 'hu-HU';
        } else {
          utter.lang = 'hu-HU';
        }
        utter.rate = rate;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        synth.speak(utter);
      };

      if (synth.speaking || synth.pending) {
        synth.cancel();
        speakTimerRef.current = window.setTimeout(() => {
          speakTimerRef.current = null;
          startSpeak();
        }, 30);
      } else {
        startSpeak();
      }
    },
    [huVoice, voicesLoaded]
  );

  return {
    hasHuVoice: hasSpeechApi && (Boolean(huVoice) || !voicesLoaded),
    voiceName: huVoice?.name ?? null,
    isSpeaking,
    speak,
    stop,
  };
}
