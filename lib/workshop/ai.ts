/**
 * The optional AI helper. It is off until the learner pastes their own
 * Anthropic API key. The key stays in this browser's localStorage, is never
 * exported with progress, and is sent only to api.anthropic.com by the
 * official SDK, loaded on first use. Where the site has a desk, the model may
 * also look things up through it (lookups.ts).
 */
import type { BetaContentBlock, BetaMessageParam, BetaToolResultBlockParam, BetaToolUseBlock } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { givesAway, guide, lookUp, told, TOOLS, wanted, type Lookup, type Source } from "./lookups";

const SETTINGS = "workshop-ai";
const KEY = "workshop-ai-key";

export const MODELS = [
  { id: "claude-opus-5-5", name: "Claude Opus 5.5", note: "the default, the most careful" },
  { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", note: "cheaper, quick" },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", note: "cheapest, fastest" },
] as const;

export type ModelId = (typeof MODELS)[number]["id"];
export type AiSettings = { model: ModelId };

/** A piece of a reply: some words with the sources they lean on, counting from 0, or something looked up on the way. */
export type Piece = { kind: "words"; text: string; from: number[] } | (Lookup & { kind: "lookup"; state: "going" | "done" | "failed"; page?: Source; why?: string });
export type Reply = { pieces: Piece[]; sources: Source[] };
export type Turn = { role: "user"; text: string } | { role: "assistant"; reply: Reply };

const DEFAULT: AiSettings = { model: "claude-opus-5-5" };

export function loadSettings(): AiSettings {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS) ?? "null") as Partial<AiSettings> | null;
    return { model: MODELS.some((m) => m.id === s?.model) ? (s!.model as ModelId) : DEFAULT.model };
  } catch {
    return DEFAULT;
  }
}

export function saveSettings(s: AiSettings) {
  localStorage.setItem(SETTINGS, JSON.stringify(s));
  window.dispatchEvent(new Event("workshop-ai"));
}

export const loadKey = () => localStorage.getItem(KEY) ?? "";

export function saveKey(key: string) {
  if (key.trim()) localStorage.setItem(KEY, key.trim());
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("workshop-ai"));
}

/** The words of a reply, without what was looked up between them. */
export const wordsOf = ({ pieces }: Reply) => pieces.reduce((all, piece, i) => (piece.kind === "words" ? all + (all && pieces[i - 1]?.kind === "lookup" ? "\n\n" : "") + piece.text : all), "").trim();

/** How many lookups one question may set off. After that the model answers with what it has. */
const LOOKUPS = 5;

/** The conversation as the model gets it. The page's context rides in the first turn, so the system prompt stays the same across pages. */
const conversation = (turns: Turn[], context: string): BetaMessageParam[] =>
  turns.map((turn, k) => {
    if (turn.role === "assistant") return { role: "assistant", content: wordsOf(turn.reply) };
    const before = turns[k - 1];
    // The learner may well ask about "source 2", so the numbers they saw go along with the next question.
    const shown = before?.role === "assistant" ? before.reply.sources.map((s, i) => `[${i + 1}] ${s.title} (${s.site}): ${s.url}`) : [];
    const note = k === 0 ? `<context>\n${context}\n</context>\n\n` : shown.length ? `<sources_shown_with_your_reply>\n${shown.join("\n")}\n</sources_shown_with_your_reply>\n\n` : "";
    return { role: "user", content: note + turn.text };
  });

/**
 * What goes back of the model's own turn when it carries on after a lookup: all of it, as it came. Only when
 * a fallback model took over halfway do the first model's thoughts and unfinished calls stay behind.
 */
function kept(content: BetaContentBlock[]): BetaContentBlock[] {
  const handover = content.findLastIndex((block) => block.type === "fallback");
  return content.filter((block, i) => i >= handover || block.type === "text" || block.type === "fallback");
}

/**
 * Stream a reply. Calls onReply with the whole reply so far at every change; resolves with the finished one
 * (or with what there was when the learner stopped it), or throws a readable Error.
 */
export async function ask({
  system,
  context,
  turns,
  canLookUp,
  onReply,
  signal,
}: {
  system: string;
  context: string;
  turns: Turn[];
  /** Whether the model may use the desk. */
  canLookUp: boolean;
  onReply: (reply: Reply) => void;
  signal: AbortSignal;
}): Promise<Reply> {
  const key = loadKey();
  if (!key) throw new Error("Add your Anthropic API key first.");
  const { model } = loadSettings();
  const sdk = await import("@anthropic-ai/sdk");
  const client = new sdk.default({ apiKey: key, dangerouslyAllowBrowser: true });

  // Opus and Sonnet can hand a declined request to a fallback model inside the same call; Haiku cannot.
  const fallback = model === "claude-haiku-5-5" ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };
  const messages = conversation(turns, context);
  const instructions = canLookUp ? `${system}\n\n${guide()}` : system;

  const pieces: Piece[] = [];
  const sources: Source[] = [];
  const pages = new Map<string, Source>();
  const reply = (): Reply => ({ pieces: pieces.filter((p) => p.kind === "words" || p.state !== "going" || !signal.aborted).map((p) => ({ ...p })), sources: [...sources] });
  const show = () => onReply(reply());
  let left = canLookUp ? LOOKUPS : 0;

  /** Does what a call asks for. A lookup that fails is the model's to work around, so it is told and nothing is thrown. */
  async function answerTo(call: BetaToolUseBlock): Promise<BetaToolResultBlockParam> {
    const lookup = wanted(call);
    if (!lookup) return told(call, 'That is not a lookup. Call search_web with {"query": "a few words"} or read_page with {"url": "https://…"}.', true);
    if (left <= 0) return told(call, "No lookups are left for this question. Answer with what you have.", true);
    left -= 1;
    if (lookup.how === "search" && givesAway(lookup.what, context)) return told(call, "That would send the learner's code. Search for the idea in plain words.", true);
    const row: Piece = { kind: "lookup", ...lookup, state: "going", page: pages.get(lookup.what) };
    pieces.push(row);
    show();
    try {
      const { result, pages: seen } = await lookUp(call, lookup, signal);
      for (const page of seen) {
        // One page stays one source. It keeps the name the search gave it, often better than its own, unless that came cut short.
        const known = pages.get(page.url);
        if (!known) pages.set(page.url, page);
        else if (known.title.endsWith("…")) known.title = page.title;
      }
      row.state = "done";
      if (lookup.how === "page") row.page = pages.get(seen[0].url);
      return result;
    } catch (e) {
      if (signal.aborted) throw e;
      row.state = "failed";
      row.why = e instanceof Error ? e.message : String(e);
      return told(call, `The lookup failed: ${row.why}`, true);
    } finally {
      show();
    }
  }

  try {
    for (;;) {
      const stream = client.beta.messages.stream(
        {
          model,
          max_tokens: 64000,
          output_config: { effort: "medium" },
          cache_control: { type: "ephemeral" },
          system: instructions,
          ...(canLookUp && { tools: TOOLS, tool_choice: { type: left > 0 ? ("auto" as const) : ("none" as const) } }),
          messages,
          ...fallback,
        },
        { signal },
      );
      let words: Extract<Piece, { kind: "words" }> | null = null;
      for await (const event of stream) {
        if (event.type === "content_block_start") {
          words = event.content_block.type === "text" ? { kind: "words", text: event.content_block.text, from: [] } : null;
          if (words) pieces.push(words);
        } else if (event.type === "content_block_delta" && words) {
          if (event.delta.type === "text_delta") words.text += event.delta.text;
          else if (event.delta.type === "citations_delta" && event.delta.citation.type === "search_result_location") {
            const page = pages.get(event.delta.citation.source);
            if (!page) continue;
            if (!sources.includes(page)) sources.push(page);
            if (!words.from.includes(sources.indexOf(page))) words.from.push(sources.indexOf(page));
          } else continue;
          show();
        }
      }
      const final = await stream.finalMessage();
      if (final.stop_reason === "refusal") throw new Error(wordsOf(reply()) ? "The reply was cut off: the model declined to go on." : "The model declined to answer that. Try asking it another way.");
      if (final.stop_reason === "max_tokens") {
        pieces.push({ kind: "words", text: "\n\n(The reply hit its length limit.)", from: [] });
        show();
      }
      const turn = kept(final.content);
      const calls = turn.filter((block) => block.type === "tool_use");
      if (final.stop_reason !== "tool_use" || !calls.length) return reply();
      messages.push({ role: "assistant", content: turn }, { role: "user", content: await Promise.all(calls.map(answerTo)) });
    }
  } catch (e) {
    if (signal.aborted || e instanceof sdk.APIUserAbortError) return reply();
    if (e instanceof sdk.AuthenticationError) throw new Error("Anthropic did not accept that API key. Check it in your settings.");
    if (e instanceof sdk.PermissionDeniedError) throw new Error("This API key may not use that model. Try another model in your settings.");
    if (e instanceof sdk.RateLimitError) throw new Error("Too many requests for this key right now. Wait a moment and ask again.");
    if (e instanceof sdk.APIConnectionError) throw new Error("Could not reach api.anthropic.com. Check your connection.");
    if (e instanceof sdk.APIError) throw new Error(`The API returned an error${e.status ? ` (${e.status})` : ""}: ${e.message}`);
    throw e;
  }
}
