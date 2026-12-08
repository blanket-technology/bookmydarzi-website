"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, BadgeCheck, KeyRound, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
import OtpDigitInput from "@/components/OtpDigitInput";
import { getPasswordStrength } from "@/lib/passwordStrength";

const emailSchema = z.object({
  email: z.string().min(1, "Email is required").email("Enter a valid email address"),
});
type EmailFormValues = z.infer<typeof emailSchema>;

// Mirrors ResetPasswordRequest.validate_password (app/schemas/auth.py)
// exactly - min 6 chars, 1 uppercase, 1 digit - same rule already enforced
// client-side on signup (app/signup/page.tsx's detailsSchema).
const newPasswordSchema = z
  .object({
    new_password: z
      .string()
      .min(6, "Password must be at least 6 characters")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirm_password: z.string().min(1, "Please confirm your new password"),
  })
  .refine((v) => v.new_password === v.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });
type NewPasswordFormValues = z.infer<typeof newPasswordSchema>;

type Step = "email" | "otp" | "reset" | "done";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Bug fix: a "Code expires in" countdown and a "Resend OTP" countdown
  // showing different, seemingly-inconsistent remaining times is a real
  // reported issue elsewhere in this product's OTP screens - the root
  // cause in that class of bug is always two timers computed from
  // different starting points (e.g. one from "component mounted", one
  // from "OTP actually sent"), even though the backend's own
  // expires_in_seconds/cooldown_seconds (otp_verification_service.py's
  // build_otp_response) are both correctly derived from the same OTP
  // record. Both timers here are driven from that single API response,
  // both counting down via the same 1-second interval, so they can never
  // drift apart or show inconsistent numbers relative to each other.
  const [expiresInSeconds, setExpiresInSeconds] = useState(0);
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startTimers = (expiresIn: number, cooldown: number) => {
    setExpiresInSeconds(expiresIn);
    setResendCooldownSeconds(cooldown);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setExpiresInSeconds((prev) => Math.max(prev - 1, 0));
      setResendCooldownSeconds((prev) => Math.max(prev - 1, 0));
    }, 1000);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const emailForm = useForm<EmailFormValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "" },
  });

  const passwordForm = useForm<NewPasswordFormValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { new_password: "", confirm_password: "" },
  });
  const newPasswordValue = passwordForm.watch("new_password") ?? "";
  const passwordStrength = useMemo(() => getPasswordStrength(newPasswordValue), [newPasswordValue]);

  const onRequestOtp = async (values: EmailFormValues) => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/forgot-password-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: values.email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Could not send OTP.");
        return;
      }
      setEmail(values.email);
      setStep("otp");
      startTimers(data.expires_in_seconds ?? 300, data.cooldown_seconds ?? 60);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitOtp = async (code: string) => {
    if (code.length !== 6 || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/forgot-password-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp: code }),
      });
      const data = await res.json();
      if (!res.ok || !data.reset_token) {
        // Same UX as login's mobile-OTP step: clear the boxes on rejection
        // so the dead-end retry loop is obvious and the user can immediately
        // retype, instead of having to manually backspace through 6 digits.
        setOtp("");
        setError(data.message ?? "Invalid code. Please try again.");
        return;
      }
      setResetToken(data.reset_token);
      setStep("reset");
    } catch {
      setOtp("");
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (submitting || resendCooldownSeconds > 0) return;
    setError(null);
    setOtp("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/forgot-password-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Could not resend code.");
      } else {
        startTimers(data.expires_in_seconds ?? 300, data.cooldown_seconds ?? 60);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const onResetPassword = async (values: NewPasswordFormValues) => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/forgot-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset_token: resetToken, new_password: values.new_password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Could not reset your password.");
        return;
      }
      setStep("done");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative min-h-[calc(100vh-76px)] overflow-hidden bg-cream">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-gold/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-40 -right-32 h-96 w-96 rounded-full bg-ink/5 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-[calc(100vh-76px)] max-w-lg items-center px-5">
        <div className="w-full rounded-[2rem] bg-white p-8 shadow-xl shadow-black/5 sm:p-10">
          <Link href="/" className="flex items-center justify-center gap-2">
            <Image src="/logo.png" alt="" width={36} height={36} className="h-9 w-9 object-contain" />
            <span className="text-[17px] font-black tracking-[-.03em] text-ink">
              BookMy<span className="text-[#e85720]">Darzi</span>
            </span>
          </Link>

          {step === "email" && (
            <div className="mt-8 animate-[fadeInUp_0.35s_ease_both]">
              <p className="text-xs font-black uppercase tracking-[.2em] text-gold-deep">
                Reset password
              </p>
              <h1 className="mt-2 text-2xl font-black tracking-[-.03em]">Forgot your password?</h1>
              <p className="mt-2 text-sm text-muted">
                Enter the email on your account and we&apos;ll send you a 6-digit code to reset it.
              </p>

              <form onSubmit={emailForm.handleSubmit(onRequestOtp)} className="mt-6 space-y-4" noValidate>
                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                    {error}
                  </div>
                )}
                <div>
                  <label
                    htmlFor="fp-email"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-muted"
                  >
                    Email
                  </label>
                  <div className="relative">
                    <Mail
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                      id="fp-email"
                      type="email"
                      autoComplete="email"
                      {...emailForm.register("email")}
                      className="w-full rounded-xl border border-black/10 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-ink focus:shadow-[0_0_0_4px_rgba(23,23,23,0.06)]"
                      placeholder="Enter email address"
                    />
                  </div>
                  {emailForm.formState.errors.email && (
                    <p className="mt-1.5 text-xs font-semibold text-red-600">
                      {emailForm.formState.errors.email.message}
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-black active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                >
                  {submitting ? <Loader2 className="animate-spin" size={16} /> : "Send reset code"}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-muted">
                <Link href="/login" className="inline-flex items-center gap-1 font-bold text-ink hover:text-gold-deep">
                  <ArrowLeft size={14} /> Back to log in
                </Link>
              </p>
            </div>
          )}

          {step === "otp" && (
            <div className="mt-8 animate-[fadeInUp_0.35s_ease_both]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-muted">Enter the 6-digit code</p>
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setOtp("");
                    setError(null);
                  }}
                  className="flex items-center gap-1 text-xs font-bold text-gold-deep hover:text-ink"
                >
                  <ArrowLeft size={12} /> Change
                </button>
              </div>
              <p className="mt-1 text-sm text-muted">
                Sent to <span className="font-bold text-ink">{email}</span>
              </p>
              {expiresInSeconds > 0 && (
                <p className="mb-4 mt-1 text-xs text-muted">
                  Code expires in {Math.floor(expiresInSeconds / 60)}:
                  {String(expiresInSeconds % 60).padStart(2, "0")}
                </p>
              )}

              {error && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                  {error}
                </div>
              )}

              <OtpDigitInput value={otp} onChange={setOtp} disabled={submitting} onComplete={submitOtp} />

              <button
                type="button"
                onClick={() => submitOtp(otp)}
                disabled={submitting || otp.length !== 6}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-black active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
              >
                {submitting ? <Loader2 className="animate-spin" size={16} /> : <><BadgeCheck size={16} /> Verify code</>}
              </button>

              <p className="mt-4 text-center text-sm text-muted">
                Didn&apos;t get the code?{" "}
                {resendCooldownSeconds > 0 ? (
                  <span className="font-semibold text-gray-400">Resend in {resendCooldownSeconds}s</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={submitting}
                    className="font-bold text-ink underline underline-offset-2 hover:text-gold-deep disabled:opacity-50"
                  >
                    Resend
                  </button>
                )}
              </p>
            </div>
          )}

          {step === "reset" && (
            <div className="mt-8 animate-[fadeInUp_0.35s_ease_both]">
              <p className="text-xs font-black uppercase tracking-[.2em] text-gold-deep">Almost done</p>
              <h1 className="mt-2 text-2xl font-black tracking-[-.03em]">Set a new password</h1>

              <form onSubmit={passwordForm.handleSubmit(onResetPassword)} className="mt-6 space-y-4" noValidate>
                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                    {error}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="fp-new-password"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-muted"
                  >
                    New password
                  </label>
                  <div className="relative">
                    <Lock
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                      id="fp-new-password"
                      type="password"
                      autoComplete="new-password"
                      {...passwordForm.register("new_password")}
                      className="w-full rounded-xl border border-black/10 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-ink focus:shadow-[0_0_0_4px_rgba(23,23,23,0.06)]"
                      placeholder="Create a new password"
                    />
                  </div>
                  {passwordForm.formState.errors.new_password ? (
                    <p className="mt-1.5 text-xs font-semibold text-red-600">
                      {passwordForm.formState.errors.new_password.message}
                    </p>
                  ) : (
                    newPasswordValue.length > 0 && (
                      <div className="mt-2">
                        <div className="flex gap-1">
                          {[0, 1, 2].map((i) => (
                            <div
                              key={i}
                              className={`h-1 flex-1 rounded-full transition-colors ${
                                i < passwordStrength.score ? passwordStrength.barColor : "bg-gray-200"
                              }`}
                            />
                          ))}
                        </div>
                        <p className={`mt-1 text-[11px] font-semibold ${passwordStrength.textColor}`}>
                          {passwordStrength.label}
                        </p>
                      </div>
                    )
                  )}
                </div>

                <div>
                  <label
                    htmlFor="fp-confirm-password"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-muted"
                  >
                    Confirm new password
                  </label>
                  <div className="relative">
                    <KeyRound
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                      id="fp-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      {...passwordForm.register("confirm_password")}
                      className="w-full rounded-xl border border-black/10 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-ink focus:shadow-[0_0_0_4px_rgba(23,23,23,0.06)]"
                      placeholder="Re-enter new password"
                    />
                  </div>
                  {passwordForm.formState.errors.confirm_password && (
                    <p className="mt-1.5 text-xs font-semibold text-red-600">
                      {passwordForm.formState.errors.confirm_password.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-black active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                >
                  {submitting ? <Loader2 className="animate-spin" size={16} /> : "Reset password"}
                </button>
              </form>
            </div>
          )}

          {step === "done" && (
            <div className="mt-8 text-center animate-[fadeInUp_0.35s_ease_both]">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-green-50">
                <ShieldCheck size={26} className="text-green-600" />
              </div>
              <h1 className="mt-4 text-2xl font-black tracking-[-.03em]">Password reset</h1>
              <p className="mt-2 text-sm text-muted">
                Your password has been changed. Please log in with your new password.
              </p>
              <button
                type="button"
                onClick={() => router.push("/login")}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-black active:translate-y-0"
              >
                Go to log in
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
