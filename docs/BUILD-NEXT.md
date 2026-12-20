# Build next: Today, Calendar, Home and Goals

This is the plan for the next version of the app. Read it fully before you start, then read the current code (`app.js`, `store.js`, `style.css`, `art.js`, `firestore.rules`, `README.md`).

## What the app is

A private web app for two people in a couple, in Hebrew (RTL). The current app, "פעם ראשונה", helps them do one new thing together each week: they each swipe through ideas privately, plan in turns, and keep an album of what they did. Both phones sync through Firebase (Firestore + anonymous auth). It is installed to the home screen as a PWA and hosted on GitHub Pages.

They now want three more parts in the same app: a calendar of important dates, a home area for chores and admin, and personal and shared goals.

## The one design rule

Time together and admin stay apart. The whole point of the app is to protect quality time from chores and logistics. So:

- Nothing from Home ever appears on the table screen (פעם ראשונה) or in its plan sheet.
- The Today screen may show at most 3 home tasks, and only ones that are due or overdue.
- No scores, streaks, counters of who did more, or progress percentages anywhere. It is clear who is responsible for what, never who is "ahead".

## How the current code works (keep these patterns)

- Plain ES modules, no framework, no build step. Files are served as they are.
- `store.js` has two stores with the same interface: `LocalStore` (localStorage, one device) and `CloudStore` (Firestore). State is `{ couple, ideas, votes, memories }`. The couple document holds people, turn, plan and settings. Each collection is a subcollection under `couples/{code}`. Writes update local state first, then sync.
- `app.js` renders views as HTML strings into `#view`. Clicks are handled through `data-act`, forms through `data-form`, changes through `data-change`. Bottom sheets use `openSheet()`. Always escape user text with `esc()`.
- Each person is `a` or `b`. `who` is the person on this device, `me()`, `them()` and `other()` give the people. Hebrew gender forms go through `g(male, female, person)`. Every string that addresses a person must use it.
- `shabbat.js` computes approximate Shabbat times. When "quiet in Shabbat" is on, the app shows a rest screen during Shabbat.
- `style.css` starts with the design tokens. The look is a tablecloth seen from above, two coffee cups for the two people (each person has a cup color and latte art), napkins as text surfaces, and a dark plum bottom bar. Fonts: Karantina (display), Rubik (body), Gveret Levin (handwriting).
- `sw.js` caches the app shell. Add every new file to `SHELL`.

## Navigation

Five tabs in the bottom bar, in this order (RTL): **היום**, **שולחן**, **בית**, **יומן**, **מטרות**.

- **שולחן** is today's "השבוע" screen plus "לבחור" and "אלבום". Move "לבחור" and "אלבום" into a small segmented switch at the top of the table area, so the table keeps its current screens without taking 3 tabs.
- The settings screen (today's "שלנו" tab) moves behind a small button in the top corner of every screen. Keep everything it has.
- Each tab keeps its own visual world, so the person always knows where they are:

| Tab | Place in the home | Feel |
|---|---|---|
| שולחן | the table, as today | colorful, playful |
| בית | the fridge door: sticky notes and magnets | calm, quick, low color |
| יומן | a wall calendar | warm, a color per person |
| מטרות | a cork board with pins | encouraging, no pressure |

Use the existing tokens and fonts. Each world gets its own background treatment and accent, not a whole new design system.

## Today (היום)

A short glance at what matters now. Show only sections that have content:

1. This week's first-time plan (the existing plan card, compact), or whose turn it is to plan.
2. The next important dates within 14 days, max 3.
3. Home tasks that are due today or overdue, max 3, with a link to Home.
4. One line per active goal step that belongs to this person, max 2.

If there is nothing at all, show the table with the two cups and a single action.

## Calendar (יומן)

Important dates of each person and of both of them.

**Data**, collection `dates`, one document per date:

```
{ title, owner: 'a' | 'b' | 'both', kind: 'birthday' | 'anniversary' | 'family' | 'busy' | 'other',
  date: 'YYYY-MM-DD', end: 'YYYY-MM-DD' | null,      // end only for busy periods
  yearly: true | false, hebrew: true | false,          // hebrew = repeat by the Hebrew date
  notes: string,                                       // shared notes
  secret: { a?: string, b?: string },                  // private notes, see below
  by: 'a' | 'b', createdAt }
```

**Behavior**

- Month view with a dot per date in the owner's cup color (both = a third color), and a list of upcoming dates below it.
- Yearly dates show their next occurrence and, for birthdays and anniversaries, the number ("יום הולדת 24", "שנתיים ביחד") when a year is known.
- Hebrew dates: convert with `Intl.DateTimeFormat('he-u-ca-hebrew', ...)` and `formatToParts`. To find the next occurrence, step through the coming days and match Hebrew month and day. Handle Adar in leap years (a date in Adar falls in Adar II in a leap year) and days 30 that don't exist in a given year (move to the 1st of the next month). Write a few tests for this.
- Busy periods (exams, a race, army reserve) are ranges. While a busy period of either person covers the next 7 days, the table's plan sheet and the pick deck default to "חצי שעה" ideas, with a one-line note why.
- An anniversary within 14 days shows a suggestion on Today and on the table to plan something for it.
- Private notes: each person can add a note that only they see, for example gift ideas for the other person's birthday. It is hidden in the UI only. Say so in a short hint, like the existing note about surprises in the README.
- "להוסיף ליומן Google": reuse the existing event-template link pattern (`calendarUrl`), with `recur=RRULE:FREQ=YEARLY` for yearly Gregorian dates. Hebrew dates can't repeat in Google, so add only the next occurrence and say so.

## Home (בית)

The fridge door. Three areas, switched with a segmented control:

**1. Shopping (קניות)**, collection `shop`: `{ name, note, by, done, doneAt, createdAt }`

- One text field at the top that stays focused after adding, so several items can be typed quickly.
- Tap to check off. Checked items move down and fade, with "לנקות מה שנקנה" to clear them.
- Suggest items that were bought before as the person types (from cleared items, keep the last 100 names in the couple document or a small `shopHistory` field).

**2. Tasks (משימות)**, collection `tasks`:

```
{ title, notes, owner: 'a' | 'b' | 'both' | null,
  due: 'YYYY-MM-DD' | null,
  repeat: null | { every: number, unit: 'day' | 'week' | 'month' },
  done: bool, doneBy, doneAt, by, createdAt }
```

- Grouped as: overdue, today, this week, later, no date.
- A filter for "שלי", "של {name}", "הכול". Tasks with no owner show a quiet "מי לוקח?" button that assigns it to the person who taps.
- When a repeating task is done, create its next due date from the due date (not from today) and keep it open.
- Each task shows who is responsible with a small cup in their color.

**3. To decide (צריך להחליט)**, collection `decisions`:

```
{ topic, notes: { a?: string, b?: string }, status: 'open' | 'decided', decision: string, by, createdAt, decidedAt }
```

- For topics that need a conversation, so they don't come up in the middle of time together. Each person can write their thoughts on their side. When decided, write the decision in one line and it moves to a "הוחלט" list.

Do not add a recurring home meeting or a weekly review screen.

## Goals (מטרות)

The cork board. Personal goals and shared projects.

**Data**, collection `goals`:

```
{ title, why, owner: 'a' | 'b' | 'both', target: 'YYYY-MM-DD' | null,
  steps: [{ id, text, done, doneAt }], cheers: [{ by, text, at }],
  status: 'active' | 'done' | 'archived', by, createdAt, doneAt }
```

- Each goal shows only its **next step** (the first step not done) on the board. The full list opens in a sheet.
- The partner can't edit someone else's personal goal, but can leave a cheer or an "איך אני יכול לעזור" note (gendered). Shared goals are editable by both.
- Soft limit of 3 active personal goals per person: when adding a fourth, a short message suggests finishing or archiving one first, with a way to continue anyway.
- When a goal is done, offer to add it to the album as a memory (reuse the memory form, a new category for goals with its own drawing in `art.js`).
- A shared goal step can be turned into a first-time plan only if it is an experience, not a chore. Add a "לעשות את זה כפעם ראשונה" action on steps of shared goals.

## Sync, rules and safety

- Add the new collections to `COLS` in `store.js` and to the list in `firestore.rules`: `dates`, `shop`, `tasks`, `decisions`, `goals`. Keep everything else in the rules exactly as it is.
- Deploy the rules (`npx firebase-tools@latest deploy --only firestore:rules`) **before** pushing app code that writes to the new collections. Otherwise those writes fail with permission errors.
- Existing couple documents and data must keep working without any migration that deletes or rewrites them. New fields need defaults.
- The backup in settings must include the new collections.
- Free plan only. Keep documents small. No new services, no server, no Cloud Functions, no push notifications.

## Code organization

`app.js` is already over 50 KB. Split it into modules as you add features, for example `views/today.js`, `views/table.js`, `views/home.js`, `views/calendar.js`, `views/goals.js`, `views/settings.js`, with shared helpers in `ui.js`. Keep the same event-delegation pattern. Update `sw.js` and the README.

## Quality floor

- Hebrew RTL throughout, gendered forms through `g()`.
- Buttons are infinitive verbs like the existing ones ("להוסיף", "לשמור"), plain words, sentence case, no exclamation marks except in celebrations.
- Tap targets at least 44px, visible keyboard focus, `prefers-reduced-motion` respected, works at 340px width.
- Empty states say what to do next in one line.
- No new fonts or libraries unless truly needed.

## Testing

- Add a dev switch: when the URL has `?local`, `makeStore()` uses `LocalStore` even though `firebaseConfig` is set. Use it for local tests so nothing is written to the real database. In local mode the settings screen has "לראות את זה כמו {name}" to switch between the two people.
- Test every flow as both people at a phone size (390x844) and a small phone (340x620), with screenshots. Check: adding and editing in each tab, repeating tasks, a Hebrew-date birthday across a leap year, a busy period changing the table defaults, private notes hidden from the other person, the Shabbat quiet screen still covering all tabs.
- Then one short test against the real Firestore with two browsers, after the rules are deployed.

## Order of work

Build in three steps. After each one, show the changes and screenshots and wait for approval before committing and pushing to `main`:

1. Navigation, Today and Calendar.
2. Home.
3. Goals.

When a step is pushed, write a short summary of what changed, what was tested and anything still open, so it can be passed back to the planning chat.
