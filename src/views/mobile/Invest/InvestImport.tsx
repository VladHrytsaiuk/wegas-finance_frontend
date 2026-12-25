import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { HiOutlineArrowUturnLeft, HiOutlineTableCells } from "react-icons/hi2";
import toast from "react-hot-toast";
import styled from "styled-components";

import { alignApi, commitImportApi, discardImportApi, getImportApi, undoImportApi, type InvestImport as ImportData, type InvestImportItem } from "../../../services/apiInvest";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { plural } from "../../../mobile/plural";
import { desk } from "../../../desktop/pane";
import { Footnote, TextAction } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { deleteIcon } from "../../../mobile/ui/menuIcons";
import { ActionButton, Actions } from "../../../mobile/ui/Page";
import { DataState } from "./DataState";
import { BalancesList } from "./BalancesList";
import { exact, quantity, shortDay, SOURCE_NAME, timeText } from "./format";
import { InvestScreen } from "./layout";
import { MappingForm } from "./MappingForm";
import { Lead, Notice } from "./parts";
import { showError, useRefreshInvest } from "./useInvest";

// Перегляд імпорту. Поки не натиснуто «Додати», у журнал нічого не потрапило:
// видно, що нове, що вже є, що не прочиталося і чи зійдуться залишки.

const SHOW = 60;

const Line = styled.label`
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 8px 0;
  cursor: pointer;

  & + & {
    border-top: 1px solid var(--m-separator);
  }

  input {
    flex-shrink: 0;
    width: 22px;
    height: 22px;
    margin: 0;
    accent-color: var(--m-accent);
    cursor: pointer;
  }

  input:not(:checked) ~ span {
    color: var(--m-label-2);
  }

  > span:nth-of-type(1) {
    flex: 1;
    min-width: 0;
    font-size: 16px;
    font-weight: 500;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  > span:nth-of-type(2) {
    flex-shrink: 0;
    font-size: 16px;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  small {
    display: block;
    margin-top: 2px;
    font-size: 14px;
    font-weight: 400;
    line-height: 1.35;
    color: var(--m-label-2);
  }

  ${desk} {
    min-height: 50px;

    > span:nth-of-type(1),
    > span:nth-of-type(2) {
      font-size: 15px;
    }

    small {
      font-size: 13px;
    }

    input {
      width: 18px;
      height: 18px;
    }
  }
`;

const Bar = styled.div`
  position: sticky;
  bottom: 0;
  z-index: 5;
  margin: 0 calc(-1 * var(--m-gutter));
  padding: 12px var(--m-gutter);
  border-top: 1px solid var(--m-separator);
  background: var(--m-bg);

  ${desk} {
    margin: 0 -24px -20px;
    padding: 14px 24px;
    border-radius: 0 0 16px 16px;
  }
`;

const opsText = (n: number) => `${n}\u00a0${plural(n, "операцію", "операції", "операцій")}`;

function ItemLine({ item, checked, onChange }: { item: InvestImportItem; checked: boolean; onChange: (on: boolean) => void }) {
  const hasMoney = Number(item.amount) !== 0;
  const count = Number(item.quantity) ? quantity(item.quantity, item.unit) : "";
  const money = item.type === "fx" ? `${exact(item.amount, item.currency)} → ${exact(item.to_amount, item.to_currency)}` : hasMoney ? exact(item.amount, item.currency) : count;
  return (
    <Line>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {item.name || item.title}
        <small>
          {[
            item.name && (item.type === "swap" ? `${item.title} на ${item.to_name}` : item.title),
            hasMoney && item.unit !== item.currency && count,
            shortDay(item.date),
            item.new_asset && "новий актив",
          ]
            .filter(Boolean)
            .join(", ")}
        </small>
      </span>
      <span>
        {money}
        {Number(item.fee) > 0 && <small>комісія {exact(item.fee, item.fee_currency || item.currency)}</small>}
        {Number(item.tax) > 0 && <small>податок {exact(item.tax, item.currency)}</small>}
      </span>
    </Line>
  );
}

export default function InvestImport() {
  const { id = "" } = useParams();
  const query = useQuery({ queryKey: ["invest", "import", id], queryFn: () => getImportApi(id), enabled: !!id });
  const { data } = query;
  if (!data) {
    return (
      <InvestScreen title="Імпорт" backLabel="Імпорт" backTo="/investments/sources">
        <DataState query={query} missing="Такого імпорту немає." />
      </InvestScreen>
    );
  }
  return <Review key={data.status} data={data} />;
}

function Review({ data }: { data: ImportData }) {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const refresh = useRefreshInvest();
  const items = data.items ?? [];
  const fresh = items.filter((i) => i.status === "new");
  const similar = items.filter((i) => i.status === "similar");
  const removed = items.filter((i) => i.status === "deleted");
  const [chosen, setChosen] = useState<Set<number>>(() => new Set(fresh.map((i) => i.index)));
  const [remap, setRemap] = useState(false);
  const [limit, setLimit] = useState(SHOW);

  const fail = showError("Не вдалося виконати дію");
  const commit = useMutation({
    mutationFn: () => commitImportApi(data.id, [...chosen]),
    onSuccess: async (result) => {
      await refresh();
      toast.success(`Додано ${opsText(result.added)}`);
    },
    onError: showError("Не вдалося додати операції"),
  });
  const discard = useMutation({
    mutationFn: () => discardImportApi(data.id),
    onSuccess: async () => {
      navigate("/investments/sources", { replace: true });
      await refresh();
    },
    onError: fail,
  });
  const undo = useMutation({
    mutationFn: () => undoImportApi(data.id),
    onSuccess: async () => {
      await refresh(true);
      toast.success("Імпорт скасовано");
    },
    onError: fail,
  });
  const align = useMutation({
    mutationFn: (input: { index: number; amount: string; currency: string }) => alignApi("imports", data.id, input),
    onSuccess: async () => {
      await refresh();
      toast.success("Різницю записано");
    },
    onError: showError("Не вдалося записати різницю"),
  });

  const name = data.file_name || SOURCE_NAME[data.source] || "Файл";
  const subtitle = [data.account_name, timeText(data.created_at)].filter(Boolean).join(", ");
  const busy = commit.isPending || discard.isPending || undo.isPending;
  const waiting = data.status === "pending";
  const frame = { title: name, subtitle, backLabel: "Імпорт", backTo: "/investments/sources" };

  if (data.status === "mapping" || remap) {
    return (
      <InvestScreen {...frame} menu={<MoreMenu label="Дії з імпортом" disabled={busy} actions={[{ label: "Відкинути файл", icon: deleteIcon, destructive: true, confirm: "Файл буде прибрано. У журнал із нього нічого не потрапило.", onSelect: () => discard.mutate() }]} />}>
        <MappingForm data={data} onDone={() => setRemap(false)} />
      </InvestScreen>
    );
  }

  const toggle = (index: number, on: boolean) => {
    const next = new Set(chosen);
    if (on) next.add(index);
    else next.delete(index);
    setChosen(next);
  };
  const lines = (list: InvestImportItem[]) => list.slice(0, limit).map((i) => <ItemLine key={i.index} item={i} checked={chosen.has(i.index)} onChange={(on) => toggle(i.index, on)} />);
  const allOn = fresh.length > 0 && fresh.every((i) => chosen.has(i.index));

  const balances = data.balances ?? [];
  const wrong = balances.filter((b) => !b.ok);
  const balancesBlock = balances.length > 0 && data.status !== "undone" && data.status !== "discarded" && (
    <BalancesList
      key="balances"
      title={wrong.length === 0 ? "Залишки збігаються" : waiting ? "Залишки після додавання" : "Залишки не збігаються"}
      items={balances}
      busy={align.isPending}
      note={
        wrong.length === 0
          ? "Скільки каже брокер чи біржа, стільки й у нас."
          : waiting
            ? "Різниця можлива, якщо частина історії старша за цей файл. Після додавання її можна буде вирівняти."
            : "Натисніть рядок, щоб записати різницю однією операцією."
      }
      onAlign={waiting ? undefined : (b, amount, currency) => align.mutate({ index: b.index, amount, currency })}
    />
  );
  const notes = (data.warnings ?? []).length > 0 && (
    <Section key="notes" title="Зверніть увагу">
      <Notice style={{ marginTop: 6 }}>
        {data.warnings!.map((text) => (
          <span key={text}>{text}</span>
        ))}
      </Notice>
    </Section>
  );
  const problems = (data.problems ?? []).length > 0 && (
    <Section key="problems" title="Не прочиталися">
      <Group>
        {data.problems!.slice(0, 20).map((p) => (
          <Row key={`${p.row}:${p.text}`} title={`Рядок ${p.row}`} subtitle={p.text} wrapSubtitle />
        ))}
      </Group>
      <Footnote>{data.problems!.length > 20 ? `І ще ${data.problems!.length - 20}. ` : ""}Якщо це операції, додайте їх вручну.</Footnote>
    </Section>
  );

  if (!waiting) {
    const done = data.status === "committed";
    return (
      <InvestScreen
        {...frame}
        side={[balancesBlock, notes, done && problems]}
        menu={
          done && data.added > 0 ? (
            <MoreMenu
              label="Дії з імпортом"
              disabled={busy}
              actions={[
                {
                  label: "Скасувати імпорт",
                  icon: <HiOutlineArrowUturnLeft size={20} aria-hidden="true" />,
                  destructive: true,
                  confirm: `Прибрати ${opsText(data.added)}, які додав цей імпорт? Портфель повернеться до попереднього стану.`,
                  onSelect: () => undo.mutate(),
                },
                { label: "До операцій", onSelect: () => navigate("/investments/operations") },
              ]}
            />
          ) : undefined
        }
      >
        <Lead>
          {done
            ? data.added > 0
              ? `Додано ${opsText(data.added)}${data.skipped ? `, пропущено ${data.skipped}` : ""}.`
              : "Нових операцій не було: усе з файлу вже є в журналі."
            : data.status === "undone"
              ? "Цей імпорт скасовано, його операції прибрано з журналу."
              : "Цей файл відкинуто."}
        </Lead>
        {done && (
          <Group>
            <Row to="/investments/portfolio" title="Відкрити портфель" chevron />
            <Row to="/investments/operations" title="Відкрити операції" chevron />
          </Group>
        )}
      </InvestScreen>
    );
  }

  const known = data.exists + data.deleted;
  return (
    <InvestScreen
      {...frame}
      side={isMobile ? [] : [balancesBlock, notes, problems]}
      menu={
        <MoreMenu
          label="Дії з імпортом"
          disabled={busy}
          actions={[
            ...(data.mapping ? [{ label: "Змінити колонки", icon: <HiOutlineTableCells size={20} aria-hidden="true" />, onSelect: () => setRemap(true) }] : []),
            { label: "Відкинути", icon: deleteIcon, destructive: true, confirm: "Нові операції не буде додано. Файл можна завантажити ще раз.", onSelect: () => discard.mutate() },
          ]}
        />
      }
    >
      <Lead>
        {fresh.length > 0 ? `Знайшли ${opsText(fresh.length)}, яких ще немає в журналі.` : "Нових операцій немає."}
        {data.exists > 0 && ` Ще ${data.exists} уже є, їх не додаватимемо вдруге.`}
      </Lead>
      {isMobile && [notes, balancesBlock]}
      {fresh.length > 0 && (
        <Section title="Нові" action={<TextAction onClick={() => setChosen(new Set([...(allOn ? [] : fresh.map((i) => i.index)), ...similar.filter((i) => chosen.has(i.index)).map((i) => i.index)]))}>{allOn ? "Зняти всі" : "Вибрати всі"}</TextAction>}>
          <div>{lines(fresh)}</div>
          {fresh.length > limit && (
            <Group>
              <Row onClick={() => setLimit(limit + 200)} title={<span style={{ color: "var(--m-accent)" }}>Показати ще</span>} trailing={<Meta>{fresh.length - limit}</Meta>} />
            </Group>
          )}
        </Section>
      )}
      {similar.length > 0 && (
        <Section title="Схожі вже є">
          <div>{lines(similar)}</div>
          <Footnote>Такі самі дата, актив і кількість уже є в журналі, мабуть, ви внесли їх вручну. Позначте, якщо це інша операція.</Footnote>
        </Section>
      )}
      {removed.length > 0 && (
        <Section title="Ви їх видаляли">
          <div>{lines(removed)}</div>
        </Section>
      )}
      {isMobile && problems}
      {(chosen.size > 0 || known === 0) && (
        <Bar>
          <Actions>
            <ActionButton $primary disabled={busy || chosen.size === 0} onClick={() => commit.mutate()}>
              {commit.isPending ? "Додаємо…" : chosen.size ? `Додати ${opsText(chosen.size)}` : "Нічого не вибрано"}
            </ActionButton>
          </Actions>
        </Bar>
      )}
      {chosen.size === 0 && known > 0 && (
        <Actions>
          <ActionButton disabled={busy} onClick={() => discard.mutate()}>
            Закрити імпорт
          </ActionButton>
        </Actions>
      )}
    </InvestScreen>
  );
}
