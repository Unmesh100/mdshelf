/**
 * The optional AI helper. It is off until the learner pastes their own
 * Anthropic API key. The key stays in this browser's localStorage, is never
 * exported with progress, and is sent only to api.anthropic.com by the
 * official SDK, loaded on first use.
 */
import type { BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";

const SETTINGS = "workshop-ai";
const KEY = "workshop-ai-key";

export const MODELS = [
  { id: "claude-opus-5-5", name: "Claude Opus 5.5", note: "the default, the most careful" },
  { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", note: "cheaper, quick" },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", note: "cheapest, fastest" },
] as const;

export type ModelId = (typeof MODELS)[number]["id"];
export type AiSettings = { model: ModelId };
export type Turn = { role: "user" | "assistant"; text: string };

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

/** Stream a reply. Calls onText with each new piece; resolves with the whole reply, or throws a readable Error. */
export async function ask({
  system,
  context,
  turns,
  onText,
  signal,
}: {
  system: string;
  context: string;
  turns: Turn[];
  onText: (piece: string) => void;
  signal: AbortSignal;
}): Promise<string> {
  const key = loadKey();
  if (!key) throw new Error("Add your Anthropic API key first.");
  const { model } = loadSettings();
  const sdk = await import("@anthropic-ai/sdk");
  const client = new sdk.default({ apiKey: key, dangerouslyAllowBrowser: true });

  // The page's context rides in the first user turn, so the system prompt stays the same across pages.
  const messages: BetaMessageParam[] = turns.map((t, k) => ({
    role: t.role,
    content: k === 0 ? `<context>\n${context}\n</context>\n\n${t.text}` : t.text,
  }));
  // Opus and Sonnet can hand a declined request to a fallback model inside the same call; Haiku cannot.
  const fallback = model === "claude-haiku-5-5" ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

  let text = "";
  try {
    const stream = client.beta.messages.stream(
      {
        model,
        max_tokens: 64000,
        output_config: { effort: "medium" },
        cache_control: { type: "ephemeral" },
        system,
        messages,
        ...fallback,
      },
      { signal },
    );
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        text += event.delta.text;
        onText(event.delta.text);
      }
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") throw new Error(text ? "The reply was cut off: the model declined to go on." : "The model declined to answer that. Try asking it another way.");
    if (final.stop_reason === "max_tokens") onText("\n\n(The reply hit its length limit.)");
    return text;
  } catch (e) {
    if (e instanceof sdk.APIUserAbortError) return text;
    if (e instanceof sdk.AuthenticationError) throw new Error("Anthropic did not accept that API key. Check it in your settings.");
    if (e instanceof sdk.PermissionDeniedError) throw new Error("This API key may not use that model. Try another model in your settings.");
    if (e instanceof sdk.RateLimitError) throw new Error("Too many requests for this key right now. Wait a moment and ask again.");
    if (e instanceof sdk.APIConnectionError) throw new Error("Could not reach api.anthropic.com. Check your connection.");
    if (e instanceof sdk.APIError) throw new Error(`The API returned an error${e.status ? ` (${e.status})` : ""}: ${e.message}`);
    throw e;
  }
}
