"use client";

import Image from "next/image";

type ProfilePhotoFieldProps = {
  currentPhoto: string | null;
  alt: string;
  photoFile: File | null;
  onFileChange: (file: File | null) => void;
  onRemove: () => void;
};

// Renders the profile photo field component.
export default function ProfilePhotoField({
  currentPhoto,
  alt,
  photoFile,
  onFileChange,
  onRemove,
}: ProfilePhotoFieldProps) {
  return (
    <div className="grid min-w-0 max-w-full gap-2 rounded-xl border border-border bg-surface-2/50 p-3">
      <span className="text-sm text-muted">Profile photo</span>
      {currentPhoto ? (
        <Image
          src={currentPhoto}
          alt={alt}
          width={96}
          height={96}
          className="h-24 w-24 rounded-full border border-border object-cover"
        />
      ) : (
        <div className="grid h-24 w-24 place-items-center rounded-full border border-dashed border-border text-xs text-muted">
          No photo
        </div>
      )}

      <div className="max-w-full overflow-hidden">
        <input
          type="file"
          accept="image/*"
          onChange={(event) => onFileChange(event.target.files?.[0] || null)}
          className="w-full min-w-0 max-w-full text-sm"
        />
      </div>
      {photoFile ? <p className="break-words text-xs text-muted">Selected: {photoFile.name}</p> : null}

      <button
        type="button"
        onClick={onRemove}
        className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-border px-3 text-sm font-medium text-foreground hover:bg-surface sm:w-auto"
      >
        Remove photo
      </button>
    </div>
  );
}
