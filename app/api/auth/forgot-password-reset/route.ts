import { NextResponse } from "next/server";
import { ApiError, bmdFetch } from "@/lib/api";

// Proxies POST /auth/forgot-password/reset - step 3 of 3. Consumes the
// reset_token from forgot-password-verify and sets the new password.
// Matches the backend's own validation (ResetPasswordRequest in
// app/schemas/auth.py): min 6 chars, at least one uppercase letter and
// one digit - enforced client-side too in the form, this is just the
// server-side backstop.
const PASSWORD_RULE = /^(?=.*[A-Z])(?=.*\d).{6,}$/;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const resetToken = typeof body?.reset_token === "string" ? body.reset_token : "";
  const newPassword = typeof body?.new_password === "string" ? body.new_password : "";

  if (!resetToken) {
    return NextResponse.json({ message: "Your reset session has expired. Please start again." }, { status: 422 });
  }
  if (!PASSWORD_RULE.test(newPassword)) {
    return NextResponse.json(
      { message: "Password must be at least 6 characters and include one uppercase letter and one number." },
      { status: 422 },
    );
  }

  try {
    const res = await bmdFetch<{ message?: string }>("/auth/forgot-password/reset", {
      method: "POST",
      body: { reset_token: resetToken, new_password: newPassword },
      skipAuth: true,
    });
    return NextResponse.json({ message: res.message ?? "Password reset successfully." });
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    return NextResponse.json({ message: "Could not reset your password. Please try again." }, { status: 500 });
  }
}
