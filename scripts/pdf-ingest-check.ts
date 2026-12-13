import assert from "node:assert/strict";
import { test } from "node:test";
import { anthropic, callMessages, MODEL_FAST, MODEL_STRONG, MODEL_VISION, ModelServiceError } from "../lib/anthropic";
import { withRetry } from "../lib/agents/util";
import { IngestError } from "../lib/ingest";
import { extractPdfArticle, extractResumeDoc } from "../lib/pdf/extract";
import { initialScene, applyEvent } from "../lib/scene/reducer";
import { failureCopy } from "../lib/errorMessages";

// All calls below are intercepted at the SDK boundary.
process.env.ANTHROPIC_API_KEY = "offline-test";
const pdf = { filename: "Example (1).pdf", buffer: Buffer.from("%PDF-test") };
const retired = '404 {"error":{"type":"not_found_error","message":"model: claude-sonnet-4-5 was not found"}}';

test("PDF requests use a supported Sonnet configuration without changing Haiku", async (t) => {
  const requests: Record<string, unknown>[] = [];
  t.mock.method(anthropic().messages, "create", async (request: Record<string, unknown>) => {
    requests.push(request);
    return { content: [{ type: "text", text: '{"title":"Example","text":"A useful article."}' }] };
  });
  const article = await extractPdfArticle(pdf);
  assert.equal(article.url, "upload://Example (1).pdf");
  assert.equal(article.wordCount, 3);
  assert.equal(MODEL_STRONG, "claude-sonnet-5-5");
  assert.equal(MODEL_VISION, MODEL_STRONG);
  assert.equal(requests[0].model, MODEL_STRONG);
  assert.deepEqual(requests[0].thinking, { type: "between_tools" });
  assert.ok(!("temperature" in requests[0]));
  await callMessages({
    model: MODEL_FAST, messages: [{ role: "user", content: "test" }],
    max_tokens: 100, temperature: 0.3,
  }, { label: "test" });
  assert.equal(requests[1].temperature, 0.3);
  assert.ok(!("thinking" in requests[1]));
});

test("model retirement is never reported as empty content or retried as bad JSON", async (t) => {
  t.mock.method(console, "error", () => {});
  const create = t.mock.method(anthropic().messages, "create", async () => {
    throw Object.assign(new Error(retired), { status: 404 });
  });
  for (const read of [extractPdfArticle, extractResumeDoc]) {
    await assert.rejects(withRetry("test", async () => read(pdf)), (e) => {
      assert.ok(e instanceof ModelServiceError);
      assert.equal(e.status, 404);
      assert.doesNotMatch(e.message, /claude|404|not_found_error/);
      return true;
    });
  }
  assert.equal(create.mock.callCount(), 2);
});

test("an empty PDF and a malformed response have different failure reasons", async (t) => {
  let text = '{"text":""}';
  t.mock.method(anthropic().messages, "create", async () => ({ content: [{ type: "text", text }] }));
  await assert.rejects(extractPdfArticle(pdf), (e) =>
    e instanceof IngestError && e.error.reason === "empty_content");
  for (text of ["not JSON", "{}", "null"]) {
    await assert.rejects(extractPdfArticle(pdf), (e) =>
      e instanceof IngestError && e.error.reason === "pdf_read_failed");
  }
});

test("replayed PDF failures show recovery guidance without the original API response", () => {
  const scene = applyEvent(initialScene(), {
    jobId: "test", seq: 1, ts: new Date().toISOString(), type: "job.failed",
    data: { error: { reason: "empty_content", message: `Could not extract text from PDF: ${retired}` } },
  });
  assert.equal(scene.status, "failed");
  assert.equal(scene.error?.reason, "model_unavailable");
  assert.doesNotMatch(scene.error.message, /claude|404|not_found_error/);
  assert.match(failureCopy(scene.error.reason).hint, /same source/);
});
