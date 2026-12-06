import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Agent, Memory, createTool } from "@voltagent/core";
import { safeStringify } from "@voltagent/internal";
import { LibSQLMemoryAdapter } from "@voltagent/libsql";
import { MockLanguageModelV3 } from "ai/test";
import { expect, it } from "vitest";
import { z } from "zod";

it("replays a nested tool output to the next model after closing storage and rebuilding the Agent", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "voltagent-replay-audit-"));
  const url = `file:${path.join(dir, "memory.db")}`;
  const options = { url, tablePrefix: "replay_audit" };
  const receipt = {
    ticket: "receipt-only-in-tool-output-84",
    detail: { label: "中文工具结果", count: 7 },
  };
  const usage = {
    inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
    outputTokens: { total: 1, text: 1, reasoning: 0 },
  };
  const lookup = createTool({
    name: "lookup",
    description: "Read a receipt",
    parameters: z.object({ topic: z.string() }),
    execute: async () => ({ receipt }),
  });
  let calls = 0;
  let replayChecks = 0;
  const model = new MockLanguageModelV3({
    doGenerate: async () => {
      calls += 1;
      return calls === 1
        ? {
            finishReason: { unified: "tool-calls", raw: undefined },
            content: [
              {
                type: "tool-call",
                toolCallId: "receipt-call",
                toolName: "lookup",
                input: safeStringify({ topic: "receipt" }),
              },
            ],
            usage,
            warnings: [],
          }
        : {
            finishReason: { unified: "stop", raw: undefined },
            content: [{ type: "text", text: "saved" }],
            usage,
            warnings: [],
          };
    },
  });
  let storage = new LibSQLMemoryAdapter(options);
  try {
    const memory = new Memory({ storage, generateTitle: false });
    const agent = new Agent({
      name: "receipt-agent",
      model,
      tools: [lookup],
      memory,
      conversationPersistence: { mode: "step", debounceMs: 0, flushOnToolResult: true },
    });
    expect(
      (await agent.generateText("Fetch the receipt", { userId: "u", conversationId: "replay" }))
        .text,
    ).toBe("saved");
    expect(calls).toBe(2);
    await storage.close();
    storage = new LibSQLMemoryAdapter(options);
    const reopened = new Memory({ storage, generateTitle: false });
    const stored = await reopened.getMessages("u", "replay");
    expect(stored.flatMap((message) => message.parts)).toContainEqual(
      expect.objectContaining({
        type: "tool-lookup",
        toolCallId: "receipt-call",
        output: { type: "json", value: { receipt } },
      }),
    );
    const replayModel = new MockLanguageModelV3({
      doGenerate: async (callOptions) => {
        const parts = callOptions.prompt
          .filter((message) => message.role === "tool")
          .flatMap((message) => message.content);
        expect(parts).toContainEqual(
          expect.objectContaining({
            type: "tool-result",
            toolCallId: "receipt-call",
            toolName: "lookup",
          }),
        );
        const replayed = parts.find(
          (part) => part.type === "tool-result" && part.toolCallId === "receipt-call",
        );
        let payload: unknown = replayed?.output;
        for (
          let depth = 0;
          depth < 4 &&
          payload &&
          typeof payload === "object" &&
          (payload as { type?: string }).type === "json" &&
          "value" in payload;
          depth += 1
        ) {
          payload = (payload as { value: unknown }).value;
        }
        expect(payload).toEqual({ receipt });
        replayChecks += 1;
        return {
          finishReason: { unified: "stop", raw: undefined },
          content: [{ type: "text", text: "replayed" }],
          usage,
          warnings: [],
        };
      },
    });
    const rebuilt = new Agent({
      name: "receipt-agent",
      model: replayModel,
      tools: [lookup],
      memory: reopened,
    });
    expect(
      (
        await rebuilt.generateText("Read the previous result", {
          userId: "u",
          conversationId: "replay",
        })
      ).text,
    ).toBe("replayed");
    expect(replayChecks).toBe(1);
  } finally {
    await storage.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
