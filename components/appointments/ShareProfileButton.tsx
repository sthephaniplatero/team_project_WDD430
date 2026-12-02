"use client";

import { Check, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * "Share your profile" call to action for professionals with no bookings yet.
 * Uses the native share sheet when the device has one, otherwise copies the
 * public profile link to the clipboard.
 */
export function ShareProfileButton({ profilePath }: { profilePath: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function share() {
    const url = new URL(profilePath, window.location.origin).toString();

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Book me on Viable", url });
        return;
      } catch (error) {
        // The user closed the share sheet: nothing to do. Anything else falls back to copying.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked: open the profile so the link can be copied from the address bar.
      window.open(url, "_blank", "noopener");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={share}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-amber-400 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        {copied ? (
          <Check aria-hidden="true" className="size-4" strokeWidth={2} />
        ) : (
          <Share2 aria-hidden="true" className="size-4" strokeWidth={2} />
        )}
        {copied ? "Link copied" : "Share your profile"}
      </button>
      <span role="status" className="sr-only">
        {copied ? "Profile link copied to the clipboard" : ""}
      </span>
    </>
  );
}
