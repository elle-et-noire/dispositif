export type Permutation = { variables: string[]; values: number[]; degree: number };

export function combinations(count: number, degree: number): number[][] {
  if (degree === 0) return [[]];
  if (degree > count) return [];
  return [
    ...combinations(count - 1, degree),
    ...combinations(count - 1, degree - 1).map((indices) => [...indices, count - 1]),
  ];
}

export const product = (values: number[], indices: number[]) =>
  indices.reduce((value, i) => value * values[i], 1);
