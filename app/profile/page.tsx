"use client";

import Link from "next/link";
import Image from "next/image";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  ChevronRight,
  Copy,
  Gift,
  Loader2,
  LogOut,
  MapPin,
  Pencil,
  PencilLine,
  Plus,
  Ruler,
  ShieldAlert,
  ShoppingBag,
  Star,
  Trash2,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth, type WebUser } from "@/lib/useAuth";
import { apiClient, ClientApiError } from "@/lib/apiClient";
import { useAddressLocation } from "@/lib/useAddressLocation";
import { usePincodeLookup } from "@/lib/usePincodeLookup";
import { UNSERVICEABLE_ERROR_PATTERN, registerServiceAreaInterest } from "@/lib/serviceAreaInterest";
import { AddressLocationField } from "@/components/AddressLocationField";
import OrdersPanel from "@/components/OrdersPanel";
import ConfirmDialog from "@/components/ConfirmDialog";
import { PushPermissionPrompt } from "@/components/PushPermissionPrompt";
import { isValidGstin, normalizeGstin } from "@/lib/gstin";
import { getPasswordStrength } from "@/lib/passwordStrength";
import type {
  Address,
  AddressListResponse,
  AddressPayload,
  AddressType,
  Measurement,
  MeasurementListResponse,
  MeasurementUpdatePayload,
  UpdateProfileRequest,
  UserProfile,
} from "@/lib/types/account";

type Tab = "orders" | "overview" | "addresses" | "measurements" | "referral";

const TABS: { key: Tab; label: string; description: string; icon: typeof UserIcon }[] = [
  { key: "overview", label: "Account details", description: "Name, email & mobile", icon: UserIcon },
  { key: "orders", label: "My orders", description: "Track & view order history", icon: ShoppingBag },
  { key: "addresses", label: "Saved addresses", description: "Pickup & delivery locations", icon: MapPin },
  { key: "measurements", label: "My measurements", description: "Review & update your fit", icon: Ruler },
  { key: "referral", label: "Refer & earn", description: "Get ₹100, give ₹100", icon: Gift },
];

const EMPTY_ADDRESS_FORM: AddressPayload = {
  full_name: "",
  mobile: "",
  address_line_1: "",
  address_line_2: "",
  city: "",
  state: "",
  pincode: "",
  landmark: "",
  address_type: "home",
  is_default: false,
  latitude: null,
  longitude: null,
};

// ────────────────────────────────────────────────────────────────────────────

function Avatar({ profile }: { profile: UserProfile | null }) {
  const initials =
    `${profile?.FirstName?.charAt(0) ?? ""}${profile?.LastName?.charAt(0) ?? ""}`.toUpperCase() ||
    "U";
  if (profile?.ProfileImageUrl) {
    return (
      <div className="relative h-16 w-16 overflow-hidden rounded-full">
        <Image src={profile.ProfileImageUrl} alt="" fill sizes="64px" className="object-cover" />
      </div>
    );
  }
  return (
    <div className="grid h-16 w-16 place-items-center rounded-full bg-[#171717] text-xl font-black text-white">
      {initials}
    </div>
  );
}

// Wraps Avatar with a photo-upload affordance - previously the circle was
// purely decorative (rendered ProfileImageUrl when present, but nothing on
// the website ever let a customer set one; the backend's
// POST /users/profile/photo has always existed with no client anywhere).
// Uses a dedicated route (app/api/users/profile-photo/route.ts), not the
// generic JSON proxy, which can't carry a multipart file - same reasoning
// as the chat widget's own image-upload route.
function EditableAvatar({
  profile,
  onUploaded,
}: {
  profile: UserProfile | null;
  onUploaded: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    // Matches the backend's MAX_AVATAR_BYTES (profile_photo_service.py) -
    // catching this client-side avoids uploading a large file over a slow
    // connection just to get rejected at the end with no progress shown.
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Photo must be under 5 MB.");
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/users/profile-photo", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error((data && typeof data === "object" && data.message) || "Upload failed.");
      }
      onUploaded(data.profile_image_url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Couldn't upload photo.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="relative shrink-0">
      <Avatar profile={profile} />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        title="Change photo"
        className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border-2 border-white bg-[#171717] text-white shadow-sm transition hover:bg-black disabled:opacity-60"
      >
        {uploading ? <Loader2 size={11} className="animate-spin" /> : <Camera size={11} />}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/heic"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />
      {uploadError && (
        <p className="absolute left-1/2 top-full mt-1.5 w-40 -translate-x-1/2 text-center text-[11px] font-semibold text-red-600">
          {uploadError}
        </p>
      )}
    </div>
  );
}

// IsEmailVerified/IsMobileVerified have always been part of GET /users/profile
// (see lib/types/account.ts's UserProfile) but were fetched and never shown -
// a customer had no way to tell whether BookMyDarzi actually trusts their
// contact details, unlike Amazon/Swiggy's green-checkmark-or-verify-prompt
// pattern on this exact screen.
function VerificationBadge({ verified }: { verified: boolean }) {
  if (verified) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
        <BadgeCheck size={11} /> Verified
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
      <ShieldAlert size={11} /> Unverified
    </span>
  );
}

// ────────────────────────────────────────────────────────────────────────────

function OverviewTab() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ first_name: "", last_name: "", default_gstin: "" });
  const [gstinError, setGstinError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [changingMobile, setChangingMobile] = useState(false);
  const [changingEmail, setChangingEmail] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const load = () => {
    setLoading(true);
    setError(null);
    apiClient<UserProfile>("/users/profile")
      .then((res) => {
        setProfile(res);
        setForm({
          first_name: res.FirstName ?? "",
          last_name: res.LastName ?? "",
          default_gstin: res.DefaultGSTIN ?? "",
        });
      })
      .catch(() => setError("Couldn't load your profile."))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleSave = async () => {
    const trimmedGstin = form.default_gstin.trim();
    if (trimmedGstin && !isValidGstin(trimmedGstin)) {
      setGstinError("Enter a valid 15-character GSTIN, or clear the field.");
      return;
    }
    setGstinError(null);
    setSaving(true);
    setSaveError(null);
    const body: UpdateProfileRequest = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      default_gstin: trimmedGstin ? normalizeGstin(trimmedGstin) : null,
    };
    try {
      const updated = await apiClient<UserProfile>("/users/profile", { method: "PATCH", body });
      setProfile(updated);
      setEditing(false);
      // Sync the shared auth store so Header.tsx reflects the new name
      // immediately instead of only after a full reload re-fetches the session.
      useAuth.setState((s) => ({ user: s.user ? { ...s.user, ...updated } : s.user }));
    } catch (err) {
      setSaveError(err instanceof ClientApiError ? err.message : "Couldn't save changes.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="h-48 animate-pulse rounded-3xl bg-gray-100" />;
  if (error || !profile)
    return (
      <div className="flex flex-col items-start gap-3 rounded-3xl bg-red-50 p-6 text-sm font-semibold text-red-700">
        <span>{error ?? "Couldn't load your profile."}</span>
        <button
          onClick={load}
          className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );

  return (
    <div className="space-y-6">
    <div className="overflow-hidden rounded-3xl border border-black/5 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-4 bg-[#f8f6f1] p-6">
        <EditableAvatar
          profile={profile}
          onUploaded={(url) => {
            setProfile((p) => (p ? { ...p, ProfileImageUrl: url } : p));
            useAuth.setState((s) => (s.user ? { user: { ...s.user, ProfileImageUrl: url } } : {}));
          }}
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-black">
            {profile.FullName || `${profile.FirstName} ${profile.LastName}`.trim() || "Your account"}
          </h2>
          {profile.CreatedAt && (
            <p className="mt-1 text-xs text-gray-400">
              Member since{" "}
              {new Date(profile.CreatedAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
            </p>
          )}
        </div>
        {!editing && (
          <button
            onClick={() => setEditing(true)}
            className="rounded-xl bg-white px-4 py-2 text-xs font-bold shadow-sm hover:-translate-y-0.5"
          >
            <Pencil size={13} className="mr-1.5 inline" /> Edit
          </button>
        )}
      </div>

      <div className="p-6">
        {!editing ? (
          <dl className="grid gap-5 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-gray-400">Name</dt>
              <dd className="mt-1 text-sm font-semibold">
                {`${profile.FirstName} ${profile.LastName}`.trim() || "-"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-gray-400">Email</dt>
              <dd className="mt-1 truncate text-sm font-semibold">{profile.Email || "-"}</dd>
              {profile.Email && (
                <div className="mt-1">
                  <VerificationBadge verified={profile.IsEmailVerified} />
                </div>
              )}
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-gray-400">Mobile</dt>
              <dd className="mt-1 text-sm font-semibold">{profile.Mobile || "-"}</dd>
              {profile.Mobile && (
                <div className="mt-1">
                  <VerificationBadge verified={profile.IsMobileVerified} />
                </div>
              )}
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-gray-400">Default GSTIN</dt>
              <dd className="mt-1 text-sm font-semibold">{profile.DefaultGSTIN || "-"}</dd>
            </div>
          </dl>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wide text-gray-400">First name</span>
                <input
                  value={form.first_name}
                  onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Last name</span>
                <input
                  value={form.last_name}
                  onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Email</span>
              <input
                disabled
                value={profile.Email ?? ""}
                className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-black/10 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-400"
              />
              <button
                type="button"
                onClick={() => setChangingEmail(true)}
                className="mt-1 text-xs font-semibold text-gray-500 underline underline-offset-2 hover:text-ink"
              >
                Change email
              </button>
            </label>
            {changingEmail && (
              <ChangeEmailFlow
                currentEmail={profile.Email ?? ""}
                onDone={(newEmail) => {
                  setChangingEmail(false);
                  setProfile((p) => (p ? { ...p, Email: newEmail, IsEmailVerified: true } : p));
                  useAuth.setState((s) => (s.user ? { user: { ...s.user, Email: newEmail } } : {}));
                }}
                onCancel={() => setChangingEmail(false)}
              />
            )}
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Mobile</span>
              <input
                disabled
                value={profile.Mobile ?? ""}
                className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-black/10 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-400"
              />
              <button
                type="button"
                onClick={() => setChangingMobile(true)}
                className="mt-1 text-xs font-semibold text-gray-500 underline underline-offset-2 hover:text-ink"
              >
                Change number
              </button>
            </label>
            <div className="block">
              <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Password</span>
              <input
                disabled
                type="password"
                value="••••••••"
                className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-black/10 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-400"
              />
              <button
                type="button"
                onClick={() => setChangingPassword(true)}
                className="mt-1 text-xs font-semibold text-gray-500 underline underline-offset-2 hover:text-ink"
              >
                Change password
              </button>
            </div>
            {changingPassword && <ChangePasswordFlow onDone={() => setChangingPassword(false)} onCancel={() => setChangingPassword(false)} />}
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Default GSTIN</span>
              <input
                value={form.default_gstin}
                onChange={(e) => {
                  setForm((f) => ({ ...f, default_gstin: e.target.value.toUpperCase() }));
                  setGstinError(null);
                }}
                placeholder="e.g. 09AABCT1234A1Z5"
                maxLength={15}
                className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
              />
              <span className="mt-1 block text-xs text-gray-400">
                Pre-fills checkout; you can still change it per order.
              </span>
              {gstinError && <span className="mt-1 block text-xs text-red-500">{gstinError}</span>}
            </label>
            {changingMobile && (
              <ChangeMobileFlow
                onDone={(newMobile) => {
                  setChangingMobile(false);
                  setProfile((p) => (p ? { ...p, Mobile: newMobile, IsMobileVerified: true } : p));
                  useAuth.setState((s) => (s.user ? { user: { ...s.user, Mobile: newMobile } } : {}));
                }}
                onCancel={() => setChangingMobile(false)}
              />
            )}
            {saveError && <p className="text-sm font-semibold text-red-600">{saveError}</p>}
            <div className="flex gap-3 pt-1">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving && <Loader2 size={14} className="animate-spin" />} Save changes
              </button>
              <button
                onClick={() => {
                  setEditing(false);
                  setSaveError(null);
                  setForm({
                    first_name: profile.FirstName ?? "",
                    last_name: profile.LastName ?? "",
                    default_gstin: profile.DefaultGSTIN ?? "",
                  });
                }}
                className="rounded-xl border border-black/10 px-5 py-2.5 text-sm font-bold hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>

      <PushPermissionPrompt variant="toggle" />

      <DangerZoneSection />
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

/**
 * OTP-verified self-service mobile number change - 3 backend round trips:
 * 1. OTP to CURRENT mobile (proves the caller controls the account being
 *    changed, not just holds a session token for it).
 * 2. Verify that OTP.
 * 3. OTP to the NEW mobile (proves the caller controls the number they're
 *    switching to) -> verify -> backend commits User.Mobile.
 * Mirrors app/api/v1/endpoints/account_change.py's exact 4-endpoint shape
 * (POST /users/change-mobile/verify-current/request, .../verify-current,
 * .../request, .../verify) - no new backend surface, this just wires the
 * website up to an endpoint set that already existed.
 */
function ChangeMobileFlow({
  onDone,
  onCancel,
}: {
  onDone: (newMobile: string) => void;
  onCancel: () => void;
}) {
  const [step, setStep] = useState<"start" | "current-otp" | "new-number" | "new-otp">("start");
  const [currentOtp, setCurrentOtp] = useState("");
  const [newMobile, setNewMobile] = useState("");
  const [newOtp, setNewOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCurrentOtp = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await apiClient("/users/change-mobile/verify-current/request", { method: "POST", body: {} });
      setStep("current-otp");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Couldn't send the verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  const verifyCurrentOtp = async () => {
    if (!/^\d{6}$/.test(currentOtp.trim())) {
      setError("Enter the 6-digit code.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiClient("/users/change-mobile/verify-current", { method: "POST", body: { otp: currentOtp.trim() } });
      setStep("new-number");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "That code didn't match.");
    } finally {
      setSubmitting(false);
    }
  };

  const sendNewOtp = async () => {
    if (!/^[6-9]\d{9}$/.test(newMobile.trim())) {
      setError("Enter a valid 10-digit mobile number starting with 6-9.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiClient("/users/change-mobile/request", {
        method: "POST",
        body: { new_mobile: newMobile.trim() },
      });
      setStep("new-otp");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Couldn't send a code to that number.");
    } finally {
      setSubmitting(false);
    }
  };

  const verifyNewOtp = async () => {
    if (!/^\d{6}$/.test(newOtp.trim())) {
      setError("Enter the 6-digit code.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiClient("/users/change-mobile/verify", {
        method: "POST",
        body: { new_mobile: newMobile.trim(), otp: newOtp.trim() },
      });
      onDone(newMobile.trim());
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "That code didn't match.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-3 rounded-2xl border border-black/10 bg-gray-50 p-4">
      {step === "start" && (
        <>
          <p className="text-sm text-gray-600">
            We&apos;ll send a one-time code to your current number first, to confirm it&apos;s you.
          </p>
          {error && <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={sendCurrentOtp}
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting && <Loader2 size={13} className="animate-spin" />} Send code
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-black/10 px-4 py-2 text-xs font-bold hover:bg-white"
            >
              Cancel
            </button>
          </div>
        </>
      )}

      {step === "current-otp" && (
        <>
          <p className="text-sm text-gray-600">Enter the 6-digit code sent to your current number.</p>
          <input
            inputMode="numeric"
            maxLength={6}
            value={currentOtp}
            onChange={(e) => setCurrentOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="mt-2 w-32 rounded-xl border border-black/10 px-3.5 py-2.5 text-center text-sm tracking-widest focus:border-[#171717] focus:outline-none"
            placeholder="000000"
          />
          {error && <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={verifyCurrentOtp}
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting && <Loader2 size={13} className="animate-spin" />} Verify
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-black/10 px-4 py-2 text-xs font-bold hover:bg-white"
            >
              Cancel
            </button>
          </div>
        </>
      )}

      {step === "new-number" && (
        <>
          <p className="text-sm text-gray-600">Current number verified. Enter your new mobile number.</p>
          <input
            inputMode="numeric"
            maxLength={10}
            value={newMobile}
            onChange={(e) => setNewMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
            className="mt-2 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none sm:w-56"
            placeholder="10-digit mobile number"
          />
          {error && <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={sendNewOtp}
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting && <Loader2 size={13} className="animate-spin" />} Send code
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-black/10 px-4 py-2 text-xs font-bold hover:bg-white"
            >
              Cancel
            </button>
          </div>
        </>
      )}

      {step === "new-otp" && (
        <>
          <p className="text-sm text-gray-600">Enter the 6-digit code sent to {newMobile}.</p>
          <input
            inputMode="numeric"
            maxLength={6}
            value={newOtp}
            onChange={(e) => setNewOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="mt-2 w-32 rounded-xl border border-black/10 px-3.5 py-2.5 text-center text-sm tracking-widest focus:border-[#171717] focus:outline-none"
            placeholder="000000"
          />
          {error && <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={verifyNewOtp}
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting && <Loader2 size={13} className="animate-spin" />} Confirm change
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-black/10 px-4 py-2 text-xs font-bold hover:bg-white"
            >
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

/**
 * OTP-verified self-service email change - 2 backend round trips:
 * 1. Current password + new email -> OTP sent to the NEW inbox (proves the
 *    caller both knows the account's password AND controls the new address).
 * 2. Verify that OTP -> backend commits User.Email.
 * Mirrors app/api/v1/endpoints/account_change.py's /users/change-email/*
 * pair. Replaces the old raw "Email" field on this page's edit form, which
 * let anyone holding a session token silently repoint the account's email
 * (the login identifier, and the destination for forgot-password OTPs)
 * with no password or OTP at all - a real account-takeover vector, closed
 * server-side by removing `email` from PATCH /users/profile entirely.
 */
function ChangeEmailFlow({
  currentEmail,
  onDone,
  onCancel,
}: {
  currentEmail: string;
  onDone: (newEmail: string) => void;
  onCancel: () => void;
}) {
  const [step, setStep] = useState<"start" | "otp">("start");
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendOtp = async () => {
    if (!/^\S+@\S+\.\S+$/.test(newEmail.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError(
        currentEmail
          ? "Enter your current password to confirm this change."
          : "Set a password for your account first, from the Danger Zone section.",
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiClient("/users/change-email/request", {
        method: "POST",
        body: { new_email: newEmail.trim(), password },
      });
      setStep("otp");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Couldn't send a code to that address.");
    } finally {
      setSubmitting(false);
    }
  };

  const verifyOtp = async () => {
    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Enter the 6-digit code.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiClient("/users/change-email/verify", {
        method: "POST",
        body: { new_email: newEmail.trim(), otp: otp.trim() },
      });
      onDone(newEmail.trim());
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "That code didn't match.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-3 rounded-2xl border border-black/10 bg-gray-50 p-4">
      {step === "start" && (
        <>
          <p className="text-sm text-gray-600">
            We&apos;ll send a one-time code to your new email to confirm it&apos;s yours.
          </p>
          <label className="mt-3 block">
            <span className="text-xs font-bold uppercase tracking-wide text-gray-400">New email</span>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
              placeholder="you@example.com"
            />
          </label>
          <label className="mt-3 block">
            <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Current password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
            />
          </label>
          {error && <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={sendOtp}
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting && <Loader2 size={13} className="animate-spin" />} Send code
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-black/10 px-4 py-2 text-xs font-bold hover:bg-white"
            >
              Cancel
            </button>
          </div>
        </>
      )}

      {step === "otp" && (
        <>
          <p className="text-sm text-gray-600">Enter the 6-digit code sent to {newEmail}.</p>
          <input
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="mt-2 w-32 rounded-xl border border-black/10 px-3.5 py-2.5 text-center text-sm tracking-widest focus:border-[#171717] focus:outline-none"
            placeholder="000000"
          />
          {error && <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={verifyOtp}
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting && <Loader2 size={13} className="animate-spin" />} Confirm change
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-black/10 px-4 py-2 text-xs font-bold hover:bg-white"
            >
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

function ChangePasswordFlow({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const passwordStrength = useMemo(() => getPasswordStrength(newPassword), [newPassword]);

  const submit = async () => {
    setError(null);
    if (!oldPassword) {
      setError("Enter your current password.");
      return;
    }
    // Mirrors the backend's own rule (password_service.py's
    // _validate_password) for a responsive error instead of waiting on
    // the 422 round trip - the backend still re-checks this itself.
    if (newPassword.length < 6 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError("New password must be at least 6 characters and include one uppercase letter and one number.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    if (newPassword === oldPassword) {
      setError("New password must be different from your current password.");
      return;
    }
    setSubmitting(true);
    try {
      await apiClient("/users/change-password", {
        method: "PATCH",
        body: { old_password: oldPassword, new_password: newPassword },
      });
      setSuccess(true);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Couldn't change your password.");
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="mt-3 rounded-2xl border border-black/10 bg-gray-50 p-4">
        <p className="text-sm font-semibold text-green-700">Password changed successfully.</p>
        <button
          type="button"
          onClick={onDone}
          className="mt-3 rounded-xl bg-[#171717] px-4 py-2 text-xs font-bold text-white"
        >
          Done
        </button>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-2xl border border-black/10 bg-gray-50 p-4">
      <label className="block">
        <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Current password</span>
        <input
          type="password"
          autoComplete="current-password"
          value={oldPassword}
          onChange={(e) => setOldPassword(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
        />
      </label>
      <label className="mt-3 block">
        <span className="text-xs font-bold uppercase tracking-wide text-gray-400">New password</span>
        <input
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
        />
        {newPassword.length > 0 && (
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
        )}
      </label>
      <label className="mt-3 block">
        <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Confirm new password</span>
        <input
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
        />
      </label>
      {error && <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={submitting}
          className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
        >
          {submitting && <Loader2 size={13} className="animate-spin" />} Change password
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-black/10 px-4 py-2 text-xs font-bold hover:bg-white"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

/**
 * Refer-a-friend: fetches (or lazily creates, server-side) the user's own
 * code, lets them share it, and lets them redeem a friend's code if they
 * haven't already. Both reward Offers are created automatically once the
 * REFEREE's first order completes (see referral_service.py's
 * maybe_reward_referral) - nothing for either side to "claim" here beyond
 * applying the code itself.
 */
function ReferralTab() {
  const [code, setCode] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [applyCode, setApplyCode] = useState("");
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applySuccess, setApplySuccess] = useState(false);

  useEffect(() => {
    apiClient<{ code: string; status: string }>("/users/me/referral-code")
      .then((res) => {
        setCode(res.code);
        setStatus(res.status);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const shareUrl = code ? `https://bookmydarzi.com/signup?ref=${code}` : "";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can fail (older browsers, some in-app webviews) -
      // the code/link is still shown as plain selectable text either way.
    }
  };

  const handleApply = async () => {
    if (!applyCode.trim()) return;
    setApplying(true);
    setApplyError(null);
    try {
      await apiClient("/users/me/apply-referral-code", {
        method: "POST",
        body: { code: applyCode.trim().toUpperCase() },
      });
      setApplySuccess(true);
      setApplyCode("");
    } catch (err) {
      setApplyError(err instanceof ClientApiError ? err.message : "Couldn't apply this code.");
    } finally {
      setApplying(false);
    }
  };

  if (loading) return <div className="h-48 animate-pulse rounded-3xl bg-gray-100" />;

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-3xl border border-black/5 bg-white shadow-sm">
        <div className="bg-[#171717] p-6 text-white">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10">
            <Gift size={20} />
          </span>
          <h2 className="mt-4 text-xl font-black">Give ₹100, get ₹100</h2>
          <p className="mt-1.5 text-sm leading-6 text-white/70">
            Share your code with a friend. When they complete their first order, you both get ₹100
            off your next one.
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-bold uppercase tracking-wide text-gray-400">Your referral code</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span className="rounded-xl border-2 border-dashed border-[#171717]/20 bg-[#f8f6f1] px-5 py-3 text-xl font-black tracking-widest">
              {code}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-4 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5"
            >
              {copied ? <CheckCircle2 size={16} /> : <Copy size={16} />}
              {copied ? "Copied!" : "Copy share link"}
            </button>
          </div>
          {status === "pending" && (
            <p className="mt-3 text-xs font-semibold text-amber-700">
              A friend has used your code - you&apos;ll both get ₹100 off once they complete their
              first order.
            </p>
          )}
          {status === "rewarded" && (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-green-700">
              <CheckCircle2 size={14} /> Rewarded! Check your offers at checkout.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
        <h3 className="text-sm font-black">Have a friend&apos;s code?</h3>
        <p className="mt-1 text-xs text-gray-500">Apply it once to get ₹100 off your first order.</p>
        {applySuccess ? (
          <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-green-700">
            <CheckCircle2 size={15} /> Code applied! Complete your first order to get ₹100 off.
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              value={applyCode}
              onChange={(e) => setApplyCode(e.target.value.toUpperCase())}
              placeholder="Enter code"
              maxLength={20}
              className="w-40 rounded-xl border border-black/10 px-3.5 py-2.5 text-sm uppercase tracking-widest focus:border-[#171717] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleApply}
              disabled={applying || !applyCode.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {applying && <Loader2 size={14} className="animate-spin" />} Apply
            </button>
          </div>
        )}
        {applyError && <p className="mt-2 text-xs font-semibold text-red-600">{applyError}</p>}
      </div>
    </div>
  );
}

// Self-service account deletion, matching the mobile app's Profile tab
// action exactly (same two-step confirmation weight, same DELETE /users/me
// call, same post-delete logout+redirect) - the one account-management
// action the website was missing relative to the app, needed for Play
// Store data-safety parity. See app/privacy.tsx's "Data retention" section
// (mobile) / /privacy (web) for what deletion actually does: the account is
// deactivated immediately, but order/payment/tax records are retained as
// required by law - copy here must stay in sync with that, not overstate
// it as instant full erasure.
function DangerZoneSection() {
  const router = useRouter();
  const { logout } = useAuth();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      await apiClient("/users/me", { method: "DELETE" });
      await logout();
      router.push("/");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Couldn't delete your account. Please try again.");
      setDeleting(false);
      setStep(0);
    }
  };

  return (
    <div className="rounded-3xl border border-red-100 bg-red-50/40 p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-100 text-red-700">
          <ShieldAlert size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-black text-red-900">Danger zone</h3>
          <p className="mt-1 text-sm leading-6 text-red-700/80">
            Permanently delete your BookMyDarzi account. You&apos;ll lose access to your order
            history, addresses and saved measurements. This can&apos;t be undone. See our{" "}
            <Link href="/privacy" className="font-semibold underline underline-offset-2">
              Privacy Policy
            </Link>{" "}
            for what data is retained afterward.
          </p>
          {error && <p className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
          <button
            onClick={() => setStep(1)}
            className="mt-4 flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-bold text-red-700 transition hover:bg-red-50"
          >
            <Trash2 size={14} /> Delete my account
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={step === 1}
        title="Delete account"
        description="This permanently deletes your BookMyDarzi account. You'll lose access to your order history, addresses and saved measurements. This can't be undone."
        confirmLabel="Delete"
        onConfirm={() => setStep(2)}
        onCancel={() => setStep(0)}
      />
      <ConfirmDialog
        open={step === 2}
        title="Are you absolutely sure?"
        description="Your account will be deactivated immediately and you'll be signed out everywhere. Your order, payment and tax records are retained as required by law - see our Privacy Policy for details."
        confirmLabel="Delete my account"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setStep(0)}
      />
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

function AddressForm({
  initial,
  onCancel,
  onSaved,
}: {
  initial: AddressPayload;
  onCancel: () => void;
  onSaved: (payload: AddressPayload) => Promise<void>;
}) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [interestState, setInterestState] = useState<"idle" | "submitting" | "done">("idle");
  const location = useAddressLocation();
  const pincodeLookup = usePincodeLookup();
  // City/State lock only once THIS session's pincode lookup resolves them
  // (not retroactively for an existing address being edited, which may
  // already have real, possibly-hand-corrected city/state text) - "Edit
  // manually" below is the escape hatch either way.
  const [cityStateLocked, setCityStateLocked] = useState(false);
  // Pre-populate coords when editing an address that already has them, so
  // re-saving without re-detecting doesn't lose the existing location
  // (mirrors address.tsx's loadAddressIntoForm).
  const seededRef = useRef(false);
  if (!seededRef.current && initial.latitude != null && initial.longitude != null) {
    seededRef.current = true;
    location.setCoords({ latitude: initial.latitude, longitude: initial.longitude });
  }

  const set = <K extends keyof AddressPayload>(key: K, value: AddressPayload[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handlePincodeChange = (value: string) => {
    const digitsOnly = value.replace(/\D/g, "").slice(0, 6);
    set("pincode", digitsOnly);
    if (digitsOnly.length !== 6) {
      pincodeLookup.reset();
      return;
    }
    void pincodeLookup.lookup(digitsOnly, ({ city, state }) => {
      setForm((f) => ({ ...f, city, state }));
      setCityStateLocked(true);
    });
  };

  const handleDetectLocation = () => {
    void location.detectLocation((geo) => {
      setForm((f) => ({
        ...f,
        address_line_1: f.address_line_1.trim() ? f.address_line_1 : geo.line1 ?? f.address_line_1,
        address_line_2: f.address_line_2?.trim() ? f.address_line_2 : geo.line2 ?? f.address_line_2,
        city: geo.city || f.city,
        state: geo.state || f.state,
        pincode: geo.pincode || f.pincode,
      }));
      // Same treatment as the pincode-lookup path: city/state came from a
      // trusted source (device GPS reverse-geocode), not manual typing, so
      // lock them the same way and offer the same "edit manually" escape
      // hatch instead of leaving this path silently editable while the
      // pincode path isn't.
      if (geo.city || geo.state) setCityStateLocked(true);
    });
  };

  // Mirrors InlineAddressForm.tsx's validate() (same backend schema,
  // app/schemas/address.py's AddressCreateSchema) - this form previously had
  // no client-side validation at all, so a blank full_name or a malformed
  // mobile number reached the network and only got caught by the backend's
  // generic error message, one round trip later.
  const validate = (): string | null => {
    if (!form.full_name.trim()) return "Please enter the recipient's full name.";
    if (!/^[6-9]\d{9}$/.test(form.mobile.trim())) return "Please enter a valid 10-digit mobile number starting with 6-9.";
    if (!form.address_line_1.trim()) return "Please enter the address (house/flat, street).";
    if (!form.city.trim()) return "Please enter a city.";
    if (!form.state.trim()) return "Please enter a state.";
    if (!/^\d{6}$/.test(form.pincode.trim())) return "Please enter a valid 6-digit pincode.";
    return null;
  };

  const submit = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    // Geolocation is optional, not required, to save an address - see
    // InlineAddressForm.tsx's matching submit() for the full reasoning
    // (backend only enforces serviceability when coordinates are actually
    // provided).
    setSaving(true);
    setError(null);
    setInterestState("idle");
    try {
      await onSaved({
        ...form,
        latitude: location.coords?.latitude ?? null,
        longitude: location.coords?.longitude ?? null,
      });
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Couldn't save this address.");
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterInterest = async () => {
    setInterestState("submitting");
    try {
      // No stable coordinates for a manually-typed address here (GPS detect
      // is optional, see submit() above) - backend best-effort forward-
      // geocodes city/pincode instead, same as checkout's identical call.
      await registerServiceAreaInterest({
        latitude: location.coords?.latitude ?? null,
        longitude: location.coords?.longitude ?? null,
        city: form.city,
        pincode: form.pincode,
        address_text: `${form.address_line_1}, ${form.city}`,
      });
      setInterestState("done");
    } catch {
      setInterestState("idle");
    }
  };

  return (
    <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
      <div className="grid gap-4 sm:grid-cols-2">
        <AddressLocationField
          status={location.status}
          statusMessage={location.statusMessage}
          serviceability={location.serviceability}
          onDetect={handleDetectLocation}
        />
        <label className="block">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Full name</span>
          <input
            value={form.full_name}
            onChange={(e) => set("full_name", e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Mobile</span>
          <input
            value={form.mobile}
            onChange={(e) => set("mobile", e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Address line 1</span>
          <input
            value={form.address_line_1}
            onChange={(e) => set("address_line_1", e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-400">
            Address line 2 (optional)
          </span>
          <input
            value={form.address_line_2 ?? ""}
            onChange={(e) => set("address_line_2", e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
          />
        </label>
        {/* State before City, both before Pincode - matches the mobile
            app's field order (address.tsx) exactly, even though the
            underlying behavior differs (the app uses manual State->City
            dropdowns with no pincode lookup; this form still auto-fills
            City/State from Pincode and locks them - only the visual order
            changed, not the lookup logic below). */}
        <label className="block">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-400">State</span>
          <input
            value={form.state}
            onChange={(e) => set("state", e.target.value)}
            readOnly={cityStateLocked}
            className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
              cityStateLocked
                ? "border-black/5 bg-gray-50 text-gray-600"
                : "border-black/10 focus:border-[#171717]"
            }`}
          />
        </label>
        <label className="block">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-400">City</span>
          <input
            value={form.city}
            onChange={(e) => set("city", e.target.value)}
            readOnly={cityStateLocked}
            className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
              cityStateLocked
                ? "border-black/5 bg-gray-50 text-gray-600"
                : "border-black/10 focus:border-[#171717]"
            }`}
          />
        </label>
        <div className="sm:col-span-2">
          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Pincode</span>
            <input
              inputMode="numeric"
              value={form.pincode}
              onChange={(e) => handlePincodeChange(e.target.value)}
              maxLength={6}
              className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
            />
          </label>
          {pincodeLookup.status === "looking-up" && (
            <p className="mt-1 flex items-center gap-1 text-xs text-gray-400">
              <Loader2 size={11} className="animate-spin" /> Looking up city/state…
            </p>
          )}
          {pincodeLookup.status === "not-found" && (
            <p className="mt-1 text-xs font-semibold text-amber-700">
              Couldn&apos;t auto-fill city/state for this pincode - please enter them below.
            </p>
          )}
          {pincodeLookup.status === "error" && (
            <p className="mt-1 text-xs font-semibold text-red-600">
              Couldn&apos;t look this up right now - enter city/state manually.
            </p>
          )}
        </div>
        {cityStateLocked && (
          <button
            type="button"
            onClick={() => setCityStateLocked(false)}
            className="sm:col-span-2 flex items-center justify-center gap-1.5 text-xs font-bold text-gray-400 hover:text-[#171717]"
          >
            <PencilLine size={12} /> City/state look wrong? Edit manually
          </button>
        )}
        <label className="block">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-400">
            Landmark (optional)
          </span>
          <input
            value={form.landmark ?? ""}
            onChange={(e) => set("landmark", e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Type</span>
          <select
            value={form.address_type}
            onChange={(e) => set("address_type", e.target.value as AddressType)}
            className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
          >
            <option value="home">Home</option>
            <option value="office">Office</option>
            <option value="other">Other</option>
          </select>
        </label>
      </div>

      <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={!!form.is_default}
          onChange={(e) => set("is_default", e.target.checked)}
        />
        Set as default address
      </label>

      {error && UNSERVICEABLE_ERROR_PATTERN.test(error) ? (
        <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
          <p>{error}</p>
          <button
            type="button"
            onClick={handleRegisterInterest}
            disabled={interestState === "submitting" || interestState === "done"}
            className="mt-2 shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {interestState === "done"
              ? "Thanks! We'll notify you 🎉"
              : interestState === "submitting"
                ? "Submitting..."
                : "I'm interested — notify me"}
          </button>
        </div>
      ) : error ? (
        <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>
      ) : null}

      <div className="mt-5 flex gap-3">
        <button
          onClick={submit}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving && <Loader2 size={14} className="animate-spin" />} Save address
        </button>
        <button onClick={onCancel} className="rounded-xl border border-black/10 px-5 py-2.5 text-sm font-bold hover:bg-gray-50">
          Cancel
        </button>
      </div>
    </div>
  );
}

function AddressesTab({ initialEditId }: { initialEditId?: number | null }) {
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Address | null>(null);
  const [settingDefaultId, setSettingDefaultId] = useState<number | null>(null);
  const appliedInitialEditRef = useRef(false);

  const load = () => {
    setError(null);
    apiClient<AddressListResponse>("/users/addresses")
      .then((res) => setAddresses(res.addresses))
      .catch(() => setError("Couldn't load your addresses."));
  };

  useEffect(load, []);

  // Deep-linked from checkout's "needs a precise location" error (?tab=
  // addresses&editAddress=<id>) - open that address's edit form directly and
  // scroll it into view, instead of leaving the customer to hunt for which
  // of their saved addresses is the broken one.
  useEffect(() => {
    if (!initialEditId || !addresses || appliedInitialEditRef.current) return;
    if (!addresses.some((a) => a.id === initialEditId)) return;
    appliedInitialEditRef.current = true;
    setEditingId(initialEditId);
    requestAnimationFrame(() => {
      document
        .getElementById(`address-${initialEditId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [initialEditId, addresses]);

  const handleCreate = async (payload: AddressPayload) => {
    await apiClient<Address>("/users/addresses", { method: "POST", body: payload });
    setAdding(false);
    load();
  };

  const handleUpdate = async (id: number, payload: AddressPayload) => {
    await apiClient<Address>(`/users/addresses/${id}`, { method: "PATCH", body: payload });
    setEditingId(null);
    load();
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await apiClient(`/users/addresses/${id}`, { method: "DELETE" });
      load();
    } catch {
      setError("Couldn't delete this address.");
    } finally {
      setDeletingId(null);
    }
  };

  // BUG-113: direct "Set as default" action on the address list itself -
  // the capability already existed end-to-end (backend PATCH + the toggle
  // inside AddressForm), it just wasn't surfaced as a one-click action
  // without opening the full edit form first.
  const handleSetDefault = async (id: number) => {
    setSettingDefaultId(id);
    try {
      await apiClient(`/users/addresses/${id}`, { method: "PATCH", body: { is_default: true } });
      load();
    } catch {
      setError("Couldn't set this address as default.");
    } finally {
      setSettingDefaultId(null);
    }
  };

  if (error && !addresses)
    return <div className="rounded-3xl bg-red-50 p-6 text-sm font-semibold text-red-700">{error}</div>;
  if (!addresses) return <div className="h-48 animate-pulse rounded-3xl bg-gray-100" />;

  return (
    <div className="space-y-4">
      {addresses.map((addr) =>
        editingId === addr.id ? (
          <div key={addr.id} id={`address-${addr.id}`}>
            <AddressForm
              initial={{
                full_name: addr.full_name,
                mobile: addr.mobile,
                address_line_1: addr.address_line_1,
                address_line_2: addr.address_line_2 ?? "",
                city: addr.city,
                state: addr.state,
                pincode: addr.pincode,
                landmark: addr.landmark ?? "",
                address_type: addr.address_type,
                is_default: addr.is_default,
                latitude: addr.latitude,
                longitude: addr.longitude,
              }}
              onCancel={() => setEditingId(null)}
              onSaved={(payload) => handleUpdate(addr.id, payload)}
            />
          </div>
        ) : (
          <div key={addr.id} id={`address-${addr.id}`} className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-gray-600">
                    {addr.address_type}
                  </span>
                  {addr.is_default ? (
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-[#b4832e]">
                      Default
                    </span>
                  ) : (
                    <button
                      onClick={() => handleSetDefault(addr.id)}
                      disabled={settingDefaultId === addr.id}
                      className="rounded-full border border-black/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-gray-500 hover:border-black/20 hover:text-[#171717] disabled:opacity-50"
                    >
                      {settingDefaultId === addr.id ? "Setting…" : "Set as default"}
                    </button>
                  )}
                </div>
                <p className="mt-2 text-sm font-bold">{addr.full_name}</p>
                <p className="text-sm text-gray-500">{addr.mobile}</p>
                <p className="mt-1 max-w-md text-sm leading-6 text-gray-600">
                  {[addr.address_line_1, addr.address_line_2, addr.landmark, addr.city, addr.state, addr.pincode]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  onClick={() => setEditingId(addr.id)}
                  className="grid h-9 w-9 place-items-center rounded-xl border border-black/10 hover:bg-gray-50"
                  aria-label="Edit address"
                >
                  <Pencil size={14} />
                </button>
                {addr.can_delete && (
                  <button
                    onClick={() => setDeleteTarget(addr)}
                    disabled={deletingId === addr.id}
                    className="grid h-9 w-9 place-items-center rounded-xl border border-red-100 text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                    aria-label="Delete address"
                  >
                    {deletingId === addr.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  </button>
                )}
              </div>
            </div>
          </div>
        ),
      )}

      {adding ? (
        <AddressForm initial={EMPTY_ADDRESS_FORM} onCancel={() => setAdding(false)} onSaved={handleCreate} />
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex w-full items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-black/10 py-6 text-sm font-bold text-gray-500 hover:border-black/20 hover:text-[#171717]"
        >
          <Plus size={16} /> Add new address
        </button>
      )}

      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this address?"
        description={
          deleteTarget
            ? `Delete the ${deleteTarget.address_type.toLowerCase()} address for ${deleteTarget.full_name}? This can't be undone.`
            : undefined
        }
        confirmLabel="Delete"
        loading={!!deleteTarget && deletingId === deleteTarget.id}
        onConfirm={async () => {
          if (deleteTarget) await handleDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

const MEASUREMENT_FIELDS: { key: keyof Measurement; label: string; unit: string }[] = [
  { key: "chest", label: "Chest", unit: "in" },
  { key: "waist", label: "Waist", unit: "in" },
  { key: "hips", label: "Hips", unit: "in" },
  { key: "shoulder", label: "Shoulder", unit: "in" },
  { key: "neck", label: "Neck", unit: "in" },
  { key: "sleeve_length", label: "Sleeve length", unit: "in" },
  { key: "inseam", label: "Inseam", unit: "in" },
  { key: "height", label: "Height", unit: "in" },
];

function MeasurementCard({ measurement, onSaved }: { measurement: Measurement; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [fitPreference, setFitPreference] = useState(measurement.fit_preference ?? "");
  const [notes, setNotes] = useState(measurement.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startEdit = () => {
    const initial: Record<string, string> = {};
    for (const f of MEASUREMENT_FIELDS) {
      const v = measurement[f.key];
      initial[f.key as string] = v == null ? "" : String(v);
    }
    setForm(initial);
    setFitPreference(measurement.fit_preference ?? "");
    setNotes(measurement.notes ?? "");
    setEditing(true);
  };

  const submit = async () => {
    setSaving(true);
    setError(null);
    const payload: MeasurementUpdatePayload = {
      fit_preference: (fitPreference || null) as MeasurementUpdatePayload["fit_preference"],
      notes: notes.trim() || null,
    };
    for (const f of MEASUREMENT_FIELDS) {
      const raw = form[f.key as string];
      const num = raw === "" ? null : Number(raw);
      (payload as Record<string, unknown>)[f.key as string] =
        num == null || Number.isNaN(num) ? null : num;
    }
    try {
      await apiClient<Measurement>(`/users/measurements/${measurement.id}`, {
        method: "PATCH",
        body: payload,
      });
      setEditing(false);
      onSaved();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Couldn't save this profile.");
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black">{measurement.profile_name}</h3>
          <button onClick={() => setEditing(false)} className="text-gray-400 hover:text-gray-700">
            <X size={18} />
          </button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {MEASUREMENT_FIELDS.map((f) => (
            <label className="block" key={f.key as string}>
              <span className="text-xs font-bold uppercase tracking-wide text-gray-400">
                {f.label} ({f.unit})
              </span>
              <input
                type="number"
                step="0.1"
                value={form[f.key as string] ?? ""}
                onChange={(e) => setForm((s) => ({ ...s, [f.key as string]: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
              />
            </label>
          ))}
          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Fit preference</span>
            <select
              value={fitPreference}
              onChange={(e) => setFitPreference(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
            >
              <option value="">Not set</option>
              <option value="slim">Slim</option>
              <option value="regular">Regular</option>
              <option value="loose">Loose</option>
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="text-xs font-bold uppercase tracking-wide text-gray-400">Notes</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="mt-1.5 w-full rounded-xl border border-black/10 px-3.5 py-2.5 text-sm focus:border-[#171717] focus:outline-none"
            />
          </label>
        </div>

        {error && <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>}

        <div className="mt-5 flex gap-3">
          <button
            onClick={submit}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-xl bg-[#171717] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving && <Loader2 size={14} className="animate-spin" />} Save
          </button>
          <button onClick={() => setEditing(false)} className="rounded-xl border border-black/10 px-5 py-2.5 text-sm font-bold hover:bg-gray-50">
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-black">{measurement.profile_name}</h3>
            {measurement.is_default && (
              <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-[#b4832e]">
                <Star size={10} fill="currentColor" /> Default
              </span>
            )}
          </div>
          {measurement.gender && (
            <p className="mt-1 text-xs capitalize text-gray-400">
              {measurement.gender}
              {measurement.fit_preference ? ` · ${measurement.fit_preference} fit` : ""}
            </p>
          )}
        </div>
        <button
          onClick={startEdit}
          className="grid h-9 w-9 place-items-center rounded-xl border border-black/10 hover:bg-gray-50"
          aria-label="Edit measurements"
        >
          <Pencil size={14} />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {MEASUREMENT_FIELDS.map((f) => {
          const v = measurement[f.key];
          return (
            <div key={f.key as string}>
              <p className="text-xs font-bold uppercase tracking-wide text-gray-400">{f.label}</p>
              <p className="mt-0.5 text-sm font-semibold">{v != null ? `${v} ${f.unit}` : "-"}</p>
            </div>
          );
        })}
      </div>

      {measurement.notes && (
        <p className="mt-4 border-t border-black/5 pt-4 text-sm text-gray-500">{measurement.notes}</p>
      )}
    </div>
  );
}

function MeasurementsTab() {
  const [data, setData] = useState<MeasurementListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setError(null);
    apiClient<MeasurementListResponse>("/users/measurements")
      .then(setData)
      .catch(() => setError("Couldn't load your measurement profiles."));
  };

  useEffect(load, []);

  if (error && !data)
    return <div className="rounded-3xl bg-red-50 p-6 text-sm font-semibold text-red-700">{error}</div>;
  if (!data) return <div className="h-48 animate-pulse rounded-3xl bg-gray-100" />;

  if (data.measurements.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-3xl border border-black/5 bg-white px-6 py-16 text-center">
        <Ruler size={32} className="text-gray-300" />
        <p className="mt-4 text-base font-bold">No measurement profiles yet</p>
        <p className="mt-1 max-w-sm text-sm text-gray-500">
          Our team takes your measurements at your first pickup and saves them here for future
          orders.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">
        Measurement profiles are created by our team at pickup. You can review and update the values
        here at any time.
      </p>
      {data.measurements.map((m) => (
        <MeasurementCard key={m.id} measurement={m} onSaved={load} />
      ))}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

function ProfileSidebar({
  user,
  tab,
  setTab,
  onLogout,
  loggingOut,
}: {
  user: WebUser | null;
  tab: Tab;
  setTab: (t: Tab) => void;
  onLogout: () => void;
  loggingOut: boolean;
}) {
  const displayName = user?.FirstName || user?.FullName || "Your account";
  const initials = (displayName.charAt(0) || "U").toUpperCase();

  return (
    <aside className="lg:w-72 lg:shrink-0">
      <div className="rounded-3xl border border-black/5 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3 border-b border-black/5 pb-5">
          <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-ink text-base font-black text-white">
            {user?.ProfileImageUrl ? (
              <Image src={user.ProfileImageUrl} alt="" fill sizes="48px" className="object-cover" />
            ) : (
              initials
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-black">{displayName}</p>
            <p className="truncate text-xs text-muted">{user?.Email ?? user?.Mobile ?? ""}</p>
          </div>
        </div>

        <nav className="mt-4 space-y-1">
          {TABS.map(({ key, label, description, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-bold transition ${
                tab === key ? "bg-ink text-white" : "text-ink hover:bg-cream-deep"
              }`}
            >
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                  tab === key ? "bg-white/10" : "bg-cream-deep"
                }`}
              >
                <Icon size={16} className={tab === key ? "text-gold" : "text-gold-deep"} />
              </span>
              <span className="flex-1">
                {label}
                <span className={`block text-xs font-medium ${tab === key ? "text-white/60" : "text-muted"}`}>
                  {description}
                </span>
              </span>
              <ChevronRight size={15} className={tab === key ? "text-white/40" : "text-gray-300"} />
            </button>
          ))}
        </nav>

        <button
          onClick={onLogout}
          disabled={loggingOut}
          className="mt-4 flex w-full items-center gap-3 rounded-xl border-t border-black/5 px-3 pt-4 text-sm font-bold text-red-600 transition hover:text-red-700 disabled:opacity-50"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-50">
            {loggingOut ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
          </span>
          Log out
        </button>
      </div>
    </aside>
  );
}

function ProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, checked, fetchSession, logout } = useAuth();
  const [tab, setTab] = useState<Tab>("overview");
  const [loggingOut, setLoggingOut] = useState(false);

  // Deep link support - /profile?tab=addresses&editAddress=<id> opens
  // straight to that address's edit form (from checkout's "needs a
  // precise location" error); /profile?tab=referral opens the referral
  // tab directly (from the post-order success screen's "Get my referral
  // code" link) - generalized to any valid Tab key rather than
  // special-casing "addresses" alone.
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam && TABS.some((t) => t.key === tabParam)) setTab(tabParam as Tab);
  }, [searchParams]);

  const editAddressParam = searchParams.get("editAddress");
  const initialEditAddressId = editAddressParam ? Number(editAddressParam) : null;

  useEffect(() => {
    if (!checked) fetchSession();
  }, [checked, fetchSession]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    router.push("/");
  };

  if (!checked) {
    return (
      <main className="mx-auto flex max-w-6xl items-center justify-center px-5 py-24 lg:px-8">
        <Loader2 className="animate-spin text-gray-400" size={28} />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-4xl px-5 py-20 text-center lg:px-8">
        <h1 className="text-3xl font-black">Sign in to view your profile</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-gray-500">
          Manage your details, addresses and measurements once you&apos;re signed in.
        </p>
        <Link
          href="/login?redirect=/profile"
          className="mt-8 inline-flex rounded-xl bg-ink px-6 py-3.5 text-sm font-bold text-white shadow-lg hover:-translate-y-0.5"
        >
          Log in
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-12 lg:px-8">
      <p className="text-xs font-black uppercase tracking-[.2em] text-gold-deep">Account</p>
      <h1 className="mt-2 text-4xl font-black tracking-[-.03em]">
        {user.FirstName ? `Hi, ${user.FirstName}` : "My account"}
      </h1>

      <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:items-start">
        <ProfileSidebar user={user} tab={tab} setTab={setTab} onLogout={handleLogout} loggingOut={loggingOut} />

        <div className="min-w-0 flex-1">
          {tab === "orders" && <OrdersPanel />}
          {tab === "overview" && <OverviewTab />}
          {tab === "addresses" && <AddressesTab initialEditId={initialEditAddressId} />}
          {tab === "measurements" && <MeasurementsTab />}
          {tab === "referral" && <ReferralTab />}
        </div>
      </div>
    </main>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProfileContent />
    </Suspense>
  );
}
