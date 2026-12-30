/** A request the desk turns down, with a sentence the reader can act on. */
export class Refusal extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
