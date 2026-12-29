// The mailbox's settings, and whether it can be read
import { MAIL_PASSWORD, MAIL_USER } from "$app/env/private";
import { accountFor, readHeaders } from "./mailbox.ts";

export const mailbox = MAIL_USER && MAIL_PASSWORD ? accountFor(MAIL_USER, MAIL_PASSWORD) : null;

export const readMail = (since: Date) => (mailbox ? readHeaders(mailbox, since) : null);
