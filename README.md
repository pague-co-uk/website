# Pague website

Standalone, multi-page Next.js marketing website and API reference for Pague. Navigation uses ordinary links and API console submissions use standard HTML forms.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000. Run `npm run lint` and `npm run build` before deploying. The build runs TypeScript separately because Next.js's TypeScript CLI output capture failed in the development environment.

## Staging API console

The separate Payments and SMS developer pages each have a console that forwards requests to `https://staging.api.co.uk/api` from the website server by default. Set `PAGUE_STAGING_API_URL` to the confirmed staging base URL if different; it must use HTTPS and a hostname beginning with `staging.`. The console rejects production hosts. It accepts a user-supplied API key for the duration of the request; the application does not persist it. Do not deploy without HTTPS, and ensure reverse proxy, application, monitoring and error logs do not record form bodies, OTPs or authorization headers. Use staging credentials and test data, and confirm staging provider configuration before submitting requests. Keys need the relevant capabilities and account services. A network timeout does not confirm a payment failed; check its status before retrying. Deployment must allow outbound HTTPS to the API.

## Before launch

- Replace the contact page's link to the current site with verified contact details or a working enquiry service.
- Supply approved privacy, terms and security documents.
- Confirm product availability, integration details, brand assets and copy with Pague. Checkout is presented as in development.
- Configure the production domain, HTTPS and any desired analytics.

## Photography credits

The following images are from Pexels, which lists them as free to use. Review the [Pexels licence](https://www.pexels.com/license/) for the intended use:

- [Colleagues working on laptops](https://www.pexels.com/photo/crop-faceless-diverse-male-colleagues-working-on-netbooks-in-office-6140699/) — William Fortunato.
- [Woman using a phone in Bujumbura](https://www.pexels.com/photo/femme-africain-27398372/) — Chris wade NTEZICIMPA.
- [Contactless payment](https://www.pexels.com/photo/a-person-making-contactless-payment-in-close-up-photography-6407590/) — Pavel Danilyuk.
- [Payment terminal](https://www.pexels.com/photo/a-person-holding-a-payment-terminal-12935076/) — iMin Technology.
- [Team meeting in Lagos](https://www.pexels.com/photo/team-collaboration-meeting-in-lagos-office-30689114/) — Ninthgrid.
- [Businesswomen in Lagos](https://www.pexels.com/photo/confident-african-businesswomen-collaborating-in-lagos-office-30690402/) — Ninthgrid.
- [Businesswoman with a phone](https://www.pexels.com/photo/photo-of-a-woman-with-an-afro-hairstyle-using-her-cell-phone-7550420/) — MART PRODUCTION.
- [Entrepreneur using a phone](https://www.pexels.com/photo/positive-young-black-entrepreneur-using-mobile-on-street-and-smiling-4560161/) — Ketut Subiyanto.

`business-connection.webp` is an AI-generated illustrative image.

## Sales enquiries

Set `SMTP_HOST`, `SMTP_PORT` (default 587), `SMTP_FROM`, and, when required, `SMTP_USER` and `SMTP_PASSWORD`. Set `SMTP_SECURE=true` for implicit TLS (usually port 465). Configure the sender and server with an authorized mail provider and enable TLS. The enquiry and onboarding forms send to `sales@pague.co.uk` with the visitor's address in Reply-To. Without SMTP configuration the form reports that delivery is unavailable and offers the direct email address. Configure trusted proxy headers and durable rate limiting at the deployment edge; the included in-memory limit is per process and is not a replacement for edge controls.

For Google Workspace IP-authenticated relay, use the values in `.env.example`, authorize the production server's public IPv4 and IPv6 addresses and require TLS in Workspace. Leave both SMTP credential variables unset. For providers requiring authentication, set both variables. Port 587 uses STARTTLS and requires the server to advertise it; port 465 with `SMTP_SECURE=true` uses implicit TLS. Certificate verification stays enabled. `SMTP_EHLO_NAME` optionally sets the EHLO hostname. Keep actual environment files and credentials out of version control. See [deployment and troubleshooting](docs/email-deployment.md) for Nginx protection and operational checks.

Form submissions accept the public origins `https://pague.co.uk` and `https://www.pague.co.uk`, even when the app runs behind a reverse proxy. For a separate staging deployment, set `ENQUIRY_ALLOWED_ORIGIN` to its exact HTTPS origin (without a trailing slash). Only set it to a domain controlled by Pague.

## Pink accent experiment

The optional pink accents are isolated in `app/pink-experiment.css`, imported by `app/layout.tsx`. They affect the navigation CTA and onboarding link, selected homepage headings and section markers, the Payments card, small homepage decorations, the photo tag, footer accent, and focus outlines. To roll back the experiment, remove the `./pink-experiment.css` import from `app/layout.tsx`; the underlying blue styles remain in `globals.css`.

The rose logo is `public/logo-rose.png`; the original blue logo is `public/logo.png`. The blue favicon backup is `public/icon-blue.png`. To restore the original branding, change the logo source in `app/layout.tsx` to `/logo.png` and copy `public/icon-blue.png` to `app/icon.png`.
# website
