import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ExerciseLibraryRecord } from "../types";
import { stripSourceLinks } from "../sourceLinks";

describe("stripSourceLinks", () => {
  it.each([
    [
      "Lower under control. As shown here: https://www.youtube.com/watch?v=vj2",
      "Lower under control.",
    ],
    [
      "Stay tall. For a detailed video on landing mechanics, click here: https://youtu.be/RTh",
      "Stay tall.",
    ],
    [
      "Stretch gently. See this instructive video: https://www.youtube.com/watch?v=qHw .",
      "Stretch gently.",
    ],
    [
      "• Brace hard • 40 seconds YouTube video: https://www.youtube.com/watch?v=g9F",
      "• Brace hard",
    ],
    [
      "Hold the top. Resources: • Vídeo de YouTube: https://www.youtube.com/watch?v=g9F",
      "Hold the top.",
    ],
    ["DL from top to pos 2: https://www.youtube.com/watch?v=WtW", ""],
  ])("drops a sentence that only points at a link: %s", (input, expected) => {
    expect(stripSourceLinks(input)).toBe(expected);
  });

  it.each([
    [
      "• Lateral Wall Drills March - https://youtu.be/9Ri • Lateral Wall Drills OPEN - https://youtu.be/ADR",
      "• Lateral Wall Drills March • Lateral Wall Drills OPEN",
    ],
    [
      "Maximize triceps engagement https://www.youtube.com/watch?v=Ig&t=2",
      "Maximize triceps engagement",
    ],
    [
      "• Start at an active hang: https://www.youtube.com/watch?v=HoE",
      "• Start at an active hang.",
    ],
    [
      "• Perform the rotation drills shown in the video: https://www.youtube.com/watch?v=zdw",
      "• Perform the rotation drills.",
    ],
    [
      "Video can be found here : https://www.youtube.com/watch?v=SGP Full-body warm-up routine.",
      "Full-body warm-up routine.",
    ],
    ["Lift.\nhttps://youtu.be/ZXp\nLower.", "Lift.\nLower."],
  ])("keeps the instruction and removes the link: %s", (input, expected) => {
    expect(stripSourceLinks(input)).toBe(expected);
  });

  it("leaves text without links exactly as it was", () => {
    const text =
      "Watch the video of your set.\n• Keep your back flat: brace first.";
    expect(stripSourceLinks(text)).toBe(text);
  });

  it("leaves no link in any description of the bundled catalog", () => {
    const dir = "public/exercise-data";
    const file = readdirSync(dir).find((name) =>
      name.startsWith("wger-snapshot."),
    )!;
    const { records } = JSON.parse(readFileSync(`${dir}/${file}`, "utf8"));
    const texts: string[] = (records as ExerciseLibraryRecord[]).flatMap(
      (record) => [
        record.description,
        ...Object.values(record.localizedContent ?? {}).map(
          (entry) => entry?.description ?? "",
        ),
      ],
    );
    expect(
      texts
        .filter(Boolean)
        .filter((text) => /https?:\/\/|www\./.test(stripSourceLinks(text))),
    ).toEqual([]);
  });
});
