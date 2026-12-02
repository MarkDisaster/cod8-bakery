/** Omit that keeps a union a union, e.g. the input attributes discriminated by `type`. */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
