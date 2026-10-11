import { loadPrompt } from "./agents/prompts.js";

/** Pass these messages to the storyline writer; its Markdown output goes to NarrationService.submit(). */
export async function buildStorylineMessages(material: string) {
  const guidance = await loadPrompt("guidance");
  return [
    { role: "system" as const, content: guidance },
    { role: "user" as const, content: material },
  ];
}
