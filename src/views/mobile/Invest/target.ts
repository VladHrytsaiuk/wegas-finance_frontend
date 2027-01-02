/** Куди веде підказка чи порада. */
export const target = (action: string) => {
  const [name, id] = action.split(":");
  const base = "/investments";
  switch (name) {
    case "payouts":
      return `${base}/payouts`;
    case "import":
      return `${base}/sources/${id}`;
    case "connections":
      return `${base}/sources`;
    case "problems":
      return `${base}/operations?problems=1`;
    case "link":
      return `${base}/operations/${id}`;
    case "operations":
      return `${base}/operations`;
    case "tax":
      return `${base}/taxes?year=${id}`;
    case "quotes":
      return `${base}/settings`;
    case "plan":
      return `${base}/plan`;
    case "goal":
      return `${base}/goals/${id}`;
    case "instrument":
      return `${base}/portfolio/${id}`;
    default:
      return `${base}/analytics`;
  }
};
