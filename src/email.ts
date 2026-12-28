/**
 * The forms of /raporto/ send nothing themselves: they write an email to the team, and the visitor sends it from their own address
 * (EmailDialog.astro, the same way as the mentoring site).
 */
import { contactEmail } from './contact.ts';

/** A mailto: address longer than this may be cut by some email programs, so the dialog advises copying instead. */
const LONG = 2000;

/** The lines of a message: a label with its value, left out when there is none. */
export const lines = (rows: [label: string, value: string][]) => rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');

/** Opens the dialog with the email ready to copy, or to open in the visitor's email program. */
export function showEmail(subject: string, body: string) {
  const dialog = document.querySelector<HTMLDialogElement>('[data-email-dialog]')!;
  const href = `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`;
  for (const [key, value] of Object.entries({ to: contactEmail, subject, body })) {
    dialog.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-value="${key}"]`)!.value = value;
  }
  dialog.querySelector<HTMLAnchorElement>('[data-email-open]')!.href = href;
  dialog.querySelector<HTMLElement>('[data-email-long]')!.hidden = href.length <= LONG;
  dialog.showModal();
}
