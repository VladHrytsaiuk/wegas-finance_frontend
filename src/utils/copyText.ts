import toast from "react-hot-toast";

export async function copyText(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
    return true;
  } catch {
    toast.error("Не вдалося скопіювати. Перепишіть з екрана.");
    return false;
  }
}
