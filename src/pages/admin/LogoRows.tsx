import { useRef, type ChangeEvent, type ReactNode } from "react";
import toast from "react-hot-toast";

import { QuietButton } from "../../desktop/QuietButton";
import { Meta, Row } from "../../mobile/ui/Group";
import { LOGO_ACCEPT, logoErrorText, readLogo } from "../../utils/logoFile";

// Вибір логотипа у формах банку й місця інвестицій.

const MAX_BYTES = 100 * 1024;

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
    readLogo(file, MAX_BYTES).then(onChange, (error) => toast.error(logoErrorText(error)));
  };
  return (
    <>
      <Row onClick={() => input.current?.click()} leading={preview} title="Логотип" trailing={<Meta>{logo || builtIn ? "Замінити" : "Завантажити"}</Meta>} />
      {logo && <Row title={builtIn ? "Свій логотип" : "Обраний логотип"} trailing={<QuietButton onClick={() => onChange("")}>{builtIn ? "Повернути початковий" : "Прибрати"}</QuietButton>} />}
      <input ref={input} type="file" accept={LOGO_ACCEPT} aria-label="Файл логотипа" hidden onChange={pick} />
    </>
  );
}
