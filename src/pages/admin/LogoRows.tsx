import { useRef, type ChangeEvent, type ReactNode } from "react";
import toast from "react-hot-toast";

import { QuietButton } from "../../desktop/QuietButton";
import { Meta, Row } from "../../mobile/ui/Group";

// Вибір логотипа у формах банку й місця інвестицій.

const MAX_BYTES = 100 * 1024;
const TYPES = ["image/svg+xml", "image/png", "image/jpeg", "image/webp"];

export const LOGO_NOTE = "SVG, PNG, JPG або WEBP до 100 КБ, краще квадратний.";

interface LogoRowsProps {
  /** Завантажений логотип (data URL) або порожньо. */
  logo: string;
  /** Що видно зараз: завантажений, вбудований або звичайна іконка. */
  preview: ReactNode;
  /** Логотип уже видно, хоч його й не завантажували. */
  builtIn?: boolean;
  onChange: (logo: string) => void;
}

export function LogoRows({ logo, preview, builtIn, onChange }: LogoRowsProps) {
  const input = useRef<HTMLInputElement>(null);
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!TYPES.includes(file.type)) return void toast.error("Лише SVG, PNG, JPG або WEBP");
    if (file.size > MAX_BYTES) return void toast.error("Логотип завеликий (до 100 КБ)");
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  };
  return (
    <>
      <Row onClick={() => input.current?.click()} leading={preview} title="Логотип" trailing={<Meta>{logo || builtIn ? "Замінити" : "Завантажити"}</Meta>} />
      {logo && <Row title={builtIn ? "Свій логотип" : "Обраний логотип"} trailing={<QuietButton onClick={() => onChange("")}>{builtIn ? "Повернути початковий" : "Прибрати"}</QuietButton>} />}
      <input ref={input} type="file" accept=".svg,.png,.jpg,.jpeg,.webp" aria-label="Файл логотипа" hidden onChange={pick} />
    </>
  );
}
