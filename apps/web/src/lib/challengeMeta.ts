import type { ChallengeKind } from "@/lib/api";

/**
 * Kid-facing names for the six puzzle kinds plus plain code missions. Shared by
 * the lesson page, the challenge page and the Play list so one mission never
 * gets two different labels.
 */
export function challengeKindLabel(kind: ChallengeKind | undefined): string {
  switch (kind) {
    case "builder":
      return "Builder";
    case "turtle":
      return "Turtle";
    case "sequence":
      return "Sequence";
    case "choice":
      return "Choice";
    case "ruleworld":
      return "Rule world";
    case "htmllab":
      return "HTML boxes";
    default:
      return "Code";
  }
}
