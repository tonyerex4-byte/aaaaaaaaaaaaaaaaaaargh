export default function Newsletter() {
  return (
    <section className="newsletter panel mt-8 w-full p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-wide text-foreground">Get R3X updates</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Subscribe for AI tips, Premium announcements, and new features.
          </p>
        </div>
        <form
          action="https://YOUR_EMAIL_PROVIDER_SUBSCRIBE_URL"
          method="POST"
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col sm:flex-row gap-2 max-w-md"
        >
          <input
            type="email"
            name="email"
            placeholder="you@example.com"
            required
            className="flex-1 min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary transition-colors"
          />
          <button
            type="submit"
            className="btn-neon px-4 py-2 text-sm"
          >
            Subscribe
          </button>
        </form>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        No spam. Unsubscribe anytime.
      </p>
    </section>
  );
}