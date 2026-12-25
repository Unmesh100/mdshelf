"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

const loading = () => <div className="aspect-[4/3] w-full rounded-xl bg-surface" aria-hidden />;
/** Figures are drawn in the browser only, and each group is fetched when a lesson needs it. */
const from = <M,>(load: () => Promise<M>, pick: (m: M) => ComponentType) => dynamic(() => load().then(pick), { ssr: false, loading });

const algebra = () => import("./algebra");
const calculus = () => import("./calculus");
const chance = () => import("./chance");
const statistics = () => import("./statistics");
const information = () => import("./information");
const optimising = () => import("./optimising");
const graphs = () => import("./graphs");
const inside = () => import("./inside");

const FIGURES: Record<string, ComponentType> = {
  "dot-product": from(algebra, (m) => m.DotProduct),
  "matrix-grid": from(algebra, (m) => m.MatrixGrid),
  "eigen-arrows": from(algebra, (m) => m.EigenArrows),
  "closest-line": from(algebra, (m) => m.ClosestLine),
  "longest-shadow": from(algebra, (m) => m.LongestShadow),
  "layers-picture": from(algebra, (m) => m.LayersPicture),
  "slope-at-point": from(calculus, (m) => m.SlopeAtPoint),
  "way-down": from(calculus, (m) => m.WayDown),
  "blame-graph": from(calculus, (m) => m.BlameGraph),
  "copy-the-curve": from(calculus, (m) => m.CopyTheCurve),
  "thousand-people": from(chance, (m) => m.ThousandPeople),
  "four-shapes": from(chance, (m) => m.FourShapes),
  "averages-pile-up": from(chance, (m) => m.AveragesPileUp),
  "weather-hops": from(chance, (m) => m.WeatherHops),
  "forever-inside": from(statistics, (m) => m.ForeverInside),
  "two-mistakes": from(statistics, (m) => m.TwoMistakes),
  "peeking-cost": from(statistics, (m) => m.PeekingCost),
  "likely-story": from(statistics, (m) => m.LikelyStory),
  "surprise-bars": from(information, (m) => m.SurpriseBars),
  "wrong-map": from(information, (m) => m.WrongMap),
  "best-question": from(information, (m) => m.BestQuestion),
  "step-size": from(optimising, (m) => m.StepSize),
  "three-ways": from(optimising, (m) => m.ThreeWays),
  "hold-back": from(optimising, (m) => m.HoldBack),
  "pass-it-on": from(graphs, (m) => m.PassItOn),
  "wandering-reader": from(graphs, (m) => m.WanderingReader),
  "token-pieces": from(inside, (m) => m.TokenPieces),
  "looking-back": from(inside, (m) => m.LookingBack),
  "turning-dials": from(inside, (m) => m.TurningDials),
  "keep-the-keys": from(inside, (m) => m.KeepTheKeys),
  "choosing-words": from(inside, (m) => m.ChoosingWords),
  "fewer-steps": from(inside, (m) => m.FewerSteps),
  "patch-to-scale": from(inside, (m) => m.PatchToScale),
  "send-to-experts": from(inside, (m) => m.SendToExperts),
  "draft-and-check": from(inside, (m) => m.DraftAndCheck),
  "prefer-this-one": from(inside, (m) => m.PreferThisOne),
  "full-seats": from(inside, (m) => m.FullSeats),
};

export function Figure({ id }: { id: string }) {
  const Drawn = FIGURES[id];
  if (!Drawn) throw new Error(`There is no figure called "${id}"`);
  return <Drawn />;
}
