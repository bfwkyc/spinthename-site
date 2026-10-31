---
reviewed: false
updated: 2026-10-31
---

## Spin the wheel in five steps

1. Type names or choices into the **Items (one per line)** box, each on a line of its own. With no saved list and no share link, the box starts with six sample names for you to replace.
2. Click or tap the wheel, since the wheel itself is the Spin button. From a keyboard, press Tab until the wheel has focus, then press Enter or Space.
3. When the wheel stops, the pick appears below it as "Result:" followed by the name, and it is added to the top of **Spin history**.
4. To pick again without that entry, press the button that names it, such as **Remove “Avery” and spin again**. Only that line leaves the box, and the wheel spins again at once; when the last line is gone, the wheel does not spin again and focus moves to the box.
5. Press **Copy share link** to copy a link that carries the current list. If the clipboard cannot be used or the copy is refused, the link appears already selected in a text box labelled "Copy this link:".

## Quick answers

### Is every item equally likely?

Yes, each item on the wheel has the same chance, 1/n when there are n items, and the result is fixed before the wheel starts to turn. The method and its tests are set out on the [How it works](/how-it-works/) page.

### What happens when a name is listed twice?

Lines are not merged, so a name on two lines takes two slices and has twice the chance of a name listed once. Removing it after a pick deletes only the line that was picked, and the other copy stays on the wheel.

### How many items fit, and how long can they be?

Up to 200 items go on the wheel, and lines past that stay in the box but are left off the wheel, with a notice saying how many were left out. An item can be up to 80 characters; a longer line is shortened on the wheel, in the result and in share links, while the box keeps the full text. Emoji-heavy items, or ones with many combining marks, may be shortened before 80 characters.

### Where is the list kept, and what is not kept?

The list is saved in this browser's localStorage and is saved again automatically when you edit it. Your Sound and Reduce motion choices are kept too, but spin history is not: it lasts only while the page is open.

### How do share links work?

**Copy share link** packs the current list into the link itself, after the # sign. Opening the link shows that list without touching the list saved in that browser, unless the visitor edits the shared list, which then replaces the saved one. Anyone holding the link can read the list, so leave private details out of it.

### Is there a way to skip the spinning?

With **Reduce motion** on, the wheel moves straight to the result instead of spinning, and this setting starts out matching your device's own reduce-motion setting. During a spin, **Skip animation** or the Esc key ends it at once, with the result that was already chosen. Sound is off until **Sound** is turned on.

### Does the wheel work with a keyboard?

Pressing Tab moves focus along to the wheel, Enter or Space spins it, and a 3 px outline shows where the focus is. The result is also written as text in a status region meant for screen-reader announcements, but no testing with real screen readers has been done.

### Is the list sent anywhere?

Nothing in the site's own code sends data over the network, and none of it reads or writes cookies. Under the HTTP standard, the part of a share link after # is not sent in requests. For how personal information is handled, read the [Privacy Policy](/privacy/).
