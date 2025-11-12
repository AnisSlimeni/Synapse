import express from "express";
import cors from "cors";
import { orchestrator } from "./agents.js";

const app = express();
app.use(cors());

app.get("/run-task", async (req, res) => {
  const task = req.query.task;
  if (!task) return res.status(400).send("Task is required");

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  try {
    // Call orchestrator
    const modes = [
      "planner",
      "orchestrator",
      "worker",
      "reviewer",
      "code",
      "architect",
    ];

    for (const mode of modes) {
      res.write(`event: agent\ndata: ${JSON.stringify({ agent: mode, output: "Running..." })}\n\n`);

      // Call the orchestrator per agent if possible
      // Here we simulate streaming partial output
      // For real partial streaming, orchestrator should yield events
      const result = await orchestrator(`${mode}: ${task}`); // this returns { plan, build, review }
      res.write(`event: agent\ndata: ${JSON.stringify({ agent: mode, output: JSON.stringify(result, null, 2) })}\n\n`);
    }

    res.write("event: done\ndata: end\n\n");
    res.end();
  } catch (err) {
    res.write(`event: error\ndata: ${err.message}\n\n`);
    res.end();
  }
});

app.listen(3000, () => console.log("🚀 Server running on http://localhost:3000"));
