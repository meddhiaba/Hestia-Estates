"use client";

import { useState } from "react";

import { apiFetchClient } from "@/lib/api/client";

type ConsultationRequestPayload = {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  message: string;
};

type ConsultationApiResponse = {
  success: boolean;
  message: string;
};

// Renders the consultation request form component.
export default function ConsultationRequestForm() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Handles on submit.
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setLoading(true);
    setFeedback(null);

    try {
      const payload: ConsultationRequestPayload = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        message: message.trim(),
      };

      const res = await apiFetchClient<ConsultationApiResponse>("/contact/consultation", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setFeedback({ type: "success", text: res.message || "Your consultation request has been sent." });
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setMessage("");
    } catch (error: unknown) {
      const fallback = "We could not send your request right now. Please try again.";
      if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
        setFeedback({ type: "error", text: error.message || fallback });
      } else {
        setFeedback({ type: "error", text: fallback });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="mt-6 grid gap-4" onSubmit={onSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="text-sm font-medium text-foreground">First name</span>
          <input
            type="text"
            name="first_name"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="h-11 rounded-xl border border-border bg-surface px-3 text-foreground shadow-sm outline-none focus:border-brand/40 focus:ring-2 focus:ring-brand/25"
            placeholder="First name"
          />
        </label>
        <label className="grid gap-1.5">
          <span className="text-sm font-medium text-foreground">Last name</span>
          <input
            type="text"
            name="last_name"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className="h-11 rounded-xl border border-border bg-surface px-3 text-foreground shadow-sm outline-none focus:border-brand/40 focus:ring-2 focus:ring-brand/25"
            placeholder="Last name"
          />
        </label>
      </div>

      <label className="grid gap-1.5">
        <span className="text-sm font-medium text-foreground">Email</span>
        <input
          type="email"
          name="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-11 rounded-xl border border-border bg-surface px-3 text-foreground shadow-sm outline-none focus:border-brand/40 focus:ring-2 focus:ring-brand/25"
          placeholder="you@example.com"
        />
      </label>

      <label className="grid gap-1.5">
        <span className="text-sm font-medium text-foreground">Phone (optional)</span>
        <input
          type="tel"
          name="phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="h-11 rounded-xl border border-border bg-surface px-3 text-foreground shadow-sm outline-none focus:border-brand/40 focus:ring-2 focus:ring-brand/25"
          placeholder="+216..."
        />
      </label>

      <label className="grid gap-1.5">
        <span className="text-sm font-medium text-foreground">How can we help?</span>
        <textarea
          name="message"
          required
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="rounded-xl border border-border bg-surface px-3 py-2 text-foreground shadow-sm outline-none focus:border-brand/40 focus:ring-2 focus:ring-brand/25"
          placeholder="Tell us about the home or investment opportunity you are looking for."
        />
      </label>

      {feedback ? (
        <p
          className={`rounded-xl border px-3 py-2 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={loading}
        className="inline-flex h-12 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Sending..." : "Send Consultation Request"}
      </button>
    </form>
  );
}
