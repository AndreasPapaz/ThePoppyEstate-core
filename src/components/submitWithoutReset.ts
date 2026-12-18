import { startTransition, type FormEvent } from "react";

/**
 * An onSubmit handler that runs a form action without React's automatic form
 * reset, which would clear controlled checkboxes, radios and selects on screen
 * while their state keeps the old values. Includes the clicked submit button's name/value.
 */
export function submitWithoutReset(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => action(formData));
  };
}
