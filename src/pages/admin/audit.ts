import { isSameDay, subDays } from "date-fns";

import { plural } from "../../mobile/plural";
import type { AuditLog } from "../../services/apiAdminUsers";
import { DATA_KINDS } from "./dataKinds";

// Журнал словами: сервер зберігає коди подій і JSON з подробицями.

const ACTIONS: Record<string, string> = {
  register: "Новий акаунт",
  sign_in: "Вхід",
  sign_in_failed: "Невдалий вхід",
  two_factor_on: "Увімкнено вхід із кодом",
  two_factor_off: "Вимкнено вхід із кодом",
  passkey_on: "Увімкнено вхід із Face ID",
  passkey_off: "Вимкнено вхід із Face ID",
  add_member: "Додано в сімʼю",
  remove_member: "Вилучено із сімʼї",
  join_family: "Приєднання до сімʼї",
  leave_family: "Вихід із сімʼї",
  password_reset: "Новий пароль за посиланням",
  password_link: "Створено посилання на новий пароль",
  delete_account: "Людина видаляє акаунт",
  keep_account: "Передумано видаляти акаунт",
  block_user: "Акаунт заблоковано",
  unblock_user: "Акаунт розблоковано",
  force_logout: "Сеанси завершено",
  grant_admin: "Надано доступ до адмін-панелі",
  revoke_admin: "Забрано доступ до адмін-панелі",
  purge_data: "Дані стерто назавжди",
  create_category: "Додано категорію",
  update_category: "Змінено категорію",
  archive_category: "Категорію прибрано в архів",
  restore_category: "Категорію повернуто з архіву",
  create_counterparty_category: "Додано групу контрагентів",
  update_counterparty_category: "Змінено групу контрагентів",
  archive_counterparty_category: "Групу контрагентів прибрано в архів",
  restore_counterparty_category: "Групу контрагентів повернуто з архіву",
  create_counterparty: "Додано контрагента",
  update_counterparty: "Змінено контрагента",
  archive_counterparty: "Контрагента прибрано в архів",
  restore_counterparty: "Контрагента повернуто з архіву",
  add_counterparty_names: "Додано назви контрагента, як пише банк",
  delete_counterparty_name: "Прибрано назву контрагента, як пише банк",
  create_bank: "Додано банк",
  update_bank: "Змінено банк",
  archive_bank: "Банк прибрано в архів",
  restore_bank: "Банк повернуто з архіву",
  create_invest_place: "Додано місце інвестицій",
  update_invest_place: "Змінено місце інвестицій",
  archive_invest_place: "Місце інвестицій прибрано в архів",
  restore_invest_place: "Місце інвестицій повернуто з архіву",
  // Так ці дії записувались до оновлення.
  toggle_block: "Змінено блокування акаунта",
  update_role: "Змінено доступ до адмін-панелі",
};

export const TYPE_NAMES: Record<string, string> = {
  expense: "Витрати",
  income: "Доходи",
  shop: "Магазини",
  person: "Люди",
  other: "Інше",
};

function changesOf(log: AuditLog): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(log.changes || "{}");
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function auditTitle(log: AuditLog) {
  if (log.action === "toggle_maintenance") {
    return changesOf(log).enabled ? "Застосунок закрито на технічні роботи" : "Застосунок знову відкрито для всіх";
  }
  const attempts = Number(changesOf(log).attempts ?? 0);
  if (log.action === "sign_in_failed" && attempts > 1) {
    return `Невдалий вхід, ${attempts} ${plural(attempts, "спроба", "спроби", "спроб")}`;
  }
  return ACTIONS[log.action] ?? log.action;
}

const text = (value: unknown) => (typeof value === "string" ? value : "");
/** Людина сама це зробила (увійшла, зареєструвалась), а не хтось із нею. */
const ownAction = (log: AuditLog) => log.entity_type === "user" && log.entity_id === log.admin_id;

/** З ким або з чим це сталося; для дій адміна — ще й хто. */
export function auditSubject(log: AuditLog) {
  const changes = changesOf(log);
  const by = log.admin?.name || log.admin?.email;
  if (log.action === "sign_in_failed") return [text(changes.email), text(changes.device)].filter(Boolean).join(" · ");
  const subject = log.entity_name || text(changes.name) || text(changes.email);
  if (ownAction(log)) return [subject || by, text(changes.family) || text(changes.device)].filter(Boolean).join(" · ");
  return [subject, by && (subject ? `адмін: ${by}` : by)].filter(Boolean).join(" · ");
}

/** Що варто помітити: невдалі входи, блокування, доступ до панелі. */
export const isAlarming = (log: AuditLog) =>
  ["sign_in_failed", "block_user", "grant_admin", "purge_data"].includes(log.action) ||
  (log.action === "toggle_maintenance" && !!changesOf(log).enabled);

const FIELDS: Record<string, string> = {
  email: "Email",
  family: "Сімʼя",
  device: "Пристрій",
  attempts: "Спроб",
  name: "Назва",
  kind: "Що саме",
  deleted_only: "Лише видалене",
  removed: "Записів",
  type: "Тип",
  icon: "Іконка",
  color: "Колір",
  logo: "Логотип",
  is_platform_admin: "Доступ до панелі",
};

/** Що саме записали: лише заповнені поля, зрозумілі людині. */
export function auditFields(log: AuditLog): { label: string; value: string }[] {
  const changes = changesOf(log);
  return Object.entries(FIELDS).flatMap(([key, label]) => {
    const value = changes[key];
    if (value === undefined || value === null || value === "") return [];
    if (typeof value === "boolean") return [{ label, value: value ? "Так" : "Ні" }];
    if (key === "kind" && log.action === "purge_data") return [{ label, value: DATA_KINDS[String(value)]?.title ?? String(value) }];
    if (key === "logo" && value === "svg") return [{ label, value: "Свій SVG" }];
    return [{ label, value: key === "type" ? (TYPE_NAMES[String(value)] ?? String(value)) : String(value) }];
  });
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" });

export function dayTitle(date: Date) {
  const now = new Date();
  if (isSameDay(date, now)) return "Сьогодні";
  if (isSameDay(date, subDays(now, 1))) return "Вчора";
  return date.toLocaleDateString("uk-UA", {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}

export const auditTime = timeOf;
export const auditMoment = (iso: string) => `${dayTitle(new Date(iso))}, ${timeOf(iso)}`;

/** Події одного дня разом, найновіші зверху. */
export function byDay(logs: AuditLog[]): { title: string; logs: AuditLog[] }[] {
  const days: { title: string; logs: AuditLog[] }[] = [];
  for (const log of logs) {
    const title = dayTitle(new Date(log.created_at));
    if (days.at(-1)?.title === title) days.at(-1)!.logs.push(log);
    else days.push({ title, logs: [log] });
  }
  return days;
}
