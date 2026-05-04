import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

interface FocusCtx {
  depth: number;
  isModalActiveRef: React.MutableRefObject<boolean>;
  claim: () => void;
  release: () => void;
}

const defaultRef = { current: false };
const FocusContext = createContext<FocusCtx>({ depth: 0, isModalActiveRef: defaultRef, claim: () => {}, release: () => {} });

export function FocusProvider({ children }: { children: React.ReactNode }) {
  const [depth, setDepth] = useState(0);
  const isModalActiveRef = useRef(false);
  const claim = useCallback(() => {
    isModalActiveRef.current = true;
    setDepth((d) => d + 1);
  }, []);
  const release = useCallback(() => {
    setDepth((d) => {
      const next = d - 1;
      isModalActiveRef.current = next > 0;
      return next;
    });
  }, []);
  return <FocusContext.Provider value={{ depth, isModalActiveRef, claim, release }}>{children}</FocusContext.Provider>;
}

// True only when no modal has claimed focus — used by App to gate its useInput.
export function useAppHasFocus(): boolean {
  return useContext(FocusContext).depth === 0;
}

// A stable ref that is true whenever any modal is active — safe to read inside
// setInterval/setTimeout closures without going stale.
export function useIsModalActiveRef(): React.MutableRefObject<boolean> {
  return useContext(FocusContext).isModalActiveRef;
}

// Called by every modal on mount. Claims focus (suppressing App's input handler)
// and returns a ref that becomes true after 50ms, draining any buffered keystrokes
// that arrived before the modal was visible.
export function useModalFocus(): React.MutableRefObject<boolean> {
  const { claim, release } = useContext(FocusContext);
  const ready = useRef(false);

  useEffect(() => {
    claim();
    const t = setTimeout(() => { ready.current = true; }, 50);
    return () => {
      clearTimeout(t);
      ready.current = false;
      release();
    };
  }, []);

  return ready;
}
