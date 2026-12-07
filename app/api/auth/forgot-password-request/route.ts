import { NextResponse } from "next/server";
import { ApiError, bmdFetch } from "@/lib/api";

// Proxies POST /auth/forgot-password/request - sends a password-reset OTP
// to the given email. No cookies are set here; this is step 1 of 3 in the
// customer website's forgot-password flow (request -> verify -> reset),
// same backend endpoints the admin panel (final/src/features/auth) and
// the mobile app already use for their own forgot-password flows.
//
// Mirrors the backend's own anti-enumeration behaviour: it always returns
// a generic "if an account exists" message with 200, whether or not the
// email is registered, so this proxy must never translate that into a
// different status/message that would let a client distinguish the two
// cases either.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";

  if (!email) {
    return NextResponse.json({ message: "Enter your email address." }, { status: 422 });
  }

  try {
    const res = await bmdFetch<{
      message?: string;
      expires_in_seconds?: number;
      resends_remaining?: number;
      cooldown_seconds?: number;
    }>("/auth/forgot-password/request", {
      method: "POST",
      body: { email },
      skipAuth: true,
    });
    return NextResponse.json({
      message: res.message ?? "If an account exists, an OTP has been sent.",
      expires_in_seconds: res.expires_in_seconds,
      cooldown_seconds: res.cooldown_seconds,
    });
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    return NextResponse.json({ message: "Could not send OTP. Please try again." }, { status: 500 });
  }
}
