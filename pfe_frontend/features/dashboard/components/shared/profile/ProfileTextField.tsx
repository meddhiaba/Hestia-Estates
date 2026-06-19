"use client";

type ProfileTextFieldProps = {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  required?: boolean;
  type?: "email" | "text";
  placeholder?: string;
};

// Renders the profile text field component.
export default function ProfileTextField({
  label,
  value,
  onChange,
  readOnly = false,
  required = false,
  type = "text",
  placeholder,
}: ProfileTextFieldProps) {
  return (
    <label className="grid min-w-0 max-w-full gap-1">
      <span className="text-sm text-muted">{label}</span>
      <input
        required={required}
        type={type}
        value={value}
        readOnly={readOnly}
        placeholder={placeholder}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        className={`h-11 w-full min-w-0 max-w-full rounded-xl border border-border px-3 ${
          readOnly ? "bg-surface-2 text-muted" : "bg-surface"
        }`}
      />
    </label>
  );
}
