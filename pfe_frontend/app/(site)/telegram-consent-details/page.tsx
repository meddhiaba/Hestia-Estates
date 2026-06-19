// Renders the telegram consent details page component.
export default function TelegramConsentDetailsPage() {
  return (
    <main className="max-w-2xl mx-auto px-4 py-10 animate-[ui-fade-up_200ms_ease]">
      <h1 className="font-heading text-2xl mb-4">Telegram Data Usage</h1>

      <section className="space-y-4 text-sm text-muted">
        <p>
          When you use Telegram to schedule a visit, we collect only the
          information necessary to facilitate the appointment.
        </p>

        <h2 className="font-heading text-lg text-foreground">What we collect</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Your Telegram chat ID</li>
          <li>Your Telegram username (if available)</li>
          <li>Messages exchanged for scheduling</li>
        </ul>

        <h2 className="font-heading text-lg text-foreground">Why we collect it</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>To create and manage your appointment</li>
          <li>To allow communication with the agent</li>
          <li>To ensure proper booking confirmation</li>
        </ul>

        <h2 className="font-heading text-lg text-foreground">Data protection</h2>
        <p>
          Your data is handled securely and is not shared with third parties
          outside of the scheduling process.
        </p>
      </section>
    </main>
  );
}