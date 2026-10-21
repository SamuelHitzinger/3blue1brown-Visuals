import { loadPrompt } from "./agents/prompts.js";

/** System guidance for the lesson author: full lessons, or one scene inserted into an existing lesson. */
export async function buildStorylineMessages(material: string, sceneRequest = false) {
  const [guidance, visuals] = await Promise.all([loadPrompt(sceneRequest ? "scene-request-guidance" : "guidance"), loadPrompt("visual-planning")]);
  return [
    { role: "system" as const, content: `${guidance}\n\n${visuals}` },
    { role: "user" as const, content: material },
  ];
}
