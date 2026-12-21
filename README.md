# Linear Flashcards

A classroom presentation for the Algebra 1 linear-functions deck: one cover slide and 20 practice cards. Slides stay at their native 4:3 size on a dark stage. The **Randomize Slides** button printed on each slide is live.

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
