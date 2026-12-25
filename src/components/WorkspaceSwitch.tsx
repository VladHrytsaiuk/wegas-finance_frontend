import { useNavigate } from "react-router-dom";
import { HiOutlineArrowTrendingUp, HiOutlineBanknotes } from "react-icons/hi2";

import { useWorkspace, WORKSPACE_HOME, type WorkspaceMode } from "../context/WorkspaceContext";
import { useUserRole } from "../hooks/useUserRole";
import { Item } from "../desktop/menuItem";
import { Segmented } from "../mobile/ui/Segmented";

// Два простори одного застосунку: щоденний бюджет та інвестиції. Перемикач стоїть
// на тому самому місці в обох, тож назад повертаються тим самим рухом.

const OPTIONS: { value: WorkspaceMode; label: string }[] = [
  { value: "finance", label: "Бюджет" },
  { value: "investments", label: "Інвестиції" },
];

export function WorkspaceSwitch({ narrow }: { narrow?: boolean }) {
  const { mode, setMode } = useWorkspace();
  const { isStartupper, isLoading } = useUserRole();
  const navigate = useNavigate();
  if (isLoading || isStartupper) return null;

  if (narrow) {
    const other = OPTIONS.find((o) => o.value !== mode)!;
    return (
      <Item to={WORKSPACE_HOME[other.value]} title={other.label} aria-label={other.label} onClick={() => setMode(other.value)} style={{ marginBottom: 8 }}>
        {other.value === "investments" ? <HiOutlineArrowTrendingUp aria-hidden="true" /> : <HiOutlineBanknotes aria-hidden="true" />}
      </Item>
    );
  }
  return (
    <Segmented
      label="Простір"
      value={mode}
      onChange={(next) => {
        if (next === mode) return;
        setMode(next);
        navigate(WORKSPACE_HOME[next]);
      }}
      options={OPTIONS}
    />
  );
}
