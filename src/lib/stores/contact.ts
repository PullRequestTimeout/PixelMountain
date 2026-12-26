import { writable } from "svelte/store";
import type { packages, topics } from "$lib/content/contact";

export type ContactTopic = keyof typeof topics;
export type ContactPackage = keyof typeof packages;

interface ContactState {
	open: boolean;
	topic?: ContactTopic;
	package?: ContactPackage;
}

// The contact panel replaces the contact page and can be opened from anywhere
export const contact = writable<ContactState>({ open: false });

export const openContact = (topic: ContactTopic = "web", pkg?: ContactPackage) =>
	contact.set({ open: true, topic, package: pkg });

export const closeContact = () => contact.update((state) => ({ ...state, open: false }));
