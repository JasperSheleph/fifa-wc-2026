import type { Stage } from "../types";

export const STAGE_LABEL: Record<Stage, string> = {
  group: "Group Stage",
  round_of_32: "Round of 32",
  round_of_16: "Round of 16",
  quarter_final: "Quarter-final",
  semi_final: "Semi-final",
  third_place: "Third Place",
  final: "Final",
};

export function stageShort(stage: Stage, group: string | null): string {
  if (stage === "group" && group) return `Group ${group}`;
  return STAGE_LABEL[stage];
}
