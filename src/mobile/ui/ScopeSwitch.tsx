import { setMoneyScope, useMoneyScope } from "../../hooks/useMoneyScope";
import { Segmented } from "./Segmented";

interface ScopeSwitchProps {
  /** Наприклад, зняти фільтр за рахунками, яких у новому наборі немає. */
  onSwitch?: () => void;
}

/** «Сімʼя / Моє». Не показується дитині й тому, хто в родині один. */
export function ScopeSwitch({ onSwitch }: ScopeSwitchProps) {
  const { canSwitch, scope } = useMoneyScope();
  if (!canSwitch) return null;
  return (
    <div data-toolbar="" style={{ flexShrink: 0 }}>
      <Segmented
        label="Чиї гроші показувати"
        value={scope}
        onChange={(value) => {
          if (value === scope) return;
          setMoneyScope(value);
          onSwitch?.();
        }}
        options={[
          { value: "family", label: "Сімʼя" },
          { value: "mine", label: "Моє" },
        ]}
      />
    </div>
  );
}
