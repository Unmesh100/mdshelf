import type { Metadata } from "next";
import { ArenaRoom } from "@/components/bench/ArenaRoom";

export const metadata: Metadata = {
  title: "The arena on the Bench",
  description: "Write a Python program that runs a squirrel, and send it into the garden against four others. Watch every turn, then make it better.",
};

export default function ArenaPage() {
  return <ArenaRoom />;
}
