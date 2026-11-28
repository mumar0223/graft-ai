import { describe, expect, it } from "vitest";
import { jsonSchema, simulateReadableStream, tool } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import {
  AutonomousStreamError,
  compactWorkingMessages,
  runAutonomousStreamSession,
} from "@/lib/ai/autonomous-runner";
import { toSseToolCall, upsertById } from "@/lib/ai/stream-events";
import { buildStreamDebugReport, describeErrorForDebug, redactDebugText } from "@/lib/ai/stream-debug";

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

function modelWith(...rounds: LanguageModelV4StreamPart[][]): MockLanguageModelV4 {
  let call = 0;
  return new MockLanguageModelV4({
    doStream: async () => {
      const chunks = rounds[Math.min(call, rounds.length - 1)];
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
  it("throws a sanitized error when the stream fails before any text", async () => {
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

  it("disables tool calls on the final round even after preamble text", async () => {
    const model = modelWith([...textParts("Final answer"), finish("stop")]);
    await runAutonomousStreamSession({
      model,
      system: "s",
      initialMessages: [{ role: "user", content: "q" }],
      tools,
      options: { maxRounds: 1 },
    });
    expect(model.doStreamCalls[0].toolChoice).toEqual({ type: "none" });
  });

  it("allows tools before the deadline and disables them after the soft deadline", async () => {
    const open = modelWith([...textParts("Answer"), finish("stop")]);
    await runAutonomousStreamSession({
      model: open,
      system: "s",
      initialMessages: [{ role: "user", content: "q" }],
      tools,
      options: { maxRounds: 3 },
    });
    expect(open.doStreamCalls[0].toolChoice).not.toEqual({ type: "none" });

    const late = modelWith([...textParts("Answer"), finish("stop")]);
    await runAutonomousStreamSession({
      model: late,
      system: "s",
      initialMessages: [{ role: "user", content: "q" }],
      tools,
      options: { maxRounds: 3, maxDurationMs: 0 },
    });
    expect(late.doStreamCalls[0].toolChoice).toEqual({ type: "none" });
  });
});

describe("stream debug report (temporary diagnostic)", () => {
  it("redacts credentials and connection details", () => {
    const raw = [
      "token ghp_abcdefghijklmnopqrstuvwxyz0123456789",
      "Authorization: Bearer ya29.a0AfH6SMBsecretvalue",
      "db postgresql://user:pass@ep-host.neon.tech/graft?sslmode=require",
      "call https://aiplatform.googleapis.com/v1/projects/p/models/m:streamGenerateContent?alt=sse&key=AIzaSyA1234567890abcdefghijklmnopqrstu",
      '"private_key": "-----BEGIN PRIVATE KEY-----\\nMIIEv\\n-----END PRIVATE KEY-----\\n"',
    ].join("\n");
    const redacted = redactDebugText(raw);
    expect(redacted).not.toContain("ghp_abcdefghijklmnopqrstuvwxyz");
    expect(redacted).not.toContain("secretvalue");
    expect(redacted).not.toContain("user:pass");
    expect(redacted).not.toContain("AIzaSy");
    expect(redacted).not.toContain("MIIEv");
    expect(redacted).toContain("streamGenerateContent?<query>");
  });

  it("includes provider status and response body, and the runner attaches its trace", async () => {
    const providerError = Object.assign(new Error("Resource exhausted"), {
      name: "AI_APICallError",
      statusCode: 429,
      responseBody: '{"error":{"status":"RESOURCE_EXHAUSTED"}}',
    });
    const described = describeErrorForDebug(providerError);
    expect(described).toContain("AI_APICallError: Resource exhausted");
    expect(described).toContain("statusCode: 429");
    expect(described).toContain("RESOURCE_EXHAUSTED");

    const model = modelWith([{ type: "error", error: providerError }, finish("error")]);
    const error = await runAutonomousStreamSession({
      model,
      system: "s",
      initialMessages: [{ role: "user", content: "q" }],
    }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AutonomousStreamError);
    const report = buildStreamDebugReport(error, (error as AutonomousStreamError).trace);
    expect(report).toContain("round 1");
    expect(report).toContain("RESOURCE_EXHAUSTED");
    expect(report.length).toBeLessThanOrEqual(3100);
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
