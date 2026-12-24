import type { Quiz } from "../../types";

export const guardingQuiz: Quiz = {
  id: "quiz-guarding",
  kind: "quiz",
  title: "Guarding and shipping, six checks",
  blurb: "A dismissed colleague, a leaked password, a lost column. Would your system have held?",
  level: "intermediate",
  minutes: 4,
  lesson: "deploys",
  questions: [
    {
      q: "Staff carry signed tokens that last eight hours. Somebody is dismissed at noon and their account is deleted. When do they lose access?",
      options: ["At once, because the account is gone", "When the token expires, up to eight hours later", "At the next click, when the signature is checked", "When they sign out or close the browser"],
      answer: 1,
      why: "Services check the signature and the expiry time, and both are still fine. Nobody asks whether the account exists. Short tokens with a refresh token you can cancel shrink the wait to minutes, and a session can be ended at once.",
      see: "authentication/6",
    },
    {
      q: "Passwords are stored with Argon2id and a salt. Accounts are still being taken over, with a single login attempt each, from thousands of addresses. What helps?",
      options: ["A longer salt and a slower hash", "Locking an account after five misses", "Encrypting the password table as well", "Refusing leaked passwords, and a second factor"],
      answer: 3,
      why: "The attacker brings these passwords from another site’s leak, so your storage never comes into it. One attempt per account also stays below any lockout.",
      see: "authentication/8",
    },
    {
      q: "A clinic’s report links now contain long random ids. A colleague wants to drop the check that a report belongs to the patient who opens it. What do you say?",
      options: ["Fine, nobody can guess an id like that", "Fine for reading, as long as deleting is checked", "No, because links get forwarded and logged", "No, but a check for being logged in is enough"],
      answer: 2,
      why: "A random id stops guessing and does nothing about a link in an email or a log file. Being logged in only says who is asking. Whose report it is has to be part of the question.",
      see: "authorization/2",
    },
    {
      q: "Your cloud encrypts every disk. An intruder gets into the running web server. What does the disk encryption do for you?",
      options: ["Nothing, a running system reads its disks in the clear", "It hides the data until they find the disk’s key", "It protects older records, though not new ones", "It slows them down, since each file must be opened"],
      answer: 0,
      why: "Disk encryption covers a disk that is lost, sold or thrown away. Against someone inside the running server you need access checks, narrow rights, and keys that live somewhere else.",
      see: "encryption/6",
    },
    {
      q: "Version 9 writes phone numbers to a new column and no longer fills the old one, which is still there. After an hour you go back to version 8. What goes wrong?",
      options: ["Nothing, since the old column still exists", "Numbers saved in the last hour seem to be missing", "Version 8 won’t start with a column it doesn’t know", "The new column has to be dropped before you can go back"],
      answer: 1,
      why: "Version 8 reads the old column, and nobody has filled it for an hour. Expand and contract writes to both columns for as long as you may want to go back.",
      see: "deploys/9",
    },
    {
      q: "Ten minutes after a release, failed payments have gone from 0.5% to 3%. The change looks harmless. What comes first?",
      options: ["Finding the faulty line in the new code", "Waiting an hour, in case it is chance", "Going back to the last good version", "Shipping a quick fix on top of it"],
      answer: 2,
      why: "Every minute on the new version costs sales, and the cause can be found just as well afterwards. If going back changes nothing, you have learned that cheaply too.",
      see: "deploys/10",
    },
  ],
};
