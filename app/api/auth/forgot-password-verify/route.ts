import { NextResponse } from "next/server";
import { ApiError, bmdFetch } from "@/lib/api";

// Proxies POST /auth/forgot-password/verify - step 2 of 3. Verifies the
// OTP sent by forgot-password-request and returns a short-lived
// reset_token the browser must send back to forgot-password-reset. The
// token itself is opaque to the browser (a JWT with type=password_reset -
// see app/services/auth/forgot_password_service.py on the backend), not a
// session token, so returning it to client JS here is safe in a way
// returning access_token/refresh_token from login never is.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const otp = typeof body?.otp === "string" ? body.otp.trim() : "";

  if (!email || !/^\d{6}$/.test(otp)) {
    return NextResponse.json({ message: "Enter the 6-digit code sent to your email." }, { status: 422 });
  }

  try {
    const res = await bmdFetch<{
      message?: string;
      reset_token?: string;
      expires_in_minutes?: number;
    }>("/auth/forgot-password/verify", {
      method: "POST",
      body: { email, otp },
      skipAuth: true,
    });

    if (!res.reset_token) {
      return NextResponse.json({ message: "Verification succeeded but no reset token was returned." }, { status: 502 });
    }

    return NextResponse.json({
      message: res.message ?? "OTP verified.",
      reset_token: res.reset_token,
      expires_in_minutes: res.expires_in_minutes,
    });
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    return NextResponse.json({ message: "Could not verify the code. Please try again." }, { status: 500 });
  }
}
