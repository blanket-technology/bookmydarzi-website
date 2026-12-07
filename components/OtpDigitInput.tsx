"use client";

import { useEffect, useRef } from "react";

// Shared 6-box OTP input, extracted from app/login/page.tsx so the
// forgot-password flow (app/forgot-password/page.tsx) can reuse the exact
// same input behaviour (paste-fill, auto-advance, backspace-to-previous,
// auto-refocus on reject) instead of re-implementing it.
export default function OtpDigitInput({
  value,
  onChange,
  disabled,
  onComplete,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  onComplete?: (v: string) => void;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  useEffect(() => {
    if (value === "") refs.current[0]?.focus();
  }, [value]);

  const setDigit = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, "").slice(-1);
    const next = digits.slice();
    next[i] = d;
    const joined = next.join("").slice(0, 6);
    onChange(joined);
    if (d && i < 5) refs.current[i + 1]?.focus();
    if (joined.length === 6) onComplete?.(joined);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!text) return;
    e.preventDefault();
    onChange(text);
    refs.current[Math.min(text.length, 5)]?.focus();
    if (text.length === 6) onComplete?.(text);
  };

  return (
    <div className="flex justify-center gap-2.5">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !d && i > 0) refs.current[i - 1]?.focus();
          }}
          onPaste={handlePaste}
          inputMode="numeric"
          maxLength={1}
          autoFocus={i === 0}
          aria-label={`OTP digit ${i + 1} of 6`}
          className="h-14 w-11 rounded-xl border-2 border-black/10 bg-white text-center text-xl font-black text-ink outline-none transition focus:-translate-y-0.5 focus:border-ink focus:shadow-[0_0_0_4px_rgba(23,23,23,0.08)] disabled:opacity-50 sm:h-16 sm:w-12"
        />
      ))}
    </div>
  );
}
