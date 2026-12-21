# Linear Flashcards

A classroom presentation for the Algebra 1 linear-functions deck: one cover slide and 20 practice cards. Slides stay at their native 4:3 size on a dark stage. The **Randomize Slides** button printed on each slide is live.

## Run locally

From `public/`:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Open `http://127.0.0.1:8765`.

## Controls

- **Randomize Slides** (on the slide or in the bar), or press `R` or `Space`: jump to a practice card. The cover is never chosen, and the card already on screen is not repeated.
- **No repeats** (on by default): the 20 cards are shuffled and shown once. The bar shows how many remain. After the last new card, the next random starts a fresh shuffle.
- Turn **No repeats** off for a pure random card.
- **Previous** / **Next** (`Left` / `Right`) walk the slides in order, including the cover. **Cover** or `Home` returns to slide 1.
- **Answer Key** opens the current card’s slope, y-intercept, and equation above the bar.
- **Fullscreen** (`F`) and **Hide bar** clear the screen for a projector. After a few seconds with no pointer activity the bar hides on its own; move the pointer or tap **Show controls** to bring it back.

Swipe left or right on a card to move to the next or previous slide.
