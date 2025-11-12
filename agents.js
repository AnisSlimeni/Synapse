// agents.js
import { groq } from "./groqClient.js";
import fs from "fs";
import yaml from "js-yaml";

// --- Load modes ---
const modesFile = yaml.load(fs.readFileSync("./templates/custom_modes.yaml", "utf8"));
const modes = modesFile.customModes;

// --- Load optional global instructions ---
let globalInstructions = "";
try {
  globalInstructions = fs.readFileSync(
    "./templates/custom-instructions-for-all-modes.md",
    "utf8"
  );
} catch (err) {
  console.warn("No global instructions file found.");
}

// --- Helper: call an agent with streaming ---
async function callAgent(agentSlug, task) {
  const roleConfig = modes.find((m) => m.slug === agentSlug);
  const systemPrompt = roleConfig
    ? `You are ${roleConfig.name} agent. ${roleConfig.roleDefinition}\n\n${globalInstructions}`
    : `You are ${agentSlug} agent.\n\n${globalInstructions}`;

  try {
    const stream = await groq.chat.completions.create({
      model: "meta-llama/llama-4-scout-17b-16e-instruct", // make sure this model exists
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: task },
      ],
      stream: true, // enable streaming
    });

    let buffer = "";

    // Async iterator for Groq streaming
    for await (const event of stream) {
      const text = event.choices?.[0]?.delta?.content || "";
      process.stdout.write(text); // live output
      buffer += text;
    }

    process.stdout.write("\n"); // final newline
    return buffer.trim();
  } catch (err) {
    console.error(`❌ Error in ${roleConfig?.name || agentSlug} agent:`, err.message);
    return `Error generating response for ${roleConfig?.name || agentSlug}`;
  }
}

// --- Orchestrator ---
export async function orchestrator(task) {
  console.log("🧭 Orchestrator received:", task);

  const results = {};

  for (const mode of modes) {
    console.log(`\n--- ${mode.name.toUpperCase()} OUTPUT ---`);
    const output = await callAgent(mode.slug, task);
    results[mode.name] = output;
  }

  // --- Save logs with pretty JSON ---
  const logDir = "logs";
  if (!fs.existsSync(logDir)) fs.mkdirSync(logDir);

  const logPath = `${logDir}/${Date.now()}.json`;
  fs.writeFileSync(logPath, JSON.stringify(results, null, 2)); // 2-space indentation
  console.log(`\n✅ All agent outputs saved to: ${logPath}`);

  return results;
}
