import type { ReactNode } from "react";
import { HiOutlineArrowPath, HiOutlineBell, HiOutlineBolt, HiOutlineBookOpen, HiOutlineCheckBadge, HiOutlineCreditCard, HiOutlineShieldCheck, HiOutlineWrenchScrewdriver } from "react-icons/hi2";

import type { ReminderKind, ReminderRepeat } from "../../../services/apiReminders";

// Спільне для екрана нагадувань і блоку «Потребує уваги».

export const REMINDER_ICONS: Record<ReminderKind, ReactNode> = {
  custom: <HiOutlineBell size={20} />,
  payment: <HiOutlineArrowPath size={20} />,
  credit: <HiOutlineCreditCard size={20} />,
  warranty: <HiOutlineCheckBadge size={20} />,
  insurance: <HiOutlineShieldCheck size={20} />,
  service: <HiOutlineWrenchScrewdriver size={20} />,
  utility: <HiOutlineBolt size={20} />,
  book: <HiOutlineBookOpen size={20} />,
};

export const REPEATS: { value: ReminderRepeat; label: string }[] = [
  { value: "", label: "Ніколи" },
  { value: "month", label: "Щомісяця" },
  { value: "quarter", label: "Щокварталу" },
  { value: "year", label: "Щороку" },
];

export const LEADS: { value: number; label: string }[] = [
  { value: 0, label: "У той самий день" },
  { value: 1, label: "За день" },
  { value: 3, label: "За 3 дні" },
  { value: 7, label: "За тиждень" },
  { value: 14, label: "За 2 тижні" },
  { value: 30, label: "За місяць" },
];

export const repeatLabel = (repeat?: string) => REPEATS.find((r) => r.value === repeat)?.label ?? "Ніколи";
export const leadLabel = (days: number) => LEADS.find((l) => l.value === days)?.label ?? `За ${days} днів`;
