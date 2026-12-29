/** Turn order: Carlos goes on January 2nd, Daniel on the 3rd, Miguel on the 4th, and so on. */
export const PLAYERS = ["Carlos", "Daniel", "Miguel"] as const;

export type Player = (typeof PLAYERS)[number];
