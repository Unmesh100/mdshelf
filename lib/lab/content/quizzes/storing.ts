import type { Quiz } from "../../types";

export const storingQuiz: Quiz = {
  id: "quiz-storing",
  kind: "quiz",
  title: "Storing: where, and how safely?",
  blurb: "Six questions about data that has to be found again, from odd fields to a save that wipes out another.",
  level: "intermediate",
  minutes: 4,
  lesson: "unique-ids",
  questions: [
    {
      q: "A gym runs on one relational database. Now each class needs a few odd fields of its own: mat colour, water depth, a waiver. What do you try first?",
      options: ["A document database beside the relational one", "A JSON column in the classes table", "One column for every field that may come up", "Moving the whole app to a document database"],
      answer: 1,
      why: "A JSON column holds varied details in the database you already run. A second store brings its own backups and upgrades, and no transaction covers both.",
      see: "choosing-a-database/10",
    },
    {
      q: "A library has one index on `branch, due_date`. Which question gets little help from it?",
      options: ["All loans at the Northside branch", "Northside’s loans due this week", "Loans due this week, in all branches", "Northside’s loans, soonest due first"],
      answer: 2,
      why: "The index is sorted by branch first, so this week’s loans are scattered through every branch’s stretch. The other three name the branch and read one unbroken piece.",
      see: "indexes/7",
    },
    {
      q: "One of a forum’s replicas is running four seconds behind. Who is most likely to complain?",
      options: ["Someone who posted a reply and reloaded", "Someone reading last month’s threads", "Everybody, because pages take four seconds longer", "Nobody, because the primary is up to date"],
      answer: 0,
      why: "Lag makes answers old, and it doesn’t make them slow, so only people who know what should be there notice. Send their reads to the primary for a few seconds after they write.",
      see: "replication/4",
    },
    {
      q: "A timetable app for 5,000 schools is sharded by `school_id`. Teachers look at their own school all day, and once a month head office counts every pupil. Is that a good key?",
      options: ["No, the monthly count has to ask every shard", "No, a hash puts neighbouring ids on different shards", "Yes, every question now stays on one shard", "Yes, the question asked all day names it"],
      answer: 3,
      why: "A shard key is chosen for the queries you run most. One count a month may visit every shard. A key that suited the count would send each teacher’s page everywhere instead.",
      see: "sharding/3",
    },
    {
      q: "A photo caption is stored on five machines, and a save waits for two of them. How many must a read ask to be sure of meeting the latest save?",
      options: ["Two", "Three", "Four", "Five"],
      answer: 2,
      why: "Any two and any four of the five share at least one machine, because 2 + 4 is more than 5. Three is a majority and sounds safe, but those may be exactly the three that missed the save.",
      see: "quorums/3",
    },
    {
      q: "Two archivists open the same record, edit it for five minutes, and save. How do you keep the second save from wiping out the first?",
      options: ["Lock the row from the moment the form opens", "Accept a save only if the version is unchanged", "Wrap each save in its own transaction", "Keep the save with the later clock time"],
      answer: 1,
      why: "The second save finds a newer version, changes nothing, and the archivist can be shown both. A transaction makes the save complete but knows nothing about the older text the form started from. A lock would last as long as somebody’s lunch.",
      see: "transactions/8",
    },
  ],
};
