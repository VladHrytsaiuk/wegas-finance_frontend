import { useState } from "react";

import { usePurgeData, useUserData } from "../../hooks/Admin/useAdminUsers";
import { plural } from "../../mobile/plural";
import { ConfirmSheet, type ConfirmAction } from "../../mobile/ui/ConfirmSheet";
import { Footnote } from "../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../mobile/ui/Group";
import type { AdminDataAccount, AdminDataSection, PurgeInput } from "../../services/apiAdminUsers";
import { Loading, LoadProblem } from "./AdminScreen";
import { DATA_KINDS } from "./dataKinds";

// Остаточне видалення: на відміну від кнопок у самому застосунку, тут записи
// зникають з бази зовсім. Спершу видалені рахунки: по них сюди й приходять.

interface Question {
  message: string;
  actions: ConfirmAction[];
}

const operationsText = (n: number) => `${n} ${plural(n, "операція", "операції", "операцій")}`;

export function UserData({ userId }: { userId: string }) {
  const { data, isLoading, isError, refetch } = useUserData(userId);
  const purge = usePurgeData(userId);
  const [question, setQuestion] = useState<Question | null>(null);
  const [asking, setAsking] = useState(false);

  if (isLoading) return <Loading />;
  if (isError || !data) return <LoadProblem onRetry={refetch} />;

  const ask = (next: Question) => {
    setQuestion(next);
    setAsking(true);
  };
  const erase = (label: string, input: PurgeInput): ConfirmAction => ({
    label,
    destructive: true,
    onSelect: () => purge.mutate(input),
  });

  const askAccount = (account: AdminDataAccount) => {
    const shared = account.shared_transfers;
    ask({
      message: [
        `«${account.name}»: ${operationsText(account.operations)}. Стерти назавжди?`,
        shared > 0 &&
          `Разом зникнуть і другі половини переказів на інших рахунках (${shared}), їхні баланси перерахуються.`,
        account.is_synced && !account.deleted_at && "Якщо стерти лише операції, банк завантажить їх заново сам.",
      ]
        .filter(Boolean)
        .join(" "),
      actions: [
        ...(account.operations > 0
          ? [erase("Стерти лише операції", { kind: "account_operations", account_id: account.id })]
          : []),
        erase(account.operations > 0 ? "Стерти рахунок з операціями" : "Стерти рахунок", {
          kind: "account",
          account_id: account.id,
        }),
      ],
    });
  };

  const askSection = ({ kind, total, deleted }: AdminDataSection) => {
    const { title, note } = DATA_KINDS[kind] ?? { title: kind };
    ask({
      message: [`${title}: усього ${total}, з них видалених ${deleted}. Стерти назавжди?`, note].filter(Boolean).join(" "),
      actions: [
        ...(deleted > 0 ? [erase(`Стерти лише видалені (${deleted})`, { kind, deleted_only: true })] : []),
        ...(total > deleted ? [erase(`Стерти все (${total})`, { kind })] : []),
      ],
    });
  };

  const trash = data.sections.reduce((sum, section) => sum + section.deleted, 0);
  const sections = data.sections.filter((section) => section.total > 0);

  return (
    <>
      {data.members.length > 1 && (
        <Footnote>
          Дані спільні для сімʼї «{data.family}»: {data.members.join(", ")}. Стерте зникне в усіх. Інвестиції лише цієї людини.
        </Footnote>
      )}
      {trash > 0 && (
        <Group>
          <Row
            title={<span style={{ color: "var(--m-danger)" }}>Очистити все видалене</span>}
            subtitle="Те, що вже видалили в застосунку, але воно ще є в базі"
            wrapSubtitle
            trailing={<Meta>{trash}</Meta>}
            disabled={purge.isPending}
            onClick={() =>
              ask({
                message: "Стерти назавжди все, що вже видалено в застосунку? З видаленими рахунками зникнуть і всі їхні операції.",
                actions: [erase("Очистити видалене", { kind: "trash" })],
              })
            }
          />
        </Group>
      )}
      {data.accounts.length > 0 && (
        <Section title="Рахунки">
          <Group>
            {data.accounts.map((account) => (
              <Row
                key={account.id}
                title={account.name}
                subtitle={[account.deleted_at && "Видалений", account.owner_name, account.currency].filter(Boolean).join(" · ")}
                trailing={<Meta>{operationsText(account.operations)}</Meta>}
                disabled={purge.isPending}
                onClick={() => askAccount(account)}
              />
            ))}
          </Group>
        </Section>
      )}
      <Section title="Усі дані">
        <Group>
          {sections.length === 0 && <Row title="Нічого немає" />}
          {sections.map((section) => (
            <Row
              key={section.kind}
              title={DATA_KINDS[section.kind]?.title ?? section.kind}
              subtitle={section.deleted > 0 ? `Видалених: ${section.deleted}` : undefined}
              trailing={<Meta>{section.total}</Meta>}
              disabled={purge.isPending}
              onClick={() => askSection(section)}
            />
          ))}
        </Group>
        <Footnote>
          Перед кожним стиранням сервер робить копію бази. Фото й документи в неї не входять: їх уже не повернути.
        </Footnote>
      </Section>
      <ConfirmSheet
        open={asking}
        onOpenChange={setAsking}
        message={question?.message ?? ""}
        actions={question?.actions ?? []}
        disabled={purge.isPending}
      />
    </>
  );
}
