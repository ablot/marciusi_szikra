import { useCallback, useEffect, useRef, useState } from 'react';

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

      const norm = (lang: string) => lang.toLowerCase().replace(/_/g, '-');
      const isHuHu = (v: SpeechSynthesisVoice) => norm(v.lang) === 'hu-hu';
      const isHu = (v: SpeechSynthesisVoice) => norm(v.lang).startsWith('hu');

      const match =
        voices.find((v) => v.localService && isHuHu(v)) ??
        voices.find((v) => v.localService && isHu(v)) ??
        voices.find(isHuHu) ??
        voices.find(isHu) ??
        null;
      setHuVoice(match);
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
        const utter = new SpeechSynthesisUtterance(text);
        if (huVoice) {
          utter.voice = huVoice;
          utter.lang = huVoice.lang.replace(/_/g, '-') || 'hu-HU';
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
    isSpeaking,
    speak,
    stop,
  };
}
