/** Число для поля вводу: з комою, як пишуть в українській («4,32», а не «4.32»). */
export const decimalInput = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : String(value).replace(".", ",");
