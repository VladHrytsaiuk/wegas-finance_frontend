import { addPushDeviceApi, removePushDeviceApi } from "../services/apiPush";
import { deviceName, isApplePhone, isInstalled } from "./device";

// Підписка цього пристрою на сповіщення.

export type PushSupport = "ready" | "install" | "denied" | "unsupported";

export function pushSupport(): PushSupport {
  // iPhone дає сповіщення лише застосунку з головного екрана.
  if (isApplePhone() && !isInstalled()) return "install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return Notification.permission === "denied" ? "denied" : "ready";
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager?.getSubscription()) ?? null;
}

const keyBytes = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=")), (c) => c.charCodeAt(0));

const keyText = (key: ArrayBuffer | null) =>
  btoa(String.fromCharCode(...new Uint8Array(key ?? new ArrayBuffer(0)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const sameKey = (subscription: PushSubscription, publicKey: string) => keyText(subscription.options.applicationServerKey) === publicKey.replace(/=+$/, "");

/** Питає дозвіл (лише з дотику людини) і підписує пристрій. null — людина відмовила. */
export async function subscribePush(publicKey: string): Promise<string | null> {
  if ((await Notification.requestPermission()) !== "granted") return null;
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  // Ключ сервера змінився: стара підписка йому вже не підійде.
  if (subscription && !sameKey(subscription, publicKey)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  await addPushDeviceApi({
    endpoint: subscription.endpoint,
    p256dh: keyText(subscription.getKey("p256dh")),
    auth: keyText(subscription.getKey("auth")),
    name: deviceName(),
  });
  return subscription.endpoint;
}

export async function unsubscribePush(token?: string) {
  const subscription = await currentSubscription();
  if (!subscription) return;
  // Спершу пристрій: навіть без звʼязку із сервером сповіщення мають припинитися.
  await subscription.unsubscribe();
  await removePushDeviceApi({ endpoint: subscription.endpoint }, token);
}
