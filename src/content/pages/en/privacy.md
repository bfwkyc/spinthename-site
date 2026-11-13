---
title: "Privacy Policy"
description: "How Spin the Name handles inquiry emails and how long they are kept, what stays in your browser, which companies handle email and pages, and how to make requests."
effective: 2026-11-07
reviewed: true
updated: 2026-11-14
---

This policy covers Spin the Name (spinthename.net), a free wheel spinner, and explains what personal information is processed, why, and for how long.
The site is run by an operator shown only by the alias Pin, who can be reached at [contact@spinthename.net](mailto:contact@spinthename.net).

## 1. Why information is processed

Personal information is processed so that the operator can read and answer inquiry emails.

## 2. What is collected

When you send an email, the operator receives two things:

- your email address
- the content of your message

There are no accounts, no sign-up and no contact form.
Sending an email is up to you, and the wheel works without one.
Lists you type into the wheel stay in your browser and are not sent to a server by the site code; see section 3.
Connection data that Cloudflare handles when you open the pages is described in section 7.

## 3. What stays in your browser, and share links

Lists you type are saved in your browser's storage (localStorage), and the site code contains no code that sends them over the network.
Picks are also made inside your browser, and spin history and results are not saved; they last only while the page is open.

The site saves these values in your browser:

- the full text of the item box on the home page (stored as stn.items.v1), together with one previous list kept in the same saved item (it holds your list from just before you edit a shared list over your saved list, or just before you press "Shuffle" or "Clear list", and undoing swaps it with the current list; see The previous list below)
- your Sound, Reduce motion and spin history order (Newest first or Order drawn) settings (stored as stn.prefs.v1; the history itself is not stored)
- the lists on the Presentation order and Lunch menu pages, each kept separately, together with a previous list for each page in the same saved item

To check that storage works, the page briefly writes a value named stn.probe and deletes it straight away.
If your browser blocks storage or the storage is full, the wheel still works, but the list is lost when you close the page.
Browsers may also delete stored data on their own after a period of time, possibly in a way their users have configured.

### The previous list

The previous list is one earlier list that your browser keeps so that an undo button in the Items panel (for example "Undo shuffle", "Undo clear" or "Restore my previous list") can bring it back, and it is stored in the same saved item as the list.
A previous list is created in three cases:

- When you edit a shared list in the item box and so overwrite your saved list for the first time, the list that was saved at that moment becomes the previous list, if there was one and it differs from the edited text.
- When you press "Shuffle" and the order changes, the text that was in the item box just before the press becomes the previous list.
- When you press "Clear list" while the item box is not empty, the text that was in the item box just before the press becomes the previous list.

While you view a shared list, pressing "Shuffle" or "Clear list" is handled like the first case, so the list that becomes the previous list is your saved list, not the text in the box, and it is created only if there was a saved list and it differs from the new text.
No previous list is created, and one that already exists stays as it is, when "Shuffle" only shows a notice because there are fewer than two items or all of them have the same name, or when you press "Clear list" while the item box has no characters at all (a box with only spaces or blank lines counts as not empty).
Only one previous list is kept: when a new one is created it replaces the one that was there, and the earlier previous list is kept nowhere.
Pressing the undo button swaps the current list and the previous list.
Editing or emptying your own saved list by hand in the item box leaves the previous list as it is (the first edit of a shared list works as in the first case above: a previous list is created if a list was saved before and it differs from the edited text), and the site has no button that deletes only the previous list.
The previous list sits in the same saved item as the list, so when the browser clears the stored data of this site, both are cleared together; this is also covered in section 5.

### Share links

Pressing "Copy share link" puts the items currently on the wheel into the link, after the "#" sign.
The HTTP standard (RFC 9110) says the part after "#" is not sent in requests.
The same standard notes that this part is visible to the browser and to extensions or scripts running as a result of the response.
The site code contains only the site's own scripts, and it loads no scripts from other addresses.

Anyone who opens a share link sees the list in it, so leave out names you do not want to pass on.
Opening a shared list does not change your saved list, but if you edit the shared list in the item box, it becomes your list in this browser and takes the place of the one you saved before.
The list you saved before is not deleted: it stays as one previous list, which the "Restore my previous list" button brings back.
Pressing that button swaps the two lists, so the list you just edited becomes the previous list and the same button then reads "Back to the list I just edited".
While you view a shared list, using "Shuffle" to change the order or pressing "Clear list" is handled like editing it in the item box, and the changed list becomes your saved list in this browser.
"Clear list" then empties the shared list on screen and makes your saved list empty as well, and if you had a saved list that was not empty, it stays as the previous list.

## 4. Children

Children under 14 are not the main users the site is meant for.
Under Korea's Personal Information Protection Act, the legal representative of a child under 14 can make the requests in section 11 for that child.

## 5. How long emails are kept

Inquiry emails (the sender's address and the content) are deleted once 6 months have passed since the operator replied.
Inquiry emails that are not replied to are deleted once 6 months have passed since they were received.
Inquiry emails whose retention period has passed are deleted without delay.
Deletion means removing the email from the Gmail account used only for this site, where it is kept.
Records that Cloudflare and Google keep under their own rules are separate from these periods; Cloudflare's email routing records are described in section 7.

Wheel lists and settings are not information the operator keeps; they remain in your browser.
Editing or emptying your own list by hand in the item box leaves the previous list in place.
On your own list, when "Shuffle" changes the order or "Clear list" empties the item box, the list from just before the press becomes the previous list and stays in this browser, so a list removed with "Clear list" also stays as the previous list.
While you view a shared list, your saved list becomes the previous list instead, as described above.
The site has no button that deletes only the previous list.
The list and the previous list are one saved item, so when the browser clears the stored data of this site, both are cleared together.

## 6. Sharing with others

The operator does not pass inquiry emails to any other person or company, and does not sell them.
What the companies that forward and store email do with it is set out in section 7.

## 7. Companies that handle email and pages

For forwarding email and delivering pages the site relies on Cloudflare, and for storing inquiry emails it relies on Google's Gmail.
The descriptions below of how each company handles information come from that company's published documents.

### Cloudflare: email forwarding

Mail sent to [contact@spinthename.net](mailto:contact@spinthename.net) is received by Cloudflare Email Routing and forwarded to the operator's Gmail account used only for this site.
Cloudflare's documentation says its email routing records include the sender, recipient, subject, message ID and processing decision, and that this data can be queried, and is retained, for the past 31 days.

### Cloudflare: page delivery

The site is set up so that its page files are uploaded to Cloudflare and Cloudflare delivers them to visitors.
Cloudflare's Privacy Policy (effective November 4, 2025) says Cloudflare processes the interactions of people who access or use its customers' websites.
It says this information may include IP addresses, traffic routing data and system configuration information, and is not limited to these.
Cloudflare calls the part of this data that it makes available to customers through its dashboard or other online interface "Customer Logs".
The same policy says Cloudflare is a data controller for the personal information it collects, except for some data, including Customer Logs and content that passes through, or in some cases is stored on, its network, for which it is a data processor.
Cloudflare's Data Processing Addendum describes the customer as the controller (or a processor for another controller) and Cloudflare as a processor (or sub-processor).
Cloudflare gives no fixed number of days for keeping personal information; it says it keeps it for a period consistent with the business purposes in section 3 of its policy, or as long as needed to meet legal obligations.

### Where Cloudflare keeps information

Cloudflare describes itself as a U.S.-based global company that mainly stores information in the United States and the European Economic Area (EEA), and says it may transfer and access it from around the world, including other countries where the Cloudflare Group operates.
For personal data moved from the EEA, Switzerland or the United Kingdom to the United States, Cloudflare says it relies on its certifications under the EU-U.S. Data Privacy Framework, the Swiss-U.S. Data Privacy Framework and the UK Extension to the EU-U.S. Data Privacy Framework, and on standard contractual clauses if those certifications lapse or become otherwise invalid.
Cloudflare's addendum for users in South Korea (effective July 13, 2026) lists the countries where personal information goes to Cloudflare, Inc. and its subsidiaries: the United States, the United Kingdom, Singapore, Australia, Germany, Portugal, France, Japan, Canada, the Netherlands, the UAE, India, Mexico, Malaysia and Sweden.

### Google: storing inquiry emails

Forwarded inquiry emails are kept in a Gmail account that the operator uses only for this site.
Google's Privacy Policy (effective October 16, 2026) says Google collects the content people create, upload or receive from others when using its services, including email they write and receive.
Inquiry emails in the operator's Gmail account are therefore handled under Google's policy.
Google also says it has servers around the world, so information may be processed outside the country where a person lives, and that it applies the same protections wherever the information is processed.

## 8. Security

This site has no server-side database.
The only place the operator keeps inquiry emails is the Gmail account used for this site.
That Gmail account has 2-step verification turned on.
The Cloudflare account that manages the site, the domain and email forwarding also has 2-step verification turned on.

## 9. Cookies and similar technology

The site code contains no code that reads or writes cookies.
The only browser storage the site code uses is localStorage, and the values it saves are listed in section 3.

## 10. Ads and behavioural data

At present the site uses no ads and no analytics tools.
Its code contains no advertising or analytics code, and it loads no scripts from other addresses.
This policy will be revised before any ads are added.

## 11. Your rights and how to use them

If you have emailed the operator, you can ask to see your address and messages, to have them corrected or deleted, or to have their processing stopped, and you can withdraw consent you have given.
If the GDPR applies to you, it also gives rights to restrict processing, to object to it and to data portability, and these requests can be sent the same way.
Send any request to [contact@spinthename.net](mailto:contact@spinthename.net), just as you would send a question.
No account or form is needed.
A request can also be made through an agent.
Korea's Personal Information Protection Act and its Enforcement Decree set 10 days to allow access after a request, and 10 days from receipt to report the action taken on a correction, deletion or suspension request.
The operator answers access, correction, deletion, suspension and similar requests within 10 days of receiving them.

To help the operator find your message, write from the address you used before and mention the date you sent it.
Because the site code does not send wheel lists or settings to the operator, you change them yourself.
Edits in the item box are saved automatically, "Shuffle" and "Clear list" are saved the moment you press them, and settings are saved when you press the Sound or Reduce motion button or change the spin history order (Newest first or Order drawn).
Changing or clearing your own list by hand in the item box leaves the previous list as it is.
On your own list, emptying the box with "Clear list" or changing the order with "Shuffle" makes the list from just before the press the previous list, kept in this browser, and a list removed with "Clear list" is kept that way too (while you view a shared list, your saved list becomes the previous list instead).
The site has no button that deletes only the previous list.
Clearing the data of this site in your browser removes the list and the previous list together.
Cloudflare says that if an end user asks it to fulfil a rights request, it directs that person to the customer website they used.

## 12. Privacy officer and contact

Privacy questions, complaints and requests go to the privacy officer by email.

- Privacy officer: Pin, the operator of this site
- Contact: [contact@spinthename.net](mailto:contact@spinthename.net)

## 13. Complaints and where to get help

If the GDPR applies to you, you can lodge a complaint with a data protection supervisory authority.
In Korea, these bodies take reports and give advice about personal information problems:

- Personal Information Dispute Mediation Committee: 1833-6972 (no area code), [www.kopico.go.kr](https://www.kopico.go.kr)
- KISA Personal Information Infringement Report Center: 118 (no area code), [privacy.kisa.or.kr](https://privacy.kisa.or.kr/main.do)
- Korean National Police Agency Cybercrime Report System (ECRM): 182 (no area code), [ecrm.police.go.kr](https://ecrm.police.go.kr/minwon/main)

## 14. Changes to this policy

When this policy changes, the date of the change is shown on this page.
The site shows the effective date and the date of the last revision automatically under the page title.
