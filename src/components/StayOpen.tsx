"use client";

import { useState } from "react";

/** A panel whose first open state does not change when the page refreshes after a save. */
export function StayOpen({ initiallyOpen, children }: { initiallyOpen: boolean; children: React.ReactNode }) {
  const [open] = useState(initiallyOpen);
  return (
    <details className="card" open={open}>
      {children}
    </details>
  );
}
