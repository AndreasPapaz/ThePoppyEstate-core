"use client";

import { useRef, useSyncExternalStore } from "react";
import { FORM_NAME_FIELD, HONEYPOT_FIELD, RENDERED_AT_FIELD } from "@/lib/bot-protection";

function emptySubscribe() {
  return () => {};
}

function useFormRenderedAt() {
  const valueRef = useRef("");
  return useSyncExternalStore(
    emptySubscribe,
    () => {
      if (!valueRef.current) {
        valueRef.current = String(Date.now());
      }
      return valueRef.current;
    },
    () => ""
  );
}

/** A value computed only in the browser (e.g. today's date for a date input's `min`); undefined during SSR so a build-time value is never baked in. */
export function useClientValue<T>(getValue: () => T): T | undefined {
  return useSyncExternalStore(emptySubscribe, getValue, () => undefined);
}

/** Honeypot + form name + render timestamp. Read server-side by @/lib/bot-protection. */
export function FormBotFields({ formName }: { formName: string }) {
  const renderedAt = useFormRenderedAt();
  return (
    <>
      <div className="hp-field" aria-hidden="true">
        <label htmlFor={HONEYPOT_FIELD}>Leave this field blank</label>
        <input
          id={HONEYPOT_FIELD}
          name={HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          data-bwignore
          data-form-type="other"
          defaultValue=""
        />
      </div>
      <input type="hidden" name={FORM_NAME_FIELD} value={formName} />
      <input type="hidden" name={RENDERED_AT_FIELD} value={renderedAt} />
    </>
  );
}
