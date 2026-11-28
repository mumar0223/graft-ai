import { describe, expect, it } from "vitest";
import { jsonSchema, simulateReadableStream, tool } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import {
  AutonomousStreamError,
  compactWorkingMessages,
  runAutonomousStreamSession,
} from "@/lib/ai/autonomous-runner";
import fc from "fast-check";
import { applyToolDelta, createToolDeltaEncoder, toSseToolCall, upsertById } from "@/lib/ai/stream-events";
import type { SubAgentResultTab, ToolCallItem } from "@/lib/ai/types";

const USAGE = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

function finish(unified: "stop" | "tool-calls" | "error"): LanguageModelV4StreamPart {
  return { type: "finish", usage: USAGE, finishReason: { unified, raw: unified } };
}

function textParts(text: string): LanguageModelV4StreamPart[] {
  return [
    { type: "text-start", id: "t1" },
    { type: "text-delta", id: "t1", delta: text },
    { type: "text-end", id: "t1" },
  ];
}

function toolCallParts(id: string): LanguageModelV4StreamPart[] {
  return [{ type: "tool-call", toolCallId: id, toolName: "ping_tool", input: "{}" }, finish("tool-calls")];
}

/** Each entry is one model call (one step); the last entry repeats. */
function modelWith(...calls: LanguageModelV4StreamPart[][]): MockLanguageModelV4 {
  let call = 0;
  return new MockLanguageModelV4({
    doStream: async () => {
      const chunks = calls[Math.min(call, calls.length - 1)];
      call++;
      return { stream: simulateReadableStream({ chunks }) };
    },
  });
}

const tools = {
  ping_tool: tool({
    description: "test tool",
    inputSchema: jsonSchema<Record<string, never>>({ type: "object", properties: {} }),
    execute: async () => "ok",
  }),
};

function toolMessage(id: string, value: string) {
  return {
    role: "tool",
    content: [{ type: "tool-result", toolCallId: id, toolName: "read_repo_file", output: { type: "text", value } }],
  };
}

describe("compactWorkingMessages", () => {
  it("shortens older array-shaped tool results and keeps the call pairing", () => {
    const big = "x".repeat(2000);
    const messages = [
      { role: "user", content: "hi" },
      toolMessage("call-1", big),
      ...Array.from({ length: 6 }, (_, i) => ({ role: "user", content: `recent ${i}` })),
    ];
    const compacted = compactWorkingMessages(messages);
    const part = (compacted[1].content as Array<{ toolCallId: string; toolName: string; output: { type: string; value: string } }>)[0];
    expect(part.toolCallId).toBe("call-1");
    expect(part.toolName).toBe("read_repo_file");
    expect(part.output.type).toBe("text");
    expect(part.output.value.length).toBeLessThan(500);
    expect(part.output.value).toContain("2000 chars total");
    expect(compactWorkingMessages(compacted)).toEqual(compacted);
  });

  it("serializes JSON output and leaves small results and the last six messages alone", () => {
    const jsonTool = {
      role: "tool",
      content: [{ type: "tool-result", toolCallId: "c", toolName: "t", output: { type: "json", value: { data: "y".repeat(900) } } }],
    };
    const small = toolMessage("s", "short");
    const recent = toolMessage("r", "z".repeat(5000));
    const messages = [jsonTool, small, recent, ...Array.from({ length: 5 }, () => ({ role: "user", content: "u" }))];
    const compacted = compactWorkingMessages(messages);
    expect((compacted[0].content as Array<{ output: { type: string } }>)[0].output.type).toBe("text");
    expect(compacted[1]).toEqual(small);
    expect(compacted[2]).toBe(recent);
  });
});

describe("runAutonomousStreamSession", () => {
  it("throws a fixed-message error when the stream fails before any text or tool activity", async () => {
    const model = modelWith([{ type: "error", error: new Error("raw provider detail at db.internal") }, finish("error")]);
    const run = runAutonomousStreamSession({ model, system: "s", initialMessages: [{ role: "user", content: "q" }] });
    await expect(run).rejects.toBeInstanceOf(AutonomousStreamError);
    await expect(run).rejects.toThrow("The model stream failed.");
    expect(model.doStreamCalls).toHaveLength(1);
  });

  it("keeps partial text and stops when the stream fails after writing", async () => {
    const model = modelWith([...textParts("Partial answer"), { type: "error", error: new Error("boom") }, finish("error")]);
    const result = await runAutonomousStreamSession({
      model,
      system: "s",
      initialMessages: [{ role: "user", content: "q" }],
    });
    expect(result.fullAssistantText).toBe("Partial answer");
    expect(result.isComplete).toBe(false);
    expect(model.doStreamCalls).toHaveLength(1);
  });

  // Regression: the runner used to set toolChoice "none" on its final round. Gemini still
  // returned a tool call, AI SDK raised AI_ToolChoiceViolationError, and the Studio turn failed.
  it("lets the model call tools on the final round and never restricts toolChoice", async () => {
    const model = modelWith(toolCallParts("c1"));
    const result = await runAutonomousStreamSession({
      model,
      system: "s",
      initialMessages: [{ role: "user", content: "q" }],
      tools,
      options: { maxRounds: 1, maxStepsPerRound: 2 },
    });
    expect(result.totalRounds).toBe(1);
    expect(model.doStreamCalls.length).toBeGreaterThan(0);
    for (const call of model.doStreamCalls) {
      expect(call.toolChoice).not.toEqual({ type: "none" });
    }
  });

  it("continues to the next round when a round fails after tools ran", async () => {
    const model = modelWith(
      toolCallParts("c1"),
      [{ type: "error", error: new Error("transient") }, finish("error")],
      [...textParts("Final briefing"), finish("stop")]
    );
    const result = await runAutonomousStreamSession({
      model,
      system: "s",
      initialMessages: [{ role: "user", content: "q" }],
      tools,
      options: { maxRounds: 3, maxStepsPerRound: 2 },
    });
    expect(result.fullAssistantText).toBe("Final briefing");
    expect(result.isComplete).toBe(true);
    expect(result.totalRounds).toBe(2);
  });
});

describe("stream-events helpers", () => {
  it("upserts by id without mutating and strips tool results from SSE payloads", () => {
    const list = [{ id: "a", v: 1 }];
    const replaced = upsertById(list, { id: "a", v: 2 });
    const appended = upsertById(replaced, { id: "b", v: 3 });
    expect(list).toEqual([{ id: "a", v: 1 }]);
    expect(appended).toEqual([{ id: "a", v: 2 }, { id: "b", v: 3 }]);

    const sse = toSseToolCall({ id: "t", toolName: "x", status: "completed", result: { markdown: "big" } });
    expect(sse).not.toHaveProperty("result");
  });
});

describe("tool_delta encoding", () => {
  const baseTab = (markdown: string, status: SubAgentResultTab["status"] = "calling"): SubAgentResultTab => ({
    id: "tab-1",
    title: "AST: repo",
    type: "ast_deprecation",
    icon: "file-code",
    summary: "Auditing...",
    markdown,
    status,
  });
  const call: ToolCallItem = { id: "tool-1", toolName: "AST Audit", status: "calling", summary: "Auditing..." };

  it("sends the whole tab first, then only appended text, and the tool call only when it changes", () => {
    const encode = createToolDeltaEncoder();
    const first = encode(call, baseTab("Hello"));
    expect(first?.tab?.markdown).toBe("Hello");
    expect(first?.toolCall).toBeDefined();

    const second = encode(call, baseTab("Hello world"));
    expect(second).toEqual({ tabAppend: { id: "tab-1", text: " world" } });

    expect(encode(call, baseTab("Hello world"))).toBeNull();

    const done = encode({ ...call, status: "completed", result: { big: true } }, baseTab("Final", "completed"));
    expect(done?.tab?.markdown).toBe("Final");
    expect(done?.toolCall).not.toHaveProperty("result");
  });

  it("client state always equals the server's markdown, including rewrites and the final tab", () => {
    const step = fc.oneof(
      fc.record({ kind: fc.constant("append" as const), text: fc.string({ maxLength: 40 }) }),
      fc.record({ kind: fc.constant("rewrite" as const), text: fc.string({ maxLength: 60 }) })
    );
    fc.assert(
      fc.property(fc.array(step, { maxLength: 30 }), fc.string({ maxLength: 80 }), (steps, finalText) => {
        const encode = createToolDeltaEncoder();
        let serverMarkdown = "";
        let clientTools: ToolCallItem[] = [];
        let clientTabs: SubAgentResultTab[] = [];
        const send = (tab: SubAgentResultTab) => {
          const delta = encode(call, tab);
          if (delta) ({ toolCalls: clientTools, tabs: clientTabs } = applyToolDelta(clientTools, clientTabs, delta));
          expect(clientTabs.find((t) => t.id === tab.id)?.markdown).toBe(tab.markdown);
        };
        send(baseTab(serverMarkdown));
        for (const s of steps) {
          serverMarkdown = s.kind === "append" ? serverMarkdown + s.text : s.text;
          send(baseTab(serverMarkdown));
        }
        send(baseTab(finalText, "completed"));
        expect(clientTools).toHaveLength(1);
      })
    );
  });

  it("skips an append for a tab the client does not have", () => {
    const next = applyToolDelta([], [], { tabAppend: { id: "missing", text: "x" } });
    expect(next.tabs).toEqual([]);
  });
});
