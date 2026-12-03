/** A fresh random run seed (uint32). */
export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!
}
