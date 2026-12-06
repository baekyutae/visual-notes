const map: Record<string, string> = {
  개념: "concept", 과정: "process", 비교: "compare", 문제: "problem", 실험: "lab", 보충: "extra", 문답: "qa", 정리: "recap",
};
export function badgeClass(b: string) {
  return map[b] ?? "concept";
}
