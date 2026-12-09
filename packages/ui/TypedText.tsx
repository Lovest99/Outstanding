import React, { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from './cn';

export interface TypedTextProps {
  phrases: string[];
  typingSpeedMs?: number;
  deletingSpeedMs?: number;
  pauseMs?: number;
  className?: string;
  showCaret?: boolean;
  onPhraseChange?: (index: number, phrase: string) => void;
}

export function TypedText({
  phrases,
  typingSpeedMs = 52,
  deletingSpeedMs = 30,
  pauseMs = 2100,
  className,
  showCaret = true,
  onPhraseChange,
}: TypedTextProps) {
  const phrasesKey = phrases.join('\u0000');
  const safePhrases = useMemo(
    () => (phrases.length > 0 ? phrases : ['']),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [phrasesKey]
  );

  const [phraseIdx, setPhraseIdx] = useState(0);
  const [charCount, setCharCount] = useState(safePhrases[0]?.length ?? 0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const onPhraseChangeRef = useRef(onPhraseChange);
  onPhraseChangeRef.current = onPhraseChange;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const current = safePhrases[phraseIdx] ?? '';
    onPhraseChangeRef.current?.(phraseIdx, current);
  }, [phraseIdx, safePhrases]);

  useEffect(() => {
    if (safePhrases.length <= 1) return;

    if (reducedMotion) {
      const interval = window.setInterval(() => {
        setPhraseIdx((idx) => (idx + 1) % safePhrases.length);
      }, Math.max(pauseMs + 1000, 3200));
      return () => window.clearInterval(interval);
    }

    const current = safePhrases[phraseIdx] ?? '';
    let delay = typingSpeedMs;

    if (!isDeleting && charCount >= current.length) {
      delay = pauseMs;
    } else if (isDeleting && charCount === 0) {
      delay = 280;
    } else if (isDeleting) {
      delay = deletingSpeedMs;
    }

    const timer = window.setTimeout(() => {
      if (!isDeleting) {
        if (charCount < current.length) {
          setCharCount((c) => c + 1);
        } else {
          setIsDeleting(true);
        }
      } else {
        if (charCount > 0) {
          setCharCount((c) => c - 1);
        } else {
          setIsDeleting(false);
          setPhraseIdx((idx) => (idx + 1) % safePhrases.length);
        }
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    charCount,
    deletingSpeedMs,
    isDeleting,
    pauseMs,
    phraseIdx,
    reducedMotion,
    safePhrases,
    typingSpeedMs,
  ]);

  const currentPhrase = safePhrases[phraseIdx] ?? '';
  const visibleText = reducedMotion ? currentPhrase : currentPhrase.slice(0, charCount);

  return (
    <span className="inline-flex items-baseline">
      <span className="sr-only">{safePhrases[0]}</span>
      <span aria-hidden="true" aria-live="off" className={cn(className)}>
        {visibleText || '\u200B'}
      </span>
      {showCaret && !reducedMotion && (
        <span className="typing-caret" aria-hidden="true" />
      )}
    </span>
  );
}
