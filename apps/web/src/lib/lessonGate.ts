/**
 * The lesson gate's copy and visibility, kept in one pure module so the page and
 * its test agree on the exact words and the exact rule.
 *
 * The gate section is always present on an unlocked lesson. It changes shape:
 *   understand -> a first-time ask to start the exercises;
 *   resume     -> the lesson is understood but not mastered (a returning child,
 *                 or a 1.6 lesson grandfathered as understood) still sees the
 *                 heading and a button that jumps to the exercises;
 *   complete   -> mastered, so the compact "Lesson complete" state replaces it.
 *
 * It is hidden only while the lesson is locked (the page stays readable).
 */

export const LESSON_CONCEPT_TITLE = "A closer look";

export const LESSON_GATE_HEADING = "Understand the lesson?";
export const LESSON_GATE_START = "Let's do some exercises";
export const LESSON_GATE_UNDERSTAND_LINE =
  "Read the idea and examples, then try them for yourself.";
export const LESSON_GATE_RESUME = "Go to my exercises";
export const LESSON_GATE_RESUME_LINE = "Your place is saved. Pick up where you left off.";
export const LESSON_COMPLETE_HEADING = "Lesson complete";
export const LESSON_COMPLETE_LINE = "You finished this lesson and passed every exercise.";

export type LessonGateAction = "hidden" | "understand" | "resume" | "complete";

/** The exact copy for one gate state; empty strings when the gate is hidden. */
export interface LessonGateCopy {
  heading: string;
  line: string;
  button: string;
}

/**
 * The understand state deliberately has its own explanatory line: the button
 * carries "Let's do some exercises" once, not twice.
 */
export function lessonGateCopy(action: LessonGateAction): LessonGateCopy {
  switch (action) {
    case "understand":
      return {
        heading: LESSON_GATE_HEADING,
        line: LESSON_GATE_UNDERSTAND_LINE,
        button: LESSON_GATE_START,
      };
    case "resume":
      return {
        heading: LESSON_GATE_HEADING,
        line: LESSON_GATE_RESUME_LINE,
        button: LESSON_GATE_RESUME,
      };
    case "complete":
      return {
        heading: LESSON_COMPLETE_HEADING,
        line: LESSON_COMPLETE_LINE,
        button: "",
      };
    default:
      return { heading: "", line: "", button: "" };
  }
}

/** Which shape the gate takes for the current lesson state. */
export function lessonGateAction(input: {
  locked: boolean;
  understood: boolean;
  mastered: boolean;
}): LessonGateAction {
  if (input.locked) return "hidden";
  if (input.mastered) return "complete";
  if (input.understood) return "resume";
  return "understand";
}

/** The exercise list is revealed once the lesson is understood (and unlocked). */
export function exercisesVisible(input: { locked: boolean; understood: boolean }): boolean {
  return !input.locked && input.understood;
}
