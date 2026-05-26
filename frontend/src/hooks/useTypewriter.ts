import { useEffect, useRef, useState } from "react";

// Reveals `target` character-by-character at a steady pace.
// Works for both live-streamed text (target grows over time) and one-shot
// text (target is set in full), so the UI always feels like it's typing.
// When target is cleared to "", displayed also resets to "".
export function useTypewriter(
  target: string,
  charsPerTick = 2,
  tickMs = 20
): { displayed: string; done: boolean } {
  const [displayed, setDisplayed] = useState("");
  const targetRef = useRef(target);

  useEffect(() => {
    targetRef.current = target;
    if (!target) setDisplayed("");
  }, [target]);

  useEffect(() => {
    const interval = setInterval(() => {
      setDisplayed((curr) => {
        if (curr.length >= targetRef.current.length) return curr;
        return targetRef.current.slice(0, curr.length + charsPerTick);
      });
    }, tickMs);
    return () => clearInterval(interval);
  }, [charsPerTick, tickMs]);

  return { displayed, done: displayed.length >= target.length };
}
