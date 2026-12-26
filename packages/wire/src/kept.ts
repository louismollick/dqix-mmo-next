/** Things kept up to a total size; the one that wasn't needed for the longest goes first. */
export class Kept<Name, Thing> {
  readonly #things = new Map<Name, Thing>();
  #size = 0;

  constructor(
    private readonly most: number,
    private readonly sizeOf: (thing: Thing) => number = () => 1,
    private readonly drop?: (thing: Thing) => void,
  ) {}

  get(name: Name, make: () => Thing): Thing {
    let thing = this.#things.get(name);
    if (thing) this.#things.delete(name);
    else {
      thing = make();
      this.#size += this.sizeOf(thing);
    }
    this.#things.set(name, thing);
    for (const [old, its] of this.#things) {
      if (this.#size <= this.most || old === name) break;
      this.#things.delete(old);
      this.#size -= this.sizeOf(its);
      this.drop?.(its);
    }
    return thing;
  }
}
