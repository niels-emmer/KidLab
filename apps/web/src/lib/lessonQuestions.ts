/**
 * Curated "Ask about this lesson" chips (P3), keyed by the real lesson slug.
 *
 * Three questions per lesson. They must be answerable from that lesson's own
 * content (the tutor gets only the public title/summary/key idea, so a chip that
 * needs outside facts would be unfair). `check:flow` asserts every lesson has a
 * non-empty set and no invented slugs.
 */
export const LESSON_QUESTION_CHIPS: Record<string, readonly [string, string, string]> = {
  'rules-around-you': [
    'What is the difference between the WHEN and the THEN?',
    'Can you show me a rule from everyday life?',
    'Why does the cat only go outside when the sun is up?',
  ],
  'turtle-first-steps': [
    'What does a forward command do?',
    'How do I turn the turtle without moving it?',
    'How do I make the turtle reach the star?',
  ],
  'turtle-repeat': [
    'What does repeat 4 times actually do?',
    'Why does repeating forward and turn draw a square?',
    'Can I put a turn inside a repeat block?',
  ],
  'order-matters': [
    'Why does the order of the steps matter?',
    'What happens if I put the last step first?',
    'How do I know which step comes next?',
  ],
  'html-is-boxes': [
    'What is a box in HTML?',
    'Which box holds the header of a page?',
    'Can I put a box inside another box?',
  ],
  'truth-and-rules': [
    'What makes a sentence true or false?',
    'How is a statement different from a command?',
    'Can a rule be true in one place and false in another?',
  ],
  'when-then': [
    'What happens when the WHEN part is false?',
    'Can one rule have more than one THEN action?',
    'How is a rule like a door that opens?',
  ],
  otherwise: [
    'When does the else part run?',
    'Can both branches run at the same time?',
    'What happens if the IF part is true?',
  ],
  'and-or-not': [
    'What does AND need before it is true?',
    'How is OR different from AND?',
    'What does NOT do to a condition?',
  ],
  'step-by-step': [
    'Why must I write every step?',
    'What happens if I skip a step?',
    'How do I find the first step that is wrong?',
  ],
  'when-it-happens': [
    'What is an event?',
    'What happens after I click the button?',
    'Can a rule run without an event?',
  ],
  'again-and-again': [
    'What does a loop do?',
    'How many times does repeat 4 run?',
    'Why does the turtle end where it started?',
  ],
  'remembering-things': [
    'What is a variable?',
    'Why does a score need to be remembered?',
    'What happens if I forget to update the score?',
  ],
  'how-apps-work': [
    'What does the button do?',
    'What is an id used for?',
    'How does JavaScript find the button on the page?',
  ],
  'game-loop-physics': [
    'What does the game loop do?',
    'Why does the ball move on every frame?',
    'How does the score change when the ball bounces?',
  ],
  'logic-state-debugging': [
    'What are the three kinds of bug?',
    'How do I find a wrong name?',
    'Why should I change one thing at a time?',
  ],
  'how-ai-learns': [
    'How does a model learn from examples?',
    'What is a prediction?',
    'Why can a model be wrong?',
  ],
  'prompt-engineering': [
    'What makes a prompt clear?',
    'Why do guardrails matter?',
    'How do I ask for one small change?',
  ],
  'first-agentic-build': [
    'What are plan, diff and test?',
    'Why should I read the plan before approving it?',
    'How do I check the agent’s change?',
  ],
};

export function lessonQuestionChips(slug: string): string[] {
  const chips = LESSON_QUESTION_CHIPS[slug];
  return chips ? [...chips] : [];
}
