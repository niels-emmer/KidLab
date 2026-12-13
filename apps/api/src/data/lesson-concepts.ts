/**
 * KidLab 2.1 — "A closer look": the concept paragraph and examples table that
 * sit directly under "The big idea" on every lesson page.
 *
 * This is authored content, not derived: each lesson's `intro` expands the big
 * idea in two or three kid-readable sentences, and `rows` gives three or four
 * concrete examples in the lesson's own vocabulary. The table headers are the
 * lesson's own when/then, command, symbol or step names.
 *
 * Rules (enforced by `scripts/check-content.ts` and the seed boot):
 *  - intro >= 40 characters;
 *  - 2-3 headers, 3-4 rows, every row exactly as wide as the header row;
 *  - no duplicate rows and no placeholder cells;
 *  - each cell roughly <= 60 characters;
 *  - examples teach the concept and never give away a gating exercise's answer.
 *
 * `rules-around-you` is intentionally a literal WHEN/THEN table: the parent
 * asked for that shape by name.
 */

export interface LessonConcept {
  intro: string;
  headers: string[];
  rows: string[][];
}

export const LESSON_CONCEPTS: Record<string, LessonConcept> = {
  'rules-around-you': {
    intro:
      "A rule has two halves: WHEN something is true, THEN something happens. The words AND, OR and NOT join two ideas so the rule knows exactly when to fire.",
    headers: ['WHEN', 'THEN'],
    rows: [
      ['The cat AND the mouse are in the house', 'The mouse eats the cheese'],
      ['The cat OR the dog is in the garden', 'Everyone plays with the ball'],
      ['It is NOT raining', 'The cat goes outside'],
      ['The door is open AND the sun shines', 'The cat goes outside'],
    ],
  },

  'turtle-first-steps': {
    intro:
      "A turtle lives on a grid and always faces north, east, south or west. Each command moves it one small step, and a program is just a list of those commands.",
    headers: ['COMMAND', 'WHAT IT DOES'],
    rows: [
      ['Forward', 'Moves one square the way it faces'],
      ['Turn left', 'Spins a quarter turn to the left'],
      ['Turn right', 'Spins a quarter turn to the right'],
      ['Run', 'Does the commands from top to bottom'],
    ],
  },

  'turtle-repeat': {
    intro:
      "A Repeat block runs the commands inside it again and again. Instead of writing the same steps four times, you write them once and say how many turns.",
    headers: ['BLOCK', 'WHAT IT DOES', 'EXAMPLE'],
    rows: [
      ['Repeat 4', 'Runs the inside steps four times', 'Drawing a square'],
      ['Forward 5', 'Moves five squares forward', 'One side of the square'],
      ['Turn right', 'Gets ready for the next side', 'A corner'],
    ],
  },

  'order-matters': {
    intro:
      "A sequence is a list of steps in order. Every step can be correct and still make a different result when you move it somewhere else in the list.",
    headers: ['STEP', 'WHY IT COMES THERE'],
    rows: [
      ['Get the bread', 'You need something to spread on'],
      ['Spread the butter', 'The bread must be ready first'],
      ['Add the filling', 'It sits on top of the butter'],
      ['Take a bow', 'It belongs at the end of the dance'],
    ],
  },

  'html-is-boxes': {
    intro:
      "A web page is boxes inside boxes, like drawers inside a cupboard. Every box has a short name, and that name tells the browser what the box is for.",
    headers: ['BOX NAME', 'WHAT IT HOLDS'],
    rows: [
      ['header', 'The top strip with the page title'],
      ['main', 'The middle with the important things'],
      ['footer', 'The bottom strip with a small note'],
      ['ul', 'A list, with one li for each item'],
    ],
  },

  'truth-and-rules': {
    intro:
      "Some sentences are statements: they can be true or false right now. An instruction is different, because it tells you to do something and true or false do not fit.",
    headers: ['SENTENCE', 'KIND', 'WHY'],
    rows: [
      ['The door is open.', 'Statement', 'It is true or false right now'],
      ['Open the door!', 'Command', 'It tells you to do something'],
      ['The sun is blue.', 'Statement', 'It is false, but still a statement'],
      ['The cat is outside.', 'Statement', 'It depends on the room'],
    ],
  },

  'when-then': {
    intro:
      "A rule has two halves. The WHEN half is a condition that can be true or false, and the THEN half is the action that happens only when it is true.",
    headers: ['WHEN (condition)', 'THEN (action)'],
    rows: [
      ['The door is open', 'The cat goes outside'],
      ['The door is shut', 'The cat stays inside'],
      ['The sun is shining', 'The cat finds a warm spot'],
      ['It is raining', 'The cat watches the drops'],
    ],
  },

  otherwise: {
    intro:
      "Sometimes a condition has two answers, and each answer needs its own action. Together the two rules cover every case, but only one branch ever runs.",
    headers: ['WHEN', 'THEN', 'THE OTHER BRANCH'],
    rows: [
      ['The sun is shining', 'The cat goes outside', 'Skipped'],
      ['The sun is NOT shining', 'The cat goes inside', 'Skipped'],
      ['The door is open', 'The cat walks through', 'Not checked'],
    ],
  },

  'and-or-not': {
    intro:
      "AND, OR and NOT join conditions together. AND is picky, OR is generous, and NOT turns a true condition into a false one.",
    headers: ['WORD', 'MEANS', 'EXAMPLE'],
    rows: [
      ['AND', 'Both parts must be true', 'Door open AND sun shining'],
      ['OR', 'At least one part is true', 'Blue shirt OR blue trousers'],
      ['NOT', 'True becomes false', 'The sun is NOT shining'],
    ],
  },

  'step-by-step': {
    intro:
      "A computer does exactly what you say, in exactly the order you say it. It never fills in a missing step or guesses what you meant.",
    headers: ['STEP', 'WHAT THE COMPUTER DOES'],
    rows: [
      ['Walk to the door', 'Moves to the door'],
      ['Open the door', 'Turns the handle'],
      ['Walk through', 'Steps into the next room'],
      ['Eat the food', 'Does the last step'],
    ],
  },

  'when-it-happens': {
    intro:
      "Some rules wait for something to happen. A click, a tap or a key press is called an event, and at that moment the rule checks its condition.",
    headers: ['EVENT', 'CONDITION', 'WHAT HAPPENS'],
    rows: [
      ['Button clicked', 'Door is open', 'The cat jumps'],
      ['Button clicked', 'Door is shut', 'Nothing happens'],
      ['Key pressed', 'Game is running', 'The paddle moves'],
    ],
  },

  'again-and-again': {
    intro:
      "A loop runs the steps inside it once per turn. The number in the loop is the total count, so Repeat 3 runs exactly three times.",
    headers: ['LOOP', 'STEPS INSIDE', 'TOTAL ACTIONS'],
    rows: [
      ['Repeat 3', 'Take a step', '3 steps'],
      ['Repeat 2', 'Take a step, turn around', '4 actions'],
      ['Repeat 4', 'Forward, turn right', 'A square'],
    ],
  },

  'remembering-things': {
    intro:
      "A variable is a labelled box the program can fill and look inside later. Some boxes hold numbers, and some hold true or false.",
    headers: ['BOX', 'HOLDS', 'CHANGES WHEN'],
    rows: [
      ['score', 'A number', 'A point is added'],
      ['hasEaten', 'true or false', 'The cat eats'],
      ['isRaining', 'true or false', 'The weather changes'],
    ],
  },

  'how-apps-work': {
    intro:
      "The rule you already know becomes JavaScript: IF something is true, THEN do something, ELSE do a different thing. Tags name the pieces of the page, and an id gives a piece a name.",
    headers: ['SYMBOL OR TAG', 'WHAT IT MEANS'],
    rows: [
      ['if / else', 'WHEN true do this, otherwise do that'],
      ['===', 'Is exactly equal to'],
      ['h1, p, button', 'A heading, a paragraph, a button'],
      ['id', 'A name tag the JavaScript can find'],
    ],
  },

  'game-loop-physics': {
    intro:
      "A game is a loop that updates and draws again and again, about sixty times a second. Positions, speeds and scores are variables that change each frame.",
    headers: ['PIECE', 'WHAT IT DOES'],
    rows: [
      ['requestAnimationFrame', 'Asks for the next frame'],
      ['ball.x, ball.y', 'Where the ball is now'],
      ['ball.vx, ball.vy', 'How far it moves each frame'],
      ['Collision', 'An AND check between two shapes'],
    ],
  },

  'logic-state-debugging': {
    intro:
      "A bug is the gap between what you meant and what you wrote. Debugging means changing one thing, running it, and looking carefully at what happened.",
    headers: ['BUG SHAPE', 'WHAT TO COMPARE'],
    rows: [
      ['Wrong operator', '= versus ==='],
      ['Wrong order', 'Which branch is checked first'],
      ['Wrong name', 'The id in the JavaScript and the HTML'],
      ['Console error', 'The message and the line number'],
    ],
  },

  'how-ai-learns': {
    intro:
      "An AI model is a pattern machine. It learns from examples, then predicts what usually comes next, even when the answer is only a guess.",
    headers: ['IDEA', 'WHAT IT MEANS'],
    rows: [
      ['Training examples', 'The examples shape every prediction'],
      ['Edge case', 'An input the model never saw'],
      ['Hallucination', 'A confident answer that is not true'],
      ['Confidence', 'How sure it sounds, not how right it is'],
    ],
  },

  'prompt-engineering': {
    intro:
      "A prompt is a specification for the model. A clear spec says the role, the limits and the shape of the answer, so the model has less to guess.",
    headers: ['PART', 'EXAMPLE'],
    rows: [
      ['Role', 'You are a friendly coding tutor'],
      ['Constraint', 'Use arrow keys and no libraries'],
      ['Format', 'Return one code block'],
      ['Guardrail', 'Send unsafe questions to a grown-up'],
    ],
  },

  'first-agentic-build': {
    intro:
      "An agent plans, edits files and runs tests, so working with one is a skill. The loop goes spec, plan, diff, test, and repeats until everything is green.",
    headers: ['STAGE', 'WHAT HAPPENS'],
    rows: [
      ['Spec', 'Say exactly what done looks like'],
      ['Plan', 'Break the work into ordered steps'],
      ['Diff', 'Approve or reject each change'],
      ['Test', 'Run it and prove it works'],
    ],
  },
};
