import { isFloor, specOf, tagOf } from "./layout";
import type { PacketKind, Scene } from "./types";

export const PACKET_NAMES: Record<PacketKind, string> = {
  req: "Request",
  res: "Response",
  write: "Write",
  event: "Event",
  slow: "Slow",
  bad: "Failing",
  ping: "Health check",
};

/** The packet kinds a scene uses, in a stable order, for its legend. */
export function legendOf(scene: Scene): PacketKind[] {
  const used = new Set(scene.flows.flatMap((f) => (f.back ? [f.kind, f.back] : [f.kind])));
  return (Object.keys(PACKET_NAMES) as PacketKind[]).filter((k) => used.has(k));
}

/** A diagram in words, for screen readers and the transcript. */
export function describeScene(scene: Scene): string {
  const name = (id: string) => specOf(scene.nodes[id]).label || id;
  const parts = Object.values(scene.nodes)
    .filter((n) => !isFloor(n))
    .map((n) => {
      const facts = [
        n.sub,
        n.load === undefined ? "" : `${n.load}% busy`,
        n.fill ? `${n.fill[0]} of ${n.fill[1]} slots full` : "",
        n.state === "down" ? "down" : n.state === "hot" ? "overloaded" : n.state === "ghost" ? "not there yet" : n.state === "off" ? "idle" : "",
        tagOf(n)?.text,
      ].filter(Boolean);
      return `${specOf(n).label}${facts.length ? ` (${facts.join(", ")})` : ""}`;
    });
  const links = scene.links.map((l) => {
    const verb = l.style === "blocked" ? "is refused by" : l.style === "off" ? "is no longer connected to" : l.heads === "both" ? "exchanges with" : l.heads === "none" ? "is joined to" : "sends to";
    return `${name(l.from)} ${verb} ${name(l.to)}${l.label ? ` (${l.label})` : ""}`;
  });
  return `Diagram: ${parts.join(", ")}.${links.length ? ` ${links.join("; ")}.` : ""}`;
}
