import type { Blueprint, Exercise, LabModule, Lesson, Sheet } from "../types";
import { drills } from "./drills";
import { assistant } from "./blueprints/assistant";
import { chatApp } from "./blueprints/chat-app";
import { foodDelivery } from "./blueprints/food-delivery";
import { photos } from "./blueprints/photos";
import { shop } from "./blueprints/shop";
import { video } from "./blueprints/video";
import { backlog } from "./incidents/backlog";
import { chargedTwice } from "./incidents/charged-twice";
import { emptyBaskets } from "./incidents/empty-baskets";
import { fridayRelease } from "./incidents/friday-release";
import { lostOrders } from "./incidents/lost-orders";
import { slowNeighbour } from "./incidents/slow-neighbour";
import { slowerEveryWeek } from "./incidents/slower-every-week";
import { vanishedEdit } from "./incidents/the-edit-that-vanished";
import { aRequest } from "./lessons/a-request";
import { apiStyles } from "./lessons/api-styles";
import { authentication } from "./lessons/authentication";
import { authorization } from "./lessons/authorization";
import { availability } from "./lessons/availability";
import { caching } from "./lessons/caching";
import { cdn } from "./lessons/cdn";
import { chat } from "./lessons/chat";
import { choosingADatabase } from "./lessons/choosing-a-database";
import { consensus } from "./lessons/consensus";
import { consistentHashing } from "./lessons/consistent-hashing";
import { deploys } from "./lessons/deploys";
import { encryption } from "./lessons/encryption";
import { estimation } from "./lessons/estimation";
import { eventLogs } from "./lessons/event-logs";
import { failover } from "./lessons/failover";
import { idempotency } from "./lessons/idempotency";
import { indexes } from "./lessons/indexes";
import { latency } from "./lessons/latency";
import { loadBalancing } from "./lessons/load-balancing";
import { nearby } from "./lessons/nearby";
import { newsFeed } from "./lessons/news-feed";
import { objectStorage } from "./lessons/object-storage";
import { observability } from "./lessons/observability";
import { payments } from "./lessons/payments";
import { queues } from "./lessons/queues";
import { quorums } from "./lessons/quorums";
import { rateLimiting } from "./lessons/rate-limiting";
import { realtime } from "./lessons/realtime";
import { replication } from "./lessons/replication";
import { retries } from "./lessons/retries";
import { sagas } from "./lessons/sagas";
import { scaling } from "./lessons/scaling";
import { serviceDiscovery } from "./lessons/service-discovery";
import { services } from "./lessons/services";
import { sharding } from "./lessons/sharding";
import { stateless } from "./lessons/stateless";
import { storageEngines } from "./lessons/storage-engines";
import { streamProcessing } from "./lessons/stream-processing";
import { transactions } from "./lessons/transactions";
import { uniqueIds } from "./lessons/unique-ids";
import { urlShortener } from "./lessons/url-shortener";
import { casesQuiz } from "./quizzes/cases";
import { groundworkQuiz } from "./quizzes/groundwork";
import { growingQuiz } from "./quizzes/growing";
import { guardingQuiz } from "./quizzes/guarding";
import { splittingQuiz } from "./quizzes/splitting";
import { storingQuiz } from "./quizzes/storing";
import { survivingQuiz } from "./quizzes/surviving";
import { talkingQuiz } from "./quizzes/talking";
import { casesSheet } from "./sheets/cases";
import { choosingSheet } from "./sheets/choosing";
import { failuresSheet } from "./sheets/failures";
import { groundworkSheet } from "./sheets/groundwork";
import { growingSheet } from "./sheets/growing";
import { guardingSheet } from "./sheets/guarding";
import { interviewSheet } from "./sheets/interview";
import { numbersSheet } from "./sheets/numbers";
import { splittingSheet } from "./sheets/splitting";
import { storingSheet } from "./sheets/storing";
import { survivingSheet } from "./sheets/surviving";
import { talkingSheet } from "./sheets/talking";
import { openDoors } from "./spots/open-doors";
import { slowCheckout } from "./spots/slow-checkout";
import { tenTimes } from "./spots/ten-times";
import { ticketNight } from "./spots/ticket-night";

/** The order here is the order on the site. */
export const modules: LabModule[] = [
  {
    id: "groundwork",
    title: "Groundwork",
    about: "What happens to one request, how long it takes, and how to size things with a pencil.",
    accent: "#e8552b",
    lessons: [aRequest, latency, estimation, availability],
  },
  {
    id: "growing",
    title: "Growing",
    about: "From one machine to many, and what breaks on the way.",
    accent: "#2443d6",
    lessons: [scaling, loadBalancing, stateless, caching, cdn],
  },
  {
    id: "storing",
    title: "Storing",
    about: "Where the data lives, how it is found again, and how it survives.",
    accent: "#7d1f3f",
    lessons: [choosingADatabase, indexes, storageEngines, replication, sharding, consistentHashing, quorums, transactions, objectStorage, uniqueIds],
  },
  {
    id: "talking",
    title: "Talking",
    about: "How the parts of a system reach each other, now or later.",
    accent: "#6a4fc4",
    lessons: [apiStyles, queues, eventLogs, realtime],
  },
  {
    id: "surviving",
    title: "Surviving",
    about: "Machines stop, networks drop things, and the site stays up.",
    accent: "#1f7a52",
    lessons: [failover, consensus, retries, idempotency, rateLimiting, observability],
  },
  {
    id: "splitting",
    title: "Splitting up",
    about: "One program becomes several, with everything that follows.",
    accent: "#f1b52b",
    lessons: [services, serviceDiscovery, sagas, streamProcessing],
  },
  {
    id: "guarding",
    title: "Guarding and shipping",
    about: "Who gets in, what they may see, and how to change it safely.",
    accent: "#0f5f6e",
    lessons: [authentication, authorization, encryption, deploys],
  },
  {
    id: "cases",
    title: "Case studies",
    about: "Whole systems, built from everything before.",
    accent: "#b8261d",
    lessons: [urlShortener, newsFeed, chat, nearby, payments],
  },
];

/** Drills hold functions, so the page that plays them imports `drills` itself. */
export const exercises: Exercise[] = [
  emptyBaskets, slowerEveryWeek, vanishedEdit, backlog, slowNeighbour, chargedTwice, fridayRelease, lostOrders,
  ticketNight, tenTimes, slowCheckout, openDoors,
  ...drills,
  groundworkQuiz, growingQuiz, storingQuiz, talkingQuiz, survivingQuiz, splittingQuiz, guardingQuiz, casesQuiz,
];

export const blueprints: Blueprint[] = [shop, photos, chatApp, foodDelivery, video, assistant];

export const sheets: Sheet[] = [
  groundworkSheet, growingSheet, storingSheet, talkingSheet, survivingSheet, splittingSheet, guardingSheet, casesSheet, numbersSheet, choosingSheet, failuresSheet, interviewSheet,
];

export const lessons: Lesson[] = modules.flatMap((m) => m.lessons);
