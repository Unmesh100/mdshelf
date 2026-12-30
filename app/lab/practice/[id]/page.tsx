import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DrillGame } from "@/components/lab/practice/DrillGame";
import { IncidentGame } from "@/components/lab/practice/IncidentGame";
import { QuizGame } from "@/components/lab/practice/QuizGame";
import type { StepLinks } from "@/components/lab/practice/shared";
import { SpotGame } from "@/components/lab/practice/SpotGame";
import { exercises, moduleOf, stepLink } from "@/lib/lab/catalog";
import type { Exercise } from "@/lib/lab/types";
import { readingFor } from "@/lib/reading";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return exercises.map((e) => ({ id: e.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const exercise = exercises.find((e) => e.id === id);
  return exercise ? { title: `${exercise.title} in the Lab`, description: exercise.blurb } : {};
}

function linksFor(exercise: Exercise): StepLinks {
  const refs = exercise.kind === "quiz" ? exercise.questions.map((q) => q.see) : exercise.kind === "spot" ? [exercise.see, ...Object.values(exercise.targets).map((t) => t.see)] : [exercise.see];
  return Object.fromEntries(refs.map((ref) => [ref, stepLink(ref)]));
}

export default async function ExercisePage({ params }: Props) {
  const { id } = await params;
  const index = exercises.findIndex((e) => e.id === id);
  if (index === -1) notFound();
  const exercise = exercises[index];
  const after = exercises[index + 1];
  const shared = { links: linksFor(exercise), next: after && { id: after.id, title: after.title }, accent: moduleOf(exercise.lesson).accent };

  switch (exercise.kind) {
    case "incident":
      return <IncidentGame exercise={exercise} reading={readingFor(`lab/practice/${id}`)} {...shared} />;
    case "spot":
      return <SpotGame exercise={exercise} {...shared} />;
    case "drill":
      return <DrillGame id={exercise.id} {...shared} />;
    case "quiz":
      return <QuizGame exercise={exercise} {...shared} />;
  }
}
