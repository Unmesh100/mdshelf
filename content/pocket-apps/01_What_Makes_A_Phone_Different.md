# 01. What Makes a Phone Different

A phone is a computer that gets put in a pocket, dropped into a tunnel and closed halfway through a sentence. Most of what makes mobile design its own subject follows from that.

## Five facts of life

1. **The network comes and goes.** It is often slow, sometimes missing, and it can change in the middle of a request.
2. **The app can be stopped at any time.** The system closes apps in the background to free memory, without asking.
3. **The battery is shared.** An app that drains it gets deleted.
4. **You cannot fix it quickly.** An update needs a review, and then people have to install it. Some never do.
5. **Attention is short.** People open the app for twenty seconds while waiting for a bus.

A good answer to a mobile design question keeps coming back to these. If a design would be the same on a server, something has been missed.

## What the app owns

The server owns the truth about shared things. The app owns what the person is doing right now: the half-written message, the scroll position, the photo that is still uploading. Losing that feels worse than a slow page.

Ask of each piece of data: if the app is closed this second, must it still be there when it opens again?

| Data | Where it lives |
| --- | --- |
| Text being typed | Saved every few moments on the device |
| The list on screen | A local database, refreshed from the server |
| Whether a menu is open | Memory only |
| Login token | The system's secure storage |
| Downloaded pictures | A cache folder that the system may empty |

## Questions to start with

- Which phones and which versions of the system?
- What must work with no network at all?
- How fresh does the data need to be?
- What is the most common thing people do, and how many seconds may it take?
- Does it need the camera, location or notifications, and what if the person says no?

## Decide what "fast" means

People notice three things: how long until the app is usable, whether scrolling is smooth, and how soon a tap has an effect. At 60 frames per second, each frame has about 16 milliseconds. Work that takes longer belongs away from the main thread.

A tap should change something on screen at once, even if the real work takes a while. If the server later says no, put it back and explain.

## Try it

1. Pick an app you use and turn on flight mode. What still works? What should?
2. For a note-taking app, sort ten pieces of data into the table above.
