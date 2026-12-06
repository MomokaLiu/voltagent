import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createClient } from "@libsql/client";
import { Agent, Memory } from "@voltagent/core";
import { LibSQLMemoryAdapter } from "@voltagent/libsql";
import type { UIMessage } from "ai";
import { MockLanguageModelV3 } from "ai/test";
import { afterEach, describe, expect, it, vi } from "vitest";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

const database = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "voltagent-repo-audit-"));
  dirs.push(dir);
  return `file:${path.join(dir, "memory.db")}`;
};

describe("repository audit: real local persistence boundaries", () => {
  it("preserves parts and metadata after close/reopen and upserts the same message id", async () => {
    const url = database();
    const storage = new LibSQLMemoryAdapter({ url, tablePrefix: "audit" });
    const memory = new Memory({ storage, generateTitle: false });
    await memory.createConversation({
      id: "roundtrip",
      userId: "u",
      resourceId: "audit",
      title: "audit",
      metadata: {},
    });
    const message: UIMessage = {
      id: "stable-message",
      role: "assistant",
      parts: [
        {
          type: "tool-lookup",
          toolCallId: "c1",
          state: "output-available",
          input: { topic: "audit" },
          output: { ok: true },
        },
        { type: "text", text: "first" },
      ],
      metadata: { auditMarker: "preserved" },
    };
    await memory.addMessage(message, "u", "roundtrip");
    await memory.addMessage(
      { ...message, parts: [...message.parts.slice(0, 1), { type: "text", text: "updated" }] },
      "u",
      "roundtrip",
    );
    await storage.close();
    const reopenedStorage = new LibSQLMemoryAdapter({ url, tablePrefix: "audit" });
    try {
      const reopened = new Memory({ storage: reopenedStorage, generateTitle: false });
      const rows = await reopened.getMessages("u", "roundtrip");
      expect(rows).toHaveLength(1);
      expect(rows[0].metadata).toMatchObject({ auditMarker: "preserved" });
      expect(rows[0].parts).toContainEqual(
        expect.objectContaining({ type: "tool-lookup", toolCallId: "c1", output: { ok: true } }),
      );
      expect(rows[0].parts).toContainEqual({ type: "text", text: "updated" });
    } finally {
      await reopenedStorage.close();
    }
  });

  it("can return generated text while assistant storage fails and no assistant row is present", async () => {
    const url = database();
    const storage = new LibSQLMemoryAdapter({ url, tablePrefix: "audit_failure" });
    const memory = new Memory({ storage, generateTitle: false });
    await memory.createConversation({
      id: "failure",
      userId: "u",
      resourceId: "audit-failure-agent",
      title: "audit",
      metadata: {},
    });
    const original = storage.addMessage.bind(storage);
    let rejectedAssistantWrites = 0;
    const spy = vi.spyOn(storage, "addMessage").mockImplementation(async (...args) => {
      if (args[0].role === "assistant") {
        rejectedAssistantWrites += 1;
        throw new Error("controlled audit storage failure");
      }
      return original(...args);
    });
    const model = new MockLanguageModelV3({
      doGenerate: async () => ({
        finishReason: { unified: "stop", raw: undefined },
        content: [{ type: "text", text: "answer returned" }],
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 1, text: 1, reasoning: 0 },
        },
        warnings: [],
      }),
    });
    const agent = new Agent({
      name: "audit-failure-agent",
      model,
      memory,
      conversationPersistence: { mode: "step", debounceMs: 0, flushOnToolResult: true },
    });
    const client = createClient({ url });
    try {
      const result = await agent.generateText("hello", { userId: "u", conversationId: "failure" });
      expect(result.text).toBe("answer returned");
      expect(rejectedAssistantWrites).toBeGreaterThan(0);
      const rows = await client.execute({
        sql: "SELECT role FROM audit_failure_messages WHERE conversation_id = ? AND role = ?",
        args: ["failure", "assistant"],
      });
      expect(rows.rows).toHaveLength(0);
    } finally {
      spy.mockRestore();
      client.close();
      await storage.close();
    }
  });
});
