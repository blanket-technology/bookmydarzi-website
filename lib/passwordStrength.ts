// Shared with app/signup/page.tsx and app/forgot-password/page.tsx - purely
// a visual nudge, not a validation gate. The hard requirement in both places
// is the zod schema mirroring the backend's actual rule (6+ chars, 1
// uppercase, 1 digit - see app/schemas/auth.py's validate_password). Scored
// 0-3 on simple, visible signals (length + character variety) rather than a
// strength library, since the goal is guidance, not a security audit.
export function getPasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3;
  label: string;
  barColor: string;
  textColor: string;
} {
  const variety =
    Number(/[a-z]/.test(password)) +
    Number(/[A-Z]/.test(password)) +
    Number(/\d/.test(password)) +
    Number(/[^A-Za-z0-9]/.test(password));

  let score: 0 | 1 | 2 | 3 = 0;
  if (password.length >= 8 && variety >= 3) score = 3;
  else if (password.length >= 6 && variety >= 2) score = 2;
  else if (password.length > 0) score = 1;

  const styles = [
    { label: "Too short", barColor: "bg-red-500", textColor: "text-red-600" },
    { label: "Weak", barColor: "bg-red-500", textColor: "text-red-600" },
    { label: "Okay", barColor: "bg-amber-500", textColor: "text-amber-700" },
    { label: "Strong", barColor: "bg-green-600", textColor: "text-green-700" },
  ] as const;

  return { score, ...styles[score] };
}
