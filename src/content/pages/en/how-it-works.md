---
title: "How the wheel works"
description: "How Spin the Name settles the result before the wheel moves and why every item has the same chance, plus the result window, how many items fit, saving and share links."
reviewed: false
updated: 2026-11-21
---

## How the result is chosen

The result is settled before the wheel starts to turn, and the spin you watch only shows that result. The value that decides it is one of the secure random numbers made by your browser. To turn that value into an item number, the possible values are shared out so that every number gets the same count, and a value from the leftover part is thrown away and drawn again, which keeps any number from coming up more often than the rest. Where the wheel stops inside the result slice is also chosen with these secure random numbers, away from the edges of the slice, so the pointer never comes to rest pointing at the line between two slices. On the presentation order page, **Pick all at once** has no wheel, but it shuffles the whole list in one go with the same secure random numbers.

## The chance of each item

All slices are the same size, and every item on the wheel has the same chance of being picked (for example, 1 in 6 each when there are 6 items). A name written on two lines takes two slices, so it is twice as likely to come up as a name written once. How many turns the wheel makes, where inside a slice it stops and where the previous spin stopped have no effect on which item is picked. In the order made by **Pick all at once** (presentation order page), every possible order has the same chance, which is the same spread as drawing one team after another and taking each out of the list.

## Spinning and the result window

The wheel starts fast and slows down little by little, stopping after 4.5 seconds with the pointer on its right-hand edge aimed inside the result slice. The picked slice then stays bright while the others are darkened, and a white outline appears around it. A moment later, a result window opens with the picked name and these buttons.

- **Spin again**: closes the window and spins again right away with the same list.
- **Remove and spin again**: deletes just the picked line from the item box and spins again with the items left. Other lines with the same name stay. Unless the list was opened from a share link, the removed line also leaves the list saved in this browser right away. Once the window is closed, this button is no longer there for that result.
- The window closes with its close (×) button, the Esc key or a press outside it, and the mark on the picked slice stays until the next spin, until the list changes, or until **Pick all at once** is pressed on the presentation order page.

### Getting the result sooner

To skip the rest of a spin, press Esc, or press the wheel again once 0.5 seconds have passed since it started. The spin ends at once, but the result is still the one chosen at the start. If **Reduce motion** is on, a press on the wheel does not set it turning; the result slice moves straight to where the pointer aims. Its starting value follows your device's reduce-motion setting, and a choice made with the button is saved. Switching Reduce motion on mid-spin, whether with the button on the page or in your device settings, also ends the spin at once and shows the result. Reduce motion does not change how the result is chosen.

### Sound

**Sound** starts off; switched on, it plays a short tick as the pointer passes into the next slice and a single chime when the wheel stops, except when the spin ended because the page was hidden, for example after a switch to another tab. With Sound on, **Pick all at once** on the presentation order page plays the same chime once right after its window opens, but no ticks.

## Adding items

Names or other choices go into the **Items (one per line)** box, one per line, and up to 200 of them fit on the wheel. The number of items on the wheel is shown together with the limit, for example 6 / 200. Blank lines and lines without any visible character are skipped, so they cannot be picked. Spaces at the start and end of a line are removed and runs of spaces inside it become one, so “ Avery ” and “Avery” end up as the same name. Lines beyond the first 200 items stay in the box and are saved with it, but the wheel leaves them out and shows a notice, and removing an earlier item lets the next line move up onto the wheel.

An item can be up to 80 characters; a longer line is cut to 80 rather than dropped, with a notice. The 80 characters are counted as you see them on screen, so an emoji made of several joined emoji, such as a family emoji, counts as one character and is not split when an item is cut (a browser without this way of counting may count and cut differently). The shortened version is what appears on the wheel, in the result and in share links, and your text in the box stays as you typed it. Items with many emoji or letters with added marks may be cut before they reach 80 characters.

Long names that do not fit in their slice end in "…" on the wheel, but the item box and the history show the full name. The result window grows taller, up to the height of the screen, so the large name shows in full; if that is not enough the type gets smaller, and on a very small screen the name can be scrolled inside the window to its end. When there are very many items, the slices get too narrow for names, so the wheel shows coloured slices only, and a note says the list is in the item box. White lines run between the slices, so the wheel does not rely on colour differences alone to separate them.

### Shuffle and Clear list

The **Shuffle** and **Clear list** buttons on the right of the Items heading change the whole list at once. **Shuffle** changes the order of only the lines that are on the wheel and does not change a single character in them; blank lines, lines without a visible character and lines beyond the 200 on the wheel stay where they are. The order is made with the same secure random numbers from your browser that decide the result, and the new order shows at once in the item box and on the wheel, but the wheel does not spin. The chance of each item being picked does not change with shuffling: the random number that decides the result takes only the number of items as input and looks at neither the position of a slice nor its text. With fewer than two items, **Shuffle** only shows "Add at least two items to shuffle."; if all the items have the same name, so that reordering gives the same text, it only shows "There is no other order to shuffle to."; either way the list stays as it was.

**Clear list** empties the whole item box and saves it at once, and because an empty list counts as a saved list, a reload does not bring the sample list back. If the item box has no characters at all when you press **Clear list**, you are only moved to the box and nothing changes; a box with only spaces or blank lines counts as not empty, so it is cleared. Neither button asks for confirmation; both act the moment you press them. When **Shuffle** or **Clear list** changes your list, the list from just before the press is kept as the previous list and an undo button appears in the Items panel. That button is named **Undo shuffle** after a shuffle and **Undo clear** after a clear; pressing it swaps the current list and the previous list, and its name changes to **Back to the shuffled order** or **Clear again**.

While the wheel is spinning, both buttons are dimmed and pressing them does nothing. Both buttons are in the Items panel, so they do not appear in full screen, and every page with a wheel has them, the presentation order page included. **Pick all at once** on that page changes neither the item box nor the saved list and opens the order window, so it is a different feature from **Shuffle**, which really changes the list. If saving is blocked and the save warning appears, **Shuffle** and **Clear list** pressed on your own list can still be undone while that page stays open; the previous list is then held only in the open page and is gone after a reload.

## Saving and sharing

### What stays in this browser

The text in the item box is saved inside this browser and saved again automatically after edits. Your list from just before is saved as one previous list when you edit a shared list so that it takes the place of your own saved list, and also when you press **Shuffle** or **Clear list**; the previous list is kept in the same saved item as the list. **Shuffle** and **Clear list** are saved the moment you press them. The presentation order and lunch menu pages do not share the home page list: each saves a list of its own. All language versions of a page share that page's list. The previous list works the same way: each page has its own, and all language versions of a page share it. The Sound and Reduce motion settings are saved the moment you press their buttons, and the spin history order (**Newest first** or **Order drawn**) is saved the moment you change it; unlike the lists, all three are shared by the whole site. A reload keeps the list, the Sound and Reduce motion settings and the spin history order, but spin history and results are not saved, so they are gone. After a reload, the previous list is still there. If the browser blocks storage or its storage is full, the wheel still works, and a note tells you, just once, when the list could not be saved. A browser may also clear what it has stored on its own after a while, possibly in a way its user has configured. Keep a separate copy of any list you cannot afford to lose.

### Share links

To share a list, press **Copy share link**. The items now on the wheel are packed into the link address itself, so anyone who opens the link sees that list. Leave out anything others should not see. If a link runs past 2,000 characters, you also see a warning that some apps may cut long links. The link is built on the address of the page you are on, so a link made on the lunch menu page opens the lunch menu page. Before copying, your browser unpacks the new link itself, and if the items do not all come back unchanged, nothing is copied and a notice says the list is too large to fit in a share link. The same notice can also appear in a browser that cannot unpack compressed links, even when the list is not large. Opening a link leaves the visitor's own saved list untouched, and if they have one, **Show my saved list** brings it back. Editing a shared list in the item box, though, saves it in place of the list saved there before. The list saved there before is not deleted: it stays as one previous list, and the **Restore my previous list** button brings it back. Pressing that button swaps the two lists, so the list just edited becomes the previous list and the same button changes to **Back to the list I just edited**; every press swaps them again. When a shared list is edited, a previous list is created on the first save, but only if a list was saved before and it differs from the edited text; **Shuffle** and **Clear list** create one too. Later edits made by hand, once the list is your own, leave the previous list as it is. Only one previous list is kept: editing another shared list, or pressing **Shuffle** or **Clear list**, replaces it, and the earlier one is kept nowhere. Removing items from a shared list with the remove button in the result window, on the other hand, is not saved, so the saved list stays as it was. If a link is broken or cannot be opened, a notice appears and the visitor's own saved list (or the sample list) is shown instead.

For example, say your saved list is Avery, Blake and Casey. If you open the same list through a share link and press **Remove and spin again** in the result window after Avery comes up, the saved list is still Avery, Blake and Casey. On your own list, opened as usual without a share link, the same button pressed after Avery comes up takes Avery off the list and saves it that way, so the next time you open the page, only Blake and Casey are left.

Here are four typical cases side by side.

- Just opening a share link leaves the saved list as it was.
- On a list opened from a share link, removing an item with the result window's remove button and spinning again leaves the saved list as it was.
- Editing the shared list in the item box saves the edited list in this browser, in place of the list saved there before. That earlier list stays as the previous list, and **Restore my previous list** brings it back. Using **Shuffle** to change the order, or pressing **Clear list**, on a shared list is handled the same way as editing it by hand: the changed list becomes your saved list, and a saved list of yours that existed and differs from the new text stays as the previous list. **Clear list** then empties the shared list on screen and makes your saved list empty as well.
- On your own list, opened without a share link, removing an item with the remove button saves the shorter list in this browser right away.

### What the site itself sends

No feature of the site itself sends your list anywhere else. It has no feature that uses cookies either. The clipboard is used only to put the link on it when you press **Copy share link**, and nothing on your clipboard is read. When someone opens a share link, the list inside it is not sent to the site. This is about the site itself only; the [Privacy Policy](/privacy/) covers personal information as a whole.

## Keyboard and screen readers

From the keyboard, once you have moved to the wheel with Tab, Enter or Space spins it, and a border marks what is selected. Pressing Tab for the first time shows a **Skip to content** link, and pressing that link takes you straight to the main content. As soon as the result window opens, its **Spin again** button is selected, and Esc closes the window. The name is shown as text in the window, but no testing with real screen readers has been done yet. On the presentation order page, Tab leads from the wheel to **Pick one at a time** and then **Pick all at once**. The “Speaking order” window that **Pick all at once** opens has **Pick again** selected, and when the window closes, **Pick all at once** is selected again. The numbered list in that window has not been tested with real screen readers either.

## Pair picker

The pair picker page (/pair-picker/) splits names into groups. Write the names one per line and choose how many people go in each group, from 2, 3, 4, 5 or 6, or type a number with **Custom**. Each time you press **Split**, the names are shuffled again and the groups are made anew, and the largest and smallest groups never differ by more than 1 person. Anyone left over is placed in a group at random. The pair picker does not save the names or the result in this browser, so they disappear when you leave the page.

## What you need

JavaScript must be on for the wheel to spin; without it, a message asks you to turn it on. The **Sound** and **Full screen** buttons appear only in browsers that support those features. Light or dark appearance follows your device setting, and the page has no switch of its own for it. Share links normally hold the list in compressed form, so a browser that cannot unpack it will not open the link.
