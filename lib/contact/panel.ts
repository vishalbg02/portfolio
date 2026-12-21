export const OPEN_CONTACT_EVENT = "app:contact-open";

export type ContactTab = "message" | "book";
export type ContactTopic = "hiring" | "freelance" | "hackathon" | "hi";
export type OpenContact = { tab?: ContactTab; topic?: ContactTopic; message?: string };

export const CONTACT_PATH = "/contact";

export function openContact(detail: OpenContact = {}) {
  window.dispatchEvent(new CustomEvent<OpenContact>(OPEN_CONTACT_EVENT, { detail }));
}
