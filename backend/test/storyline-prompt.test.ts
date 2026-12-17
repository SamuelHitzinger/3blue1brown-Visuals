import { expect, test } from "bun:test";
import { buildStorylineMessages } from "../src/storyline-prompt.js";
import { loadPrompt } from "../src/agents/prompts.js";

test("full lessons and inserted scenes share the visual planning guidance", async () => {
  const visuals = await loadPrompt("visual-planning");
  const [lesson] = await buildStorylineMessages("");
  const [inserted] = await buildStorylineMessages("", true);
  expect(lesson.content).toStartWith(await loadPrompt("guidance"));
  expect(inserted.content).toStartWith(await loadPrompt("scene-request-guidance"));
  for (const message of [lesson, inserted]) expect(message.content).toEndWith(visuals);
  expect(inserted.content).not.toContain("# Lesson guidance");
});
