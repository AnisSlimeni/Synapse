<template>
  <div class="p-6 max-w-5xl mx-auto">
    <h1 class="text-3xl font-bold mb-6">Multi-Agent Orchestrator Dashboard</h1>

    <!-- Task input -->
    <textarea
      v-model="task"
      placeholder="Enter your task..."
      rows="3"
      class="w-full border rounded p-3 mb-4 resize-none"
    ></textarea>

    <button
      @click="runTask"
      class="bg-blue-600 text-white px-5 py-2 rounded mb-6 hover:bg-blue-700 disabled:opacity-50"
      :disabled="loading || !task"
    >
      {{ loading ? "Running..." : "Run Task" }}
    </button>

    <!-- Agent outputs -->
    <div v-if="outputs.length">
      <div
        v-for="(output, index) in outputs"
        :key="index"
        class="mb-4 border rounded shadow bg-gray-50"
      >
        <button
          class="w-full text-left px-4 py-2 font-semibold bg-gray-200 hover:bg-gray-300 rounded-t"
          @click="toggle(index)"
        >
          {{ output.agent }}
        </button>

        <div v-show="output.open" class="p-4 max-h-72 overflow-y-auto bg-white">
          <div v-if="output.output.plan">
            <h4 class="font-semibold text-blue-600">📋 Plan</h4>
            <pre>{{ output.output.plan }}</pre>
          </div>
          <div v-if="output.output.build">
            <h4 class="font-semibold text-green-600">🔧 Build</h4>
            <pre>{{ output.output.build }}</pre>
          </div>
          <div v-if="output.output.review">
            <h4 class="font-semibold text-purple-600">✅ Review</h4>
            <pre>{{ output.output.review }}</pre>
          </div>
          <div v-if="output.output.message">
            <h4 class="font-semibold text-red-600">⚠️ Message</h4>
            <pre>{{ output.output.message }}</pre>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, nextTick } from "vue";

const task = ref("");
const outputs = ref([]);
const loading = ref(false);

const toggle = (i) => {
  outputs.value[i].open = !outputs.value[i].open;
};

const runTask = () => {
  if (!task.value) return;

  outputs.value = [];
  loading.value = true;

  const url = `http://localhost:3000/run-task?task=${encodeURIComponent(task.value)}`;
  const evtSource = new EventSource(url);

  evtSource.addEventListener("agent", async (e) => {
    const data = JSON.parse(e.data);
    const parsedOutput = parseOutput(data.output);

    const existing = outputs.value.find((o) => o.agent === data.agent);
    if (existing) {
      // merge new content if already exists
      existing.output = { ...existing.output, ...parsedOutput };
    } else {
      outputs.value.push({ agent: data.agent, output: parsedOutput, open: true });
    }

    // Auto-scroll latest output
    await nextTick();
    const containers = document.querySelectorAll(".max-h-72");
    containers.forEach((c) => {
      c.scrollTop = c.scrollHeight;
    });
  });

  evtSource.addEventListener("done", () => {
    loading.value = false;
    evtSource.close();
  });

  evtSource.addEventListener("error", (e) => {
    console.error("SSE error:", e);
    loading.value = false;
    evtSource.close();
  });
};

// Try to parse output JSON; fallback to raw text
function parseOutput(text) {
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}
</script>

<style>
pre {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
