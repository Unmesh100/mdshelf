/**
 * Papers rebuilt from their parts. Each track is a list of Bench problems in
 * the order the paper needs them. The descriptions are ours; the papers
 * themselves are linked, not quoted.
 */
import { typeset } from "@/lib/typography";
import { getBenchProblem, type BenchProblem } from "./content";

type Written = {
  id: string;
  title: string;
  papers: { title: string; by: string; year: number; url: string }[];
  /** One sentence for lists. */
  summary: string;
  /** Markdown: the problem it solved and the idea, before the building starts. */
  idea: string;
  steps: { problem: string; why: string }[];
  /** Markdown: how the real thing differs, and what came after. */
  after: string;
};

export type Paper = Omit<Written, "steps"> & { steps: { problem: BenchProblem; why: string }[] };

const written: Written[] = [
  {
    id: "transformer",
    title: "The transformer",
    papers: [{ title: "Attention Is All You Need", by: "Vaswani and others", year: 2017, url: "https://arxiv.org/abs/1706.03762" }],
    summary: "Replace reading word by word with every word looking at every other.",
    idea: `Translation systems used to read a sentence one word at a time, carrying a memory along. Two things went wrong. Details from early in a long sentence faded, and the work could not be spread over a graphics card, because each step waited for the one before.

This paper dropped the memory. Every word looks directly at every other word and takes what it needs. The price is that all the pairs have to be compared, and that word order has to be put back by hand.

You will build the pieces from the outside in: a sense of place, one act of looking, several at once, the scaling that keeps it stable, the whole block, and the learning rate plan that made it train.`,
    steps: [
      { problem: "where-in-the-line", why: "Attention cannot tell the first word from the last, so each place gets a pattern of its own." },
      { problem: "who-to-listen-to", why: "The heart of it: match a query against keys, and take a weighted average of values." },
      { problem: "several-listeners", why: "Split the width into heads, so different kinds of looking can happen side by side." },
      { problem: "even-out-each-token", why: "Keep each word's numbers in a steady range, whatever the rest of the batch does." },
      { problem: "one-whole-block", why: "Join attention, a small network and two shortcuts into the block that is stacked." },
      { problem: "warm-up-then-rest", why: "The first steps are the dangerous ones, so the learning rate climbs before it falls." },
    ],
    after: `The original has two stacks, one that reads the source sentence and one that writes the translation, with attention between them. Today's language models keep only the writing half.

Your block normalises *before* each part, which later work found easier to train than the original's order. Modern models also swap the added sine patterns for [rotated queries and keys](/bench/problems/turn-by-position/), and share [keys between heads](/bench/problems/share-the-keys/) to save memory.

What has not changed in all that time is the middle: \`softmax(QKᵀ / √d) V\`.`,
  },
  {
    id: "residual-networks",
    title: "Residual networks",
    papers: [{ title: "Deep Residual Learning for Image Recognition", by: "He, Zhang, Ren and Sun", year: 2015, url: "https://arxiv.org/abs/1512.03385" }],
    summary: "Give every layer a way to do nothing, and depth stops hurting.",
    idea: `Deeper image networks should be at least as good as shallow ones, since the extra layers could simply copy their input. In practice they were worse, even on the pictures they had trained on. So the trouble was not overfitting. The layers could not *find* the copy.

The fix is one addition. Let the layers work out a change, and add it to the input they were given. Doing nothing is now the easy answer, and a network with over a hundred layers trains like one with twenty.

You will write the convolution, the normalisation that sits after it, the block itself and the loss at the end.`,
    steps: [
      { problem: "sliding-stamp", why: "The layer that image models are made of: one small stamp, used everywhere." },
      { problem: "same-footing", why: "Follows every convolution in the paper, and behaves differently in training and in use." },
      { problem: "shortcut-home", why: "The idea itself, including the case where the shapes change on the way." },
      { problem: "price-of-being-wrong", why: "The loss that turns a row of scores into something to learn from." },
    ],
    after: `The deeper versions squeeze each block through a narrow middle: a 1 by 1 convolution shrinks the channels, a 3 by 3 works on fewer of them, and another 1 by 1 widens them again. That makes three layers cheaper than two wide ones.

The paper adds the shortcut and *then* applies ReLU, as you did. A follow-up by the same authors moved everything off the shortcut, so that it runs untouched from end to end. That version is the one [transformers](/bench/papers/transformer/) borrowed.`,
  },
  {
    id: "diffusion",
    title: "Denoising diffusion",
    papers: [
      { title: "Denoising Diffusion Probabilistic Models", by: "Ho, Jain and Abbeel", year: 2020, url: "https://arxiv.org/abs/2006.11239" },
      { title: "Classifier-Free Diffusion Guidance", by: "Ho and Salimans", year: 2022, url: "https://arxiv.org/abs/2207.12598" },
    ],
    summary: "Learn to undo a little noise, then start from nothing but noise.",
    idea: `Drawing a picture in one go is hard. Cleaning up a slightly noisy one is much easier. So break the hard job into a thousand easy ones: destroy pictures a little at a time, train a network to undo a single step, and then run it from pure noise.

What makes this practical is arithmetic. Noise added in many small steps equals noise added once, so training can jump to any step, and the network only has to answer one question: *what noise was added?*

You will write the plan, the jump, one step back, and the guidance that makes pictures follow a prompt.`,
    steps: [
      { problem: "how-fast-to-fade", why: "Decide how much of the picture is left at every step." },
      { problem: "jump-to-any-moment", why: "Make a training example at any step with one line, instead of hundreds." },
      { problem: "one-step-back", why: "Turn the network's guess at the noise into a slightly cleaner picture." },
      { problem: "louder-prompt", why: "Exaggerate the effect of the prompt, and take longer strides." },
    ],
    after: `The network in the middle is left out here, because it needs hours on a graphics card. It takes a noisy picture and a step number and returns its guess at the noise, and it is trained with nothing more than the mean squared error between the guess and the truth.

Later systems do the same dance on a small *code* of the picture instead of its pixels, using an autoencoder like the one in [A Small Code with Room to Breathe](/bench/problems/stay-near-home/). A photo then takes about a fiftieth of the work. Others straighten the road from noise to picture, so that a handful of steps is enough.`,
  },
  {
    id: "word-vectors",
    title: "Word vectors",
    papers: [{ title: "Distributed Representations of Words and Phrases and their Compositionality", by: "Mikolov and others", year: 2013, url: "https://arxiv.org/abs/1310.4546" }],
    summary: "Put words on a map by guessing their neighbours.",
    idea: `A computer sees "cup" and "mug" as two unrelated labels. But they keep the same company: tea, handle, shelf. If a small model is trained to guess a word's neighbours, words with similar neighbours end up with similar vectors, and the vectors are the prize.

An honest version of that model has to score the entire vocabulary for every guess. This paper's trick was to stop asking "which word is it?" and ask "is this pair real or made up?", with a few made-up pairs for each real one.

It is the shortest track here, and the only one you could train on your own machine this afternoon.`,
    steps: [
      { problem: "neighbouring-words", why: "Collect the pairs, and thin out the words that appear beside everything." },
      { problem: "words-to-avoid", why: "One training step: pull a true pair together, push a few random ones apart." },
      { problem: "as-this-is-to-that", why: "See what the map has learned, and how not to fool yourself about it." },
    ],
    after: `Each word gets one vector here, so the bank of a river and the bank that holds your money share a point on the map. Language models solve that by giving a word a fresh vector in every sentence.

The training recipe outlived the word lists. Matching a caption to its picture, or a question to the page that answers it, is the same game of one true pair against many false ones. It is how the vectors behind [semantic search](/bench/problems/same-direction/) are made.`,
  },
  {
    id: "lora",
    title: "Low-rank adapters",
    papers: [{ title: "LoRA: Low-Rank Adaptation of Large Language Models", by: "Hu and others", year: 2021, url: "https://arxiv.org/abs/2106.09685" }],
    summary: "Teach a huge model a new habit by training a sliver of it.",
    idea: `Tuning a large model the usual way means a gradient and two running averages for every weight, which takes several times the memory of the model itself. And each tuned copy is as big as the original.

The bet in this paper is that the *change* a new task needs is simple, even though the model is not. Simple has a precise meaning here: a table that is the product of two thin ones. Freeze the model, train the thin tables, and a new skill fits in a file of a few megabytes.

You will see why thin tables can stand in for big ones, then add one to a layer, train it, and bake it in.`,
    steps: [
      { problem: "small-copy", why: "First, see how much of a table a few layers can hold." },
      { problem: "thin-patch", why: "Add the patch in the right order, so the big product is never built." },
      { problem: "train-only-the-patch", why: "Work out gradients for the patch alone, and see why one half starts at zero." },
      { problem: "bake-it-in", why: "Fold the finished patch into the layer so that it costs nothing to run." },
    ],
    after: `Which layers get a patch matters. The paper used the queries and values of attention; many people now patch the feed-forward layers too, with a rank between 8 and 64.

A popular variation stores the frozen model in [four bits](/bench/problems/fewer-bits/) and trains the patch in full precision, which puts tuning of quite large models within reach of a single consumer card. For *what* to train the patch on, see [preference tuning](/bench/problems/this-one-please/).`,
  },
  {
    id: "fast-serving",
    title: "Serving a language model fast",
    papers: [
      { title: "GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints", by: "Ainslie and others", year: 2023, url: "https://arxiv.org/abs/2305.13245" },
      { title: "Fast Inference from Transformers via Speculative Decoding", by: "Leviathan, Kalman and Matias", year: 2022, url: "https://arxiv.org/abs/2211.17192" },
    ],
    summary: "Four ideas that turn a slow model into a usable one, without changing its answers much, or at all.",
    idea: `When a model writes, it produces one token, puts it at the end of the text, and runs again. Each run uses every weight, for the sake of one token. So the processor spends most of its time waiting for memory, and that is the thing to attack.

Each step here attacks it differently: do not repeat work, keep less, make each number smaller, and get several tokens out of one run. Two of them change nothing about the output, and the other two change it a little.`,
    steps: [
      { problem: "remember-the-keys", why: "Keep the keys and values of old words, and get identical answers with far less work." },
      { problem: "share-the-keys", why: "The cache is now the biggest thing in memory, so let heads share it." },
      { problem: "fewer-bits", why: "Store weights in fewer bits, and measure what it costs." },
      { problem: "guess-ahead", why: "Let a small model guess ahead, and accept its guesses without bending the odds." },
    ],
    after: `These add up. A server commonly uses all four, along with batching that lets a new request join the others at every step instead of waiting for them all to finish.

The [serving engine project](/bench/projects/) puts the cache and that kind of batching together, and [Fast Enough and Affordable](/generative-systems/08-fast-enough-and-affordable/) covers what it does to your bill.`,
  },
];

export const papers: Paper[] = typeset(written, ["summary", "why"]).map((p) => ({
  ...p,
  steps: p.steps.map((s) => {
    const problem = getBenchProblem(s.problem);
    if (!problem) throw new Error(`Paper ${p.id} names a problem that does not exist: ${s.problem}`);
    return { problem, why: s.why };
  }),
}));

export const getPaper = (id: string) => papers.find((p) => p.id === id);
