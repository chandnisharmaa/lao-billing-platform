# Before you launch Tenths

This follows the two checklists you sent ("How to Not Get Sued" and the 20-item list). It was not
written by a lawyer and isn't legal advice. Someone qualified should read the policy pages before
you promote the site.

## What was checked

| Item | Where it stands |
| --- | --- |
| Privacy policy | Added at `/privacy/`. It describes what the site really does. |
| Terms of service | Added at `/terms/`. |
| Refund policy | In the terms. Tenths is free and sells nothing, so there is nothing to refund. |
| Cookie policy | In the privacy policy. Tenths sets no cookies. A test fails if that changes. |
| Cookie consent banner | Left out. There are no cookies, analytics or ads to consent to. See question 2. |
| Form consents | Nothing typed or uploaded is sent anywhere, so there is no consent to collect. Upload, case and request screens say where the information is saved. |
| Collect only what's needed | No accounts, names or emails are collected. GitHub, the host, logs visitors' IP addresses, and the privacy policy says so. |
| Third-party code | No trackers or outside services. The browser blocks requests to other sites, and a test confirms it. |
| Dark patterns | None found. Deleting data takes two clicks, or typing "delete" to remove everything. |
| Hidden fees | None. There is no payment anywhere. |
| Reviews | None shown. |
| Claims | Rules and quotations link to the LAO page they came from. Nothing promises payment or accuracy. |
| Alt text, contrast, labels, keyboard | Tested on every screen at computer and phone sizes. Not yet tested by a screen reader user. |
| Fonts, icons and images | Instrument Sans and Source Serif 4 are under the SIL Open Font License. The icons and logo were drawn for this project. The only photos are screenshots of Tenths. Licences are published at `/licences.txt`. |
| Children | The privacy policy and terms say Tenths is for lawyers and people 18 and over. |
| Unsubscribe link | Not needed. Tenths sends no newsletters or marketing email. |
| Data deletion | One log, one case or everything, in Settings. |
| **Business details** | **A contact email is published. The business name and address are missing.** |

## What you need to do

1. **Add who runs Tenths.** Fill in `legalName`, and `address` if you want one shown, in
   `src/config/brand.ts`. The policies already give a contact email. Keep an eye on that inbox, and
   delete messages when someone asks, because the privacy policy says you will.
2. **Check the name before you promote it.** Tenths is already the name of a billable time tracker
   for lawyers (tenths.io), sold on its website and in the App Store. It does a different job, but it
   is in the same field, so people could mix the two up and its owner could object. Adding "Ontario"
   helps, though it can also read as their Ontario edition. Ask a trademark lawyer first. The name
   is set in a few places listed in the README, so changing it again is quick.
3. **Plan for hosting.** GitHub Pages doesn't allow commercial software services. If you ever
   charge for Tenths, move it to another host first and update the privacy policy.

## Questions for a lawyer

1. Do the privacy policy and terms fit how I'll run Tenths, and is the limit on liability enforceable
   in Ontario?
2. Tenths saves the lawyer's own work in the browser and sets no cookies. Is there anywhere I expect
   users where that still needs a consent banner?
3. Can I use the name Tenths Ontario, given the existing lawyer time tracker called Tenths?
4. Can I refer to Legal Aid Ontario by name and quote short passages from its published rules the
   way the site does? Is the independence statement clear enough?
5. Could checking dockets or drafting a request for more hours count as giving legal services, or
   raise an issue with the Law Society of Ontario?
6. What should lawyers be told about confidentiality when they keep client information, unencrypted,
   in a browser?
7. Which accessibility rules apply to me in Ontario, given the size of my organization?
8. Should I incorporate or get insurance before lawyers start relying on Tenths?
9. If I add accounts, payments, email or analytics later, what has to change first?

## About the App Store

Tenths is a website that can be added to a phone's home screen. It isn't in the App Store. Listing it
there needs an Apple Developer account in your name, a native build, and Apple's review. Tenths, the
app at tenths.io, is someone else's product.
