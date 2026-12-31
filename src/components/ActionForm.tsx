"use client";

import { startTransition, useActionState, useState } from "react";
import type { State } from "@/lib/actions";

/** A form that shows the result and keeps what was typed when something is wrong. */
export function ActionForm({
  action,
  children,
  className = "stack",
}: {
  action: (state: State, form: FormData) => Promise<State>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, null);
  const [tooBig, setTooBig] = useState(false);
  return (
    <form
      action={run}
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const data = new FormData(event.currentTarget, submitter);
        // A file over the server's limit would fail with a blank error page, so stop it here.
        const big = [...data.values()].some((v) => v instanceof File && v.size > 10 * 1024 * 1024);
        setTooBig(big);
        if (big) return;
        // A message box should empty once the message has gone.
        if (submitter?.hasAttribute("data-reset")) event.currentTarget.reset();
        startTransition(() => run(data));
      }}
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {tooBig && (
        <p role="alert" className="notice-bad">
          The file must be smaller than 10 MB.
        </p>
      )}
      {state?.error && (
        <p role="alert" className="notice-bad">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="notice-good">
          {state.ok}
        </p>
      )}
    </form>
  );
}
