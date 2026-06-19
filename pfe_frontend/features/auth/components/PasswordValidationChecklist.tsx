"use client";

type PasswordValidationChecklistProps = {
  password: string;
  confirmPassword?: string;
  className?: string;
};

type Rule = {
  id: string;
  label: string;
  passed: boolean;
};

// Renders the rule item component.
function RuleItem({ rule }: { rule: Rule }) {
  const tone = rule.passed
    ? "border-emerald-300 bg-emerald-100 text-emerald-700"
    : "border-red-300 bg-red-100 text-red-700";

  return (
    <li className={`flex items-center gap-2 text-sm ${rule.passed ? "text-emerald-700" : "text-red-700"}`}>
      <span
        aria-hidden="true"
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-xs font-bold ${tone}`}
      >
        {rule.passed ? "✓" : "✕"}
      </span>
      <span>{rule.label}</span>
    </li>
  );
}

// Renders the password validation checklist component.
export default function PasswordValidationChecklist({
  password,
  confirmPassword,
  className = "",
}: PasswordValidationChecklistProps) {
  const hasConfirm = typeof confirmPassword === "string";

  const rules: Rule[] = [
    {
      id: "min_length",
      label: "At least 8 characters",
      passed: password.length >= 8,
    },
    ...(hasConfirm
      ? [
          {
            id: "match",
            label: "Passwords match",
            passed: Boolean(password) && Boolean(confirmPassword) && password === confirmPassword,
          },
        ]
      : []),
  ];

  return (
    <div className={`rounded-2xl border border-border/70 bg-surface-2/35 px-3 py-3 ${className}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Password checks</p>
      <ul className="mt-2 grid gap-2">
        {rules.map((rule) => (
          <RuleItem key={rule.id} rule={rule} />
        ))}
      </ul>
    </div>
  );
}

