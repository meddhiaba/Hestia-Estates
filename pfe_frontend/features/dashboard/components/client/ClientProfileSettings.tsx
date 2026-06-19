"use client";

import { useState } from "react";

import AccountPasswordSection from "@/features/dashboard/components/shared/profile/AccountPasswordSection";
import ProfilePhotoField from "@/features/dashboard/components/shared/profile/ProfilePhotoField";
import ProfileStatusAlert from "@/features/dashboard/components/shared/profile/ProfileStatusAlert";
import ProfileTextField from "@/features/dashboard/components/shared/profile/ProfileTextField";
import { apiFetchClient } from "@/lib/api/client";
import { toDisplayError } from "@/lib/api/error-display";

type ProfileState = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  profile_photo_url: string | null;
};

type ProfileVerificationData = {
  verification_required: true;
  pending_email: string;
  profile?: ProfileState | null;
};

type ProfileUpdateResponse = {
  success: true;
  message?: string;
  data?: ProfileState | ProfileVerificationData;
};

// Handles is verification payload.
function isVerificationPayload(data: unknown): data is ProfileVerificationData {
  if (!data || typeof data !== "object") return false;
  return Boolean((data as { verification_required?: boolean }).verification_required);
}

// Normalizes profile.
function normalizeProfile(data: Partial<ProfileState>): ProfileState {
  return {
    first_name: data.first_name || "",
    last_name: data.last_name || "",
    email: data.email || "",
    phone: data.phone || "",
    profile_photo_url: data.profile_photo_url || null,
  };
}

// Renders the client profile settings component.
export default function ClientProfileSettings({ initialProfile }: { initialProfile: ProfileState }) {
  const [profile, setProfile] = useState<ProfileState>(normalizeProfile(initialProfile));
  const [profileStatus, setProfileStatus] = useState<{
    type: "success" | "error";
    message: string;
    details?: string[];
  } | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [awaitingEmailVerification, setAwaitingEmailVerification] = useState(false);

  // Submits profile.
  async function submitProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileLoading(true);
    setProfileStatus(null);

    const form = new FormData();
    form.append("first_name", profile.first_name);
    form.append("last_name", profile.last_name);
    form.append("email", profile.email);
    form.append("phone", profile.phone);

    if (verificationCode.trim()) {
      form.append("verification_code", verificationCode.trim());
    }
    if (photoFile) {
      form.append("photo", photoFile);
    }
    if (removePhoto) {
      form.append("remove_photo", "true");
    }

    try {
      const response = await apiFetchClient<ProfileUpdateResponse>("/client-portal/profile", {
        method: "PUT",
        body: form,
      });

      const payload = response?.data;
      if (isVerificationPayload(payload)) {
        if (payload.profile) {
          setProfile(normalizeProfile(payload.profile));
        }
        setPhotoFile(null);
        setRemovePhoto(false);
        setAwaitingEmailVerification(true);
        setProfileStatus({
          type: "success",
          message: response?.message || `Verification code sent to ${payload.pending_email}. Enter it to confirm email change.`,
        });
        return;
      }

      if (payload && typeof payload === "object") {
        setProfile(normalizeProfile(payload as ProfileState));
      }

      setPhotoFile(null);
      setRemovePhoto(false);
      setVerificationCode("");
      setAwaitingEmailVerification(false);
      setProfileStatus({ type: "success", message: response?.message || "Profile updated successfully." });
    } catch (error) {
      const display = toDisplayError(error, "Unable to update profile.");
      setProfileStatus({
        type: "error",
        message: display.message,
        details: display.details,
      });
    } finally {
      setProfileLoading(false);
    }
  }

  const currentPhoto = removePhoto ? null : profile.profile_photo_url;

  return (
    <section className="grid max-w-full grid-cols-1 gap-4 pb-24 md:pb-8 lg:grid-cols-2">
      <article className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h3 className="text-lg font-semibold text-foreground">Profile</h3>
        <p className="mt-1 text-sm text-muted">Update your contact details, photo, and verify email changes securely.</p>

        <form className="mt-4 grid max-w-full gap-3" onSubmit={submitProfile}>
          <ProfileTextField
            label="First name"
            value={profile.first_name}
            required
            onChange={(value) => setProfile((prev) => ({ ...prev, first_name: value }))}
          />
          <ProfileTextField
            label="Last name"
            value={profile.last_name}
            required
            onChange={(value) => setProfile((prev) => ({ ...prev, last_name: value }))}
          />
          <ProfileTextField
            label="Email"
            value={profile.email}
            type="email"
            required
            onChange={(value) => {
              setProfile((prev) => ({ ...prev, email: value }));
              setAwaitingEmailVerification(false);
            }}
          />
          <ProfileTextField
            label="Phone"
            value={profile.phone}
            required
            onChange={(value) => setProfile((prev) => ({ ...prev, phone: value }))}
          />

          <ProfilePhotoField
            currentPhoto={currentPhoto}
            alt="Client profile"
            photoFile={photoFile}
            onFileChange={(next) => {
              setPhotoFile(next);
              if (next) {
                setRemovePhoto(false);
              }
            }}
            onRemove={() => {
              setPhotoFile(null);
              setRemovePhoto(true);
            }}
          />

          {awaitingEmailVerification ? (
            <ProfileTextField
              label="Verification code (email change)"
              value={verificationCode}
              placeholder="Enter the code sent to your new email"
              onChange={setVerificationCode}
            />
          ) : null}

          <ProfileStatusAlert status={profileStatus} />

          <button
            type="submit"
            disabled={profileLoading}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
          >
            {profileLoading ? "Saving..." : "Save profile"}
          </button>
        </form>
      </article>

      <AccountPasswordSection
        endpoint="/client-portal/change-password"
        description="Change your password to keep your account secure."
        successMessage="Password changed successfully."
      />
    </section>
  );
}
