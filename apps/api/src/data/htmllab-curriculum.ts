/**
 * Stage 0.5 — HTML is boxes.
 *
 * A bridge between the pre-code track and "Your First Screen". The learner
 * drags element chips into page boxes and watches the page build itself. No
 * typing, no punctuation, and the real tags stay behind a Builder-only "peek".
 *
 * The `ord` values here are 1-based within this group; `curriculum.ts` offsets
 * them so they sit after the Stage 0 track and before the markup modules.
 *
 * `contentMd` is a template literal: no backticks and no dollar-brace
 * interpolation inside it. Raw HTML in prose is dropped by the Markdown
 * renderer, so tags are named without angle brackets and shown in indented
 * blocks.
 */

import type { LessonSeed, ChallengeSeed } from './curriculum';

const noFiles = { html: '', css: '', js: '' };

/* ------------------------------------------------------------------ */
/* Lesson                                                              */
/* ------------------------------------------------------------------ */

const lessonHtmlIsBoxes: LessonSeed = {
  id: 'lsn_html_is_boxes',
  slug: 'html-is-boxes',
  title: 'HTML Is Boxes',
  summary: 'A web page is boxes inside boxes. Drag things into the boxes and watch the page appear.',
  tier: 'both',
  ord: 1,
  kind: 'unplugged',
  contentMd: `# HTML Is Boxes

Look at any web page. Under the pictures and colours it is a stack of **boxes**.
Some boxes sit inside other boxes, like drawers inside a cupboard.

You already know how to put things in order. Building a page is the same idea:
put the right thing in the right box.

## Three big boxes

Most pages have three big boxes, top to bottom:

- **header** — the top strip. The page title lives here.
- **main** — the middle. The important stuff lives here.
- **footer** — the bottom strip. A small note lives here.

A box can hold smaller boxes. The main box might hold a card, and the card
might hold a heading, a sentence and a button.

## Everything has a name

Each kind of box has a short name, called a **tag**.

    header   the top strip
    main     the middle
    footer   the bottom strip
    h1       a big heading
    h2       a smaller heading
    p        a paragraph of words
    button   a button
    ul       a list
    li       one item in a list
    img      a picture
    div      a plain box that groups things

That is the whole secret of HTML: boxes with names, holding words and other
boxes. The angle brackets you may have seen are just how the name is written
down. You do not need to type them here.

## Lists are boxes too

A list is a box called ul. Inside it, each item is its own box called li.

    ul
      li   Apples
      li   Bananas
      li   Cherries

The list holds the items. An item never sits loose on the page by itself.

## Try it

Open the four box challenges. Drag a chip into a box, or tap the chip and then
tap the box. You can move things, take them out, and undo.

When it looks right, press Check. The page preview updates as you build.

If you are a Builder, turn on **Peek at the tags** to see the real HTML you just
made. Explorers can keep the friendly names.

Try **Build a Simple Page**, **Make a Card**, **Make a List**, and **Make It Look Right** in Play, then build your own in **Page Builder**.

## Remember

- A page is boxes inside boxes.
- header is the top, main is the middle, footer is the bottom.
- A list is ul; each item is li.
- You can build a whole page without typing a single bracket.
`,
  diagram: {
    title: 'Boxes inside boxes',
    nodes: [
      { id: 'body', label: 'body — the whole page' },
      { id: 'header', label: 'header — top' },
      { id: 'main', label: 'main — middle' },
      { id: 'footer', label: 'footer — bottom' },
      { id: 'h1', label: 'h1 — big heading' },
      { id: 'p', label: 'p — words' },
    ],
    edges: [
      { from: 'body', to: 'header', label: 'holds' },
      { from: 'body', to: 'main', label: 'holds' },
      { from: 'body', to: 'footer', label: 'holds' },
      { from: 'header', to: 'h1', label: 'holds' },
      { from: 'main', to: 'p', label: 'holds' },
    ],
  },
  videoUrl: null,
  videoPath: null,
  starter: { title: 'No editor needed — this one is unplugged', files: noFiles },
};

/* ------------------------------------------------------------------ */
/* Challenge 1 — header, main, footer                                  */
/* ------------------------------------------------------------------ */

const challengeBoxesBasic: ChallengeSeed = {
  id: 'chl_boxes_basic',
  slug: 'boxes-basic',
  title: 'Build a Simple Page',
  summary: 'Put a heading in the header, a paragraph in the main box, and a note in the footer.',
  tier: 'both',
  ord: 1,
  kind: 'htmllab',
  instructionsMd: `Three empty boxes are waiting: a header, a main box and a footer.

1. Drag the big heading chip into the **header** box. Or tap the chip, then tap the box.
2. Drag a paragraph chip into the **main** box.
3. Drag the other paragraph chip into the **footer** box.
4. Press Check.

The heading belongs at the top. The main box holds the important words. The
footer holds the small note at the bottom.`,
  starterFiles: noFiles,
  hints: [
    'The heading chip goes in the top box, the header.',
    'One paragraph goes in the middle, one in the bottom strip.',
    'Tap a chip first if dragging is tricky, then tap the box.',
  ],
  checks: [],
  puzzle: {
    kind: 'htmllab',
    intro: 'Fill the three page boxes: a heading on top, words in the middle, a note at the bottom.',
    palette: [
      { id: 'basic-h1', tag: 'h1', label: 'Big heading', emoji: '🔠', text: 'My Page' },
      { id: 'basic-p-main', tag: 'p', label: 'Paragraph', emoji: '📝', text: 'Welcome to my page' },
      { id: 'basic-p-footer', tag: 'p', label: 'Small note', emoji: '✏️', text: 'Made by me' },
    ],
    zones: [
      { id: 'body', tag: 'body', label: 'The page', accepts: ['header', 'main', 'footer'] },
      { id: 'header', tag: 'header', label: 'Header (top)', parentZoneId: 'body', accepts: ['h1'] },
      { id: 'main', tag: 'main', label: 'Main (middle)', parentZoneId: 'body', accepts: ['p'] },
      { id: 'footer', tag: 'footer', label: 'Footer (bottom)', parentZoneId: 'body', accepts: ['p'] },
    ],
    goal: {
      assertions: [
        { id: 'header-h1', type: 'contains', tag: 'h1', zoneId: 'header', label: 'A big heading in the header' },
        { id: 'main-p', type: 'contains', tag: 'p', zoneId: 'main', label: 'A paragraph in main' },
        { id: 'footer-p', type: 'contains', tag: 'p', zoneId: 'footer', label: 'A note in the footer' },
        { id: 'h1-in-header', type: 'childOf', tag: 'h1', parentTag: 'header', label: 'The heading sits inside the header' },
        { id: 'text-h1', type: 'text', tag: 'h1', value: 'My Page', label: 'The heading says "My Page"' },
      ],
    },
  },
};

/* ------------------------------------------------------------------ */
/* Challenge 2 — a card inside main                                    */
/* ------------------------------------------------------------------ */

const challengeBoxesCard: ChallengeSeed = {
  id: 'chl_boxes_card',
  slug: 'boxes-card',
  title: 'Make a Card',
  summary: 'Nest a card inside the main box, then fill it with a heading, words and a button.',
  tier: 'both',
  ord: 2,
  kind: 'htmllab',
  instructionsMd: `The main box holds one plain card box, called a div. A card groups
things that belong together.

1. Put the heading in the **card**.
2. Put the paragraph in the **card**, under the heading.
3. Put the button in the **card**, last.
4. Press Check.

Order matters: heading first, then the words, then the button.`,
  starterFiles: noFiles,
  hints: [
    'All three chips go inside the card box, not directly in main.',
    'Start with the heading, then the paragraph, then the button.',
    'Use the small up and down arrows if two things are in the wrong order.',
  ],
  checks: [],
  puzzle: {
    kind: 'htmllab',
    intro: 'Build a card: a heading, a paragraph and a button, all inside one box.',
    palette: [
      { id: 'card-h1', tag: 'h1', label: 'Card heading', emoji: '🔠', text: 'My Card' },
      { id: 'card-p', tag: 'p', label: 'Card words', emoji: '📝', text: 'This is my card' },
      { id: 'card-button', tag: 'button', label: 'Button', emoji: '🔘', text: 'Say hi' },
    ],
    zones: [
      { id: 'body', tag: 'body', label: 'The page', accepts: ['main'] },
      { id: 'main', tag: 'main', label: 'Main (middle)', parentZoneId: 'body', accepts: ['div'] },
      { id: 'card', tag: 'div', label: 'Card', parentZoneId: 'main', accepts: ['h1', 'p', 'button'] },
    ],
    goal: {
      assertions: [
        { id: 'card-h1', type: 'contains', tag: 'h1', zoneId: 'card', label: 'A heading in the card' },
        { id: 'card-p', type: 'contains', tag: 'p', zoneId: 'card', label: 'A paragraph in the card' },
        { id: 'card-button', type: 'contains', tag: 'button', zoneId: 'card', label: 'A button in the card' },
        { id: 'h1-in-div', type: 'childOf', tag: 'h1', parentTag: 'div', label: 'The heading is nested in the card' },
        {
          id: 'card-order',
          type: 'order',
          zoneId: 'card',
          tags: ['h1', 'p', 'button'],
          label: 'Heading, then words, then button',
        },
      ],
    },
  },
};

/* ------------------------------------------------------------------ */
/* Challenge 3 — a list                                                */
/* ------------------------------------------------------------------ */

const challengeBoxesList: ChallengeSeed = {
  id: 'chl_boxes_list',
  slug: 'boxes-list',
  title: 'Make a List',
  summary: 'Fill the list box with three separate list items.',
  tier: 'both',
  ord: 3,
  kind: 'htmllab',
  instructionsMd: `A list is a box called ul. It holds items, and each item is its own
box called li. An item should never sit loose inside main.

1. Drag all three item chips into the **list** box.
2. Put them in the order you like: apples, bananas, cherries.
3. Press Check.

Three items means three little boxes inside the list box.`,
  starterFiles: noFiles,
  hints: [
    'Every item chip belongs inside the list box, not in main.',
    'A list needs three separate items, not one item with all the words.',
    'Drag or tap each fruit chip into the list box.',
  ],
  checks: [],
  puzzle: {
    kind: 'htmllab',
    intro: 'Put three fruit items inside the list box.',
    palette: [
      { id: 'list-apples', tag: 'li', label: 'Apples', emoji: '🍎', text: 'Apples' },
      { id: 'list-bananas', tag: 'li', label: 'Bananas', emoji: '🍌', text: 'Bananas' },
      { id: 'list-cherries', tag: 'li', label: 'Cherries', emoji: '🍒', text: 'Cherries' },
    ],
    zones: [
      { id: 'body', tag: 'body', label: 'The page', accepts: ['main'] },
      { id: 'main', tag: 'main', label: 'Main (middle)', parentZoneId: 'body', accepts: ['ul'] },
      { id: 'list', tag: 'ul', label: 'List', parentZoneId: 'main', accepts: ['li'] },
    ],
    goal: {
      assertions: [
        { id: 'three-items', type: 'contains', tag: 'li', zoneId: 'list', count: 3, label: 'Three items in the list' },
        { id: 'li-in-ul', type: 'childOf', tag: 'li', parentTag: 'ul', label: 'Each item sits inside the list' },
        { id: 'list-order', type: 'order', zoneId: 'list', tags: ['li', 'li', 'li'], label: 'Three separate items in a row' },
        { id: 'apples-text', type: 'text', tag: 'li', value: 'Apples', label: 'One item says "Apples"' },
      ],
    },
  },
};

/* ------------------------------------------------------------------ */
/* Challenge 4 — colour and size                                       */
/* ------------------------------------------------------------------ */

const challengeBoxesStyle: ChallengeSeed = {
  id: 'chl_boxes_style',
  slug: 'boxes-style',
  title: 'Make It Look Right',
  summary: 'Build the card again, then match the target look with a background colour and a text size.',
  tier: 'both',
  ord: 4,
  kind: 'htmllab',
  instructionsMd: `Build the same card: a heading, a paragraph and a button inside the card
box, in that order.

Then open the **Style lab**. Pick the card, choose the **sunshine** colour and
the **large** text size. The page preview shows the change straight away.

The goal shows a little target. Match it, then press Check.`,
  starterFiles: noFiles,
  hints: [
    'First put the heading, paragraph and button inside the card, in order.',
    'In the Style lab, tap the card, then the sunshine swatch.',
    'Choose the large text size, not small or medium.',
  ],
  checks: [],
  puzzle: {
    kind: 'htmllab',
    intro: 'Build the card, then make the card sunshine yellow with large text.',
    palette: [
      { id: 'style-h1', tag: 'h1', label: 'Card heading', emoji: '🔠', text: 'My Card' },
      { id: 'style-p', tag: 'p', label: 'Card words', emoji: '📝', text: 'This is my card' },
      { id: 'style-button', tag: 'button', label: 'Button', emoji: '🔘', text: 'Say hi' },
    ],
    zones: [
      { id: 'body', tag: 'body', label: 'The page', accepts: ['main'] },
      { id: 'main', tag: 'main', label: 'Main (middle)', parentZoneId: 'body', accepts: ['div'] },
      { id: 'card', tag: 'div', label: 'Card', parentZoneId: 'main', accepts: ['h1', 'p', 'button'] },
    ],
    goal: {
      assertions: [
        { id: 'style-h1', type: 'contains', tag: 'h1', zoneId: 'card', label: 'A heading in the card' },
        { id: 'style-p', type: 'contains', tag: 'p', zoneId: 'card', label: 'A paragraph in the card' },
        { id: 'style-button', type: 'contains', tag: 'button', zoneId: 'card', label: 'A button in the card' },
        {
          id: 'style-order',
          type: 'order',
          zoneId: 'card',
          tags: ['h1', 'p', 'button'],
          label: 'Heading, then words, then button',
        },
      ],
    },
    styles: {
      enabled: true,
      zoneIds: ['card'],
      props: ['background', 'size'],
      target: { zoneId: 'card', background: 'sunshine', size: 'large' },
    },
  },
};

/* ------------------------------------------------------------------ */
/* Exports                                                             */
/* ------------------------------------------------------------------ */

export const HTMLLAB_LESSONS: LessonSeed[] = [lessonHtmlIsBoxes];

export const HTMLLAB_CHALLENGES: ChallengeSeed[] = [
  challengeBoxesBasic,
  challengeBoxesCard,
  challengeBoxesList,
  challengeBoxesStyle,
];
