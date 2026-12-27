# If something goes wrong

Work from the top. Stop once the problem is contained, then come back for the rest.

## Someone may be in the admin

1. Open `/account` and choose **Sign out everywhere**. If you can't get in, open Supabase, then Authentication, then Users, and reset the password there.
2. Sign in and change the password on the same page. If the authenticator may be affected too, remove the factor in Supabase and set it up again.
3. Look at **Recent activity** on `/account` for sign-ins and opened logins you don't recognise.
4. Change the passwords for GitHub, Netlify, Supabase and Resend, and check who has access to each. Whoever controls GitHub or Netlify controls the admin's code.

## A client's form link reached the wrong person

Open the project and cancel the form. The link stops working straight away. Make a new one for the right person.

## A key leaked

Replace it at its source, update it in Netlify and `admin/.env`, then redeploy.

| Key                                        | Where to replace it                            | What happens                                                                                                                               |
| ------------------------------------------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `SUPABASE_SECRET_KEY`                      | Supabase, API keys                             | Forms and sign-in stop until it's updated. Do this one first                                                                               |
| `SUPABASE_PUBLISHABLE_KEY`                 | Supabase, API keys                             | Useless without a sign-in, so there's no rush                                                                                              |
| `RESEND_API_KEY`                           | Resend, API keys                               | The public site uses the same one, so update both                                                                                          |
| `RESEND_WEBHOOK_SECRET`                    | Resend, the webhook's page                     | Bounces aren't noticed until it's updated                                                                                                  |
| `JOB_SECRET`                               | `openssl rand -base64 32`                      | None, once it's in Netlify                                                                                                                 |
| `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` | Delete both, then `scripts/make-keys.mjs`      | Turn notifications on again on each device                                                                                                 |
| `MAIL_PASSWORD`                            | Namecheap Private Email, application passwords | It opens the whole mailbox, so delete the old one straight away                                                                            |
| `LEAD_SECRET`                              | `openssl rand -base64 32`                      | Update both Netlify projects. Until then the contact form still emails, but adds no leads                                                  |
| `GITHUB_TOKEN`                             | GitHub, fine-grained tokens                    | It can read clients' private code. Security checks skip packages until it's updated                                                        |
| `PAGESPEED_API_KEY`                        | Google Cloud, credentials                      | Speed scores may stop until it's updated                                                                                                   |
| `FORM_LINK_SECRET`                         | `openssl rand -base64 32`                      | Cancel open forms and make them again. Unsubscribe and report links already sent break, so check replies for anyone asking to be taken off |

## Client logins

They're encrypted, so a copy of the database alone can't be read. If the vault passphrase or recovery key may be known to someone else, or your unlocked device was used:

1. Ask every client with a login in the vault to change that password now.
2. Open `/vault` and choose **Delete the vault**, then set it up again.

## Clients' information was seen or lost

Write down what happened, when, whose information it was and what you did. BC's privacy law (PIPA) covers the business. Tell the people affected as soon as you know enough to be useful, and contact the [Office of the Information and Privacy Commissioner for BC](https://www.oipc.bc.ca/), which has a privacy breach checklist and can say what else is expected. This page isn't legal advice.

## The database is gone or damaged

Backups are JSON files in `admin/backups`, one list per table, made with `npm run backup`. There's no restore script. To restore, make a new Supabase project, run every file in `supabase/migrations` in order, add the owner, then load the tables in the order they appear in the file.
