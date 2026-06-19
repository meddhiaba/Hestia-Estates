"use client";

import { useMemo, useState } from "react";

import { composeEmailHref } from "@/lib/email";

type FeedbackTopic = "inaccurate-info" | "wrong-price" | "wrong-location" | "other";

const TOPICS: { value: FeedbackTopic; label: string }[] = [
  { value: "inaccurate-info", label: "Inaccurate information" },
  { value: "wrong-price", label: "Price issue" },
  { value: "wrong-location", label: "Location issue" },
  { value: "other", label: "Other" },
];

// Handles topic label.
function topicLabel(value: FeedbackTopic) {
  return TOPICS.find((topic) => topic.value === value)?.label ?? "Other";
}

// Renders the property feedback card component.
export default function PropertyFeedbackCard({
  propertyId,
  propertyTitle,
  recipientEmail,
}: {
  propertyId: string;
  propertyTitle: string;
  recipientEmail: string;
}) {
  const [topic, setTopic] = useState<FeedbackTopic>("inaccurate-info");
  const [message, setMessage] = useState("");

  const feedbackHref = useMemo(() => {
    const subject = `Property feedback - ${propertyTitle}`;
    const body = [
      "Hello Hestia team,",
      "",
      `Property ID: ${propertyId}`,
      `Property title: ${propertyTitle}`,
      `Feedback topic: ${topicLabel(topic)}`,
      "",
      "My feedback:",
      message.trim() || "(Please write your feedback here.)",
      "",
      "Thanks.",
    ].join("\n");

    return composeEmailHref({
      to: recipientEmail,
      subject,
      body,
      preferGmail: true,
    });
  }, [message, propertyId, propertyTitle, recipientEmail, topic]);

  return (
    <div className="rounded-2xl border border-border bg-surface-2/45 p-4">
      <h3 className="text-sm font-semibold text-foreground">Property feedback</h3>
      <p className="mt-1 text-xs leading-5 text-muted">
        Report wrong details (price, location, specs) and we will review this listing quickly.
      </p>

      <div className="mt-3 space-y-3">
        <label className="block text-xs font-medium text-muted" htmlFor={`feedback-topic-${propertyId}`}>
          Topic
        </label>
        <select
          id={`feedback-topic-${propertyId}`}
          className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-brand"
          value={topic}
          onChange={(event) => setTopic(event.target.value as FeedbackTopic)}
        >
          {TOPICS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>

        <label className="block text-xs font-medium text-muted" htmlFor={`feedback-message-${propertyId}`}>
          Message
        </label>
        <textarea
          id={`feedback-message-${propertyId}`}
          className="min-h-24 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand"
          placeholder="Example: the area and price look different from what I expected..."
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />

        <a
          href={feedbackHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90"
        >
          <i className="fa-solid fa-paper-plane" aria-hidden="true" />
          Send feedback by email
        </a>
      </div>
    </div>
  );
}
