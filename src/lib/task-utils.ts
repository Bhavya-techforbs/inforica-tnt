export function getTaskStatusRank(status?: string | null): number {
  if (!status) return 99;
  const s = status.toLowerCase().replace(/[-_\s]+/g, " ").trim();
  if (s === "in progress") return 1;
  if (s === "not started") return 2;
  if (s === "on hold") return 3;
  if (s === "completed") return 4;
  return 99;
}

export function compareTasksByDefault(
  a: { id: number; status?: string | null },
  b: { id: number; status?: string | null }
): number {
  const rankA = getTaskStatusRank(a.status);
  const rankB = getTaskStatusRank(b.status);
  if (rankA !== rankB) {
    return rankA - rankB;
  }
  return b.id - a.id;
}
