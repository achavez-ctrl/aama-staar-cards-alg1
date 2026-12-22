# STAAR Cards Library

A classroom library for AAMA STAAR Card slide shows. The catalog opens on a filterable tile grid. Launching a tile opens the 4:3 animated presenter for that deck. The first deck is Algebra 1 — Linear Functions from Tables, TEKS A.2(C): one cover slide and 20 practice cards.

## Library

- The left sidebar filters by subject and course, grade level, TEKS, readiness, reporting category, and resource type. Counts come from the deck manifest in `public/decks.js`.
- Search and sort sit above the tile grid. **Clear Filters** resets the sidebar. If nothing matches, **Reset Filters** brings the deck back.
- **Request Category** on a tile lets a teacher ask for a category. The request stays **Pending** and does not appear on the tile or in **Custom Categories** until an approver approves it.
- **Role Preview** in the header switches between Teacher and Approver for testing. Approver emails and groups are listed in `public/roles.js` for a later Microsoft Entra ID connection. An approver opens **Category Requests**, then Approve or Reject. Approvers can also add, toggle, or remove live categories on a deck. Approved categories, assignments, and requests stay after a reload.
- Click a tile, or **Launch Slide Show**, to open the presenter. **Back to Library**, or `Esc` when the browser is not in fullscreen, returns to the catalog.

## Run locally

From `public/`:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Open `http://127.0.0.1:8765`.

## Controls

- Each practice card opens with the questions and choices only. The correct answers are not circled yet.
- Click the slide, or press `Right`, `Down`, `Enter`, or `Space`, to reveal the next answer. The PowerPoint order is slope, then y-intercept, then equation. A second click finishes the wheel animation early. After all three answers are showing, the next click moves to the next slide.
- `Left` or `Up` steps back through the reveals. At the start of a card, it returns to the previous slide with that slide’s answers already showing.
- **Reveal Answer** shows the next circle. **Reset Card** hides the answers again. The bar shows `Reveal 0/3` through `Reveal 3/3`.
- **Randomize Slides** (on the slide or in the bar), or press `R`: jump to a practice card with its answers hidden. The cover is never chosen, and the card already on screen is not repeated.
- **No repeats** (on by default): the 20 cards are shuffled and shown once. The bar shows how many remain. After the last new card, the next random starts a fresh shuffle.
- Turn **No repeats** off for a pure random card.
- **Cover** or `Home` returns to slide 1.
- **Answer Key** opens the current card’s slope, y-intercept, and equation above the bar.
- **Fullscreen** (`F`) and **Hide bar** clear the screen for a projector. After a few seconds with no pointer activity the bar hides on its own; move the pointer or tap **Show controls** to bring it back.

Swipe left or right on a card to advance or step back.

Add another deck by appending it to `DECKS` in `public/decks.js` and listing any new filter values in `TAXONOMY`. The tile grid and sidebar counts follow that manifest.
