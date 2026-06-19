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
  timezone: string;
  profile_photo_url: string | null;
};

type ApiItemSuccess<T> = {
  success: true;
  message?: string;
  data: T;
};

// Renders the agent profile settings component.
export default function AgentProfileSettings({ initialProfile }: { initialProfile: ProfileState }) {
  const [profile, setProfile] = useState<ProfileState>(initialProfile);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{
    type: "success" | "error";
    message: string;
    details?: string[];
  } | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);

  // Submits profile.
  async function submitProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileLoading(true);
    setProfileStatus(null);

    const form = new FormData();
    form.append("first_name", profile.first_name);
    form.append("last_name", profile.last_name);
    form.append("phone", profile.phone);
    form.append("timezone", profile.timezone);
    if (photoFile) {
      form.append("photo", photoFile);
    }
    if (removePhoto) {
      form.append("remove_photo", "true");
    }

    try {
      const response = await apiFetchClient<ApiItemSuccess<ProfileState>>("/staff/auth/profile", {
        method: "PUT",
        body: form,
      });

      const updatedProfile = response?.data;
      if (updatedProfile) {
        setProfile({
          ...updatedProfile,
          phone: updatedProfile.phone || "",
          timezone: updatedProfile.timezone || "",
          profile_photo_url: updatedProfile.profile_photo_url || null,
        });
      }

      setPhotoFile(null);
      setRemovePhoto(false);
      setProfileStatus({
        type: "success",
        message: response?.message || "Profile updated successfully.",
      });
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
        <p className="mt-1 text-sm text-muted">Manage your personal information used by clients and scheduling flows.</p>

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
          <ProfileTextField label="Email (read only)" value={profile.email} readOnly />
          <ProfileTextField
            label="Phone"
            value={profile.phone}
            onChange={(value) => setProfile((prev) => ({ ...prev, phone: value }))}
          />
          <ProfileTextField
            label="Timezone"
            value={profile.timezone}
            placeholder="Africa/Lagos"
            onChange={(value) => setProfile((prev) => ({ ...prev, timezone: value }))}
          />

          <ProfilePhotoField
            currentPhoto={currentPhoto}
            alt="Agent profile"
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
        endpoint="/staff/auth/change-password"
        description="Change your password to protect your agent session."
        successMessage="Password changed successfully."
      />
    </section>
  );
}
