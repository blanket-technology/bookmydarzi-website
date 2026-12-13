import { Check } from "lucide-react";

const STEPS = ["Bag", "Checkout", "Confirmation"] as const;

/**
 * Static (non-clickable) step indicator for the Cart -> Checkout ->
 * Confirmation journey - purely orientation, not a wizard/stepper, since
 * these are three separate pages (/cart, /checkout, the inline success
 * state on this same page), not steps within one multi-page flow a user
 * can jump between.
 */
export default function CheckoutSteps({ current }: { current: 0 | 1 | 2 }) {
  return (
    <div className="mb-8 flex items-center justify-center gap-2 sm:gap-3">
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <div key={label} className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2">
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-black transition-colors ${
                  done
                    ? "bg-[#171717] text-white"
                    : active
                      ? "border-2 border-[#171717] text-[#171717]"
                      : "border-2 border-black/10 text-gray-300"
                }`}
              >
                {done ? <Check size={12} /> : i + 1}
              </span>
              <span
                className={`text-xs font-bold uppercase tracking-wide sm:text-sm ${
                  active ? "text-[#171717]" : done ? "text-gray-500" : "text-gray-300"
                }`}
              >
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <span className={`h-px w-8 sm:w-16 ${done ? "bg-[#171717]" : "bg-black/10"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
