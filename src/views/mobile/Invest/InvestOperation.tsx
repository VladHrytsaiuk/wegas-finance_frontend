import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { HiOutlineLinkSlash } from "react-icons/hi2";
import toast from "react-hot-toast";

import { deleteInvestOperationApi, getInvestOperationApi, linkInvestOperationApi, type InvestFinanceInput } from "../../../services/apiInvest";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar } from "../../../mobile/ui/NavBar";
import { Body, DetailHero, Note, Page } from "../../../mobile/ui/Page";
import { DataState } from "./DataState";
import { CardPicker } from "./CardPicker";
import { add, multiply, subtract } from "./decimal";
import { dayText, exact, isPayout, price, quantity, signed, SOURCE_NAME } from "./format";
import { InvestAdd } from "./lazySheets";
import { Lazy } from "./layout";
import { Change, InvestAccountValue, Notice, OperationTile } from "./parts";
import { operationAmount } from "./rows";
import { showError, usePortfolio, useRefreshInvest } from "./useInvest";

// Одна операція: що сталося, за яким курсом і з якої картки були гроші.

export default function InvestOperation() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const refresh = useRefreshInvest();
  const [editing, setEditing] = useState(false);
  const [linking, setLinking] = useState(false);
  const { data: portfolio } = usePortfolio();
  const accountOf = (accountId?: string | null) => portfolio?.accounts.find((a) => a.id === accountId);
  const query = useQuery({ queryKey: ["invest", "operation", id], queryFn: () => getInvestOperationApi(id), enabled: !!id });
  const { data: op } = query;
  usePageTitle(op?.title ?? "Операція");

  const remove = useMutation({
    mutationFn: () => deleteInvestOperationApi(id),
    onSuccess: async () => {
      navigate("/investments/operations", { replace: true });
      await refresh(!!op?.finance_tx_id);
      toast.success("Операцію видалено");
    },
    onError: showError("Не вдалося видалити операцію"),
  });
  const link = useMutation({
    mutationFn: (data: InvestFinanceInput) => linkInvestOperationApi(id, data),
    onSuccess: async (_saved, data) => {
      await refresh(true);
      toast.success(data.tx_id || data.account_id ? (op && isPayout(op.type) ? "Пов'язано з доходом" : "Тепер це переказ") : "Зв'язок прибрано");
    },
    onError: showError("Не вдалося змінити зв'язок із карткою"),
  });

  const back = () => (window.history.length > 1 ? navigate(-1) : navigate("/investments/operations"));
  if (!op) {
    return (
      <Page>
        <NavBar backLabel="Операції" onBack={back} />
        <DataState query={query} missing="Такої операції немає." />
      </Page>
    );
  }

  const linked = !!op.finance_tx_id;
  const earning = isPayout(op.type);
  const hasFee = Number(op.fee) > 0;
  const hasTax = Number(op.tax) > 0;
  const foreign = !!op.currency && op.currency !== "UAH" && Number(op.fx_rate) > 0 && Number(op.amount) > 0;
  const showPrice = ["buy", "sell", "opening"].includes(op.type) && Number(op.price) > 0 && Number(op.quantity) !== 1;
  // Скільки грошей пройшло насправді: разом із комісією чи без утриманого податку.
  const sameFee = hasFee && (!op.fee_currency || op.fee_currency === op.currency) ? op.fee : "0";
  const cardSum = op.can_link === "in" ? subtract(subtract(op.amount, op.tax), op.type === "sell" || op.type === "redemption" ? sameFee : "0") : op.type === "buy" ? add(op.amount, sameFee) : op.amount;
  const move = op.can_link ? { direction: op.can_link, date: op.date, currency: op.currency, amount: cardSum, earning } : null;

  return (
    <Page>
      <NavBar
        backLabel="Операції"
        onBack={back}
        trailing={
          <MoreMenu
            label="Дії з операцією"
            disabled={remove.isPending || link.isPending}
            actions={[
              { label: "Змінити", icon: editIcon, onSelect: () => setEditing(true) },
              ...(linked
                ? [
                    {
                      label: "Відв'язати від картки",
                      icon: <HiOutlineLinkSlash size={20} aria-hidden="true" />,
                      confirm: op.finance_own ? `${earning ? "Дохід" : "Переказ"} у бюджеті, який ми створили, буде видалено.` : earning ? "Операція на картці лишиться доходом, але без посилання сюди." : `Операція на картці знову стане ${op.can_link === "in" ? "доходом" : "витратою"}.`,
                      onSelect: () => link.mutate({}),
                    },
                  ]
                : []),
              {
                label: "Видалити",
                icon: deleteIcon,
                destructive: true,
                confirm: "Операція зникне з журналу, а портфель, прибуток і податки перерахуються." + (linked ? " Зв'язок із карткою теж зникне." : ""),
                onSelect: () => remove.mutate(),
              },
            ]}
          />
        }
      />
      <Body>
        <DetailHero
          tile={<OperationTile type={op.type} incoming={op.direction === "in"} size={44} />}
          title={op.instrument_name || op.title}
          meta={[op.instrument_name && op.title, dayText(op.date)].filter(Boolean).join(", ")}
          amount={operationAmount(op)}
          tone={op.direction === "in" ? "income" : "default"}
          note={foreign ? `${exact(multiply(op.amount, op.fx_rate), "UAH")} за курсом НБУ ${price(op.fx_rate, "UAH")}` : undefined}
        />
        {op.issue && (
          <Notice role="status">
            <strong>Перевірте операцію</strong>
            {op.issue}
          </Notice>
        )}
        <Group>
          <Row to={`/investments/portfolio/account/${op.account_id}`} title={op.to_account_name ? "Звідки" : "Рахунок"} trailing={<InvestAccountValue account={accountOf(op.account_id)} name={op.account_name} />} chevron />
          {op.to_account_name && <Row to={`/investments/portfolio/account/${op.to_account_id}`} title="Куди" trailing={<InvestAccountValue account={accountOf(op.to_account_id)} name={op.to_account_name} />} chevron />}
          {op.instrument_name && <Row to={`/investments/portfolio/${op.instrument_id}`} title="Актив" trailing={<Meta>{op.instrument_name}</Meta>} chevron />}
          {Number(op.quantity) > 0 && op.unit !== op.currency && <Row title={op.type === "swap" ? "Віддали" : "Кількість"} trailing={<Meta>{quantity(op.quantity, op.unit)}</Meta>} />}
          {op.type === "swap" && <Row to={`/investments/portfolio/${op.to_instrument_id}`} title="Отримали" trailing={<Meta>{quantity(op.to_quantity, op.to_unit)}</Meta>} chevron />}
          {op.type === "fx" && <Row title="Отримали" trailing={<Meta>{exact(op.to_amount, op.to_currency)}</Meta>} />}
          {showPrice && <Row title="Ціна" trailing={<Meta>{price(op.price, op.currency)}</Meta>} />}
          {hasFee && <Row title="Комісія" trailing={<Meta>{exact(op.fee, op.fee_currency || op.currency)}</Meta>} />}
          {hasTax && <Row title={isPayout(op.type) ? "Утримано податку" : "Податок"} trailing={<Meta>{exact(op.tax, op.currency)}</Meta>} />}
          {hasTax && isPayout(op.type) && <Row title="Отримано" trailing={<Meta>{exact(subtract(op.amount, op.tax), op.currency)}</Meta>} />}
          {op.gain_uah !== null && (
            <Row title={Number(op.gain_uah) < 0 ? "Збиток" : "Прибуток"} subtitle="У гривні за курсами НБУ" trailing={<Change $value={op.gain_uah}>{signed(op.gain_uah, "UAH")}</Change>} />
          )}
          {op.acquired_on && op.acquired_on !== op.date && <Row title="Куплено" trailing={<Meta>{dayText(op.acquired_on)}</Meta>} />}
          {op.source !== "manual" && (
            <Row to={op.import_id ? `/investments/sources/${op.import_id}` : undefined} title="Звідки запис" trailing={<Meta>{SOURCE_NAME[op.source] ?? op.source}</Meta>} chevron={!!op.import_id} />
          )}
        </Group>

        {(linked || move) && (
          <Section title={op.can_link === "in" ? "Куди прийшли гроші" : "Звідки гроші"}>
            <Group>
              {linked ? (
                <Row to={`/transactions/${op.finance_tx_id}`} title={op.finance_account || "Операція в бюджеті"} subtitle={earning ? "Дохід у бюджеті" : "Переказ у бюджеті"} chevron />
              ) : (
                <Row onClick={() => setLinking(true)} disabled={link.isPending} title={<span style={{ color: "var(--m-accent)" }}>Знайти на картці</span>} />
              )}
            </Group>
            <Footnote>
              {linked
                ? op.finance_note || (earning ? "У бюджеті ці гроші серед доходів." : `У бюджеті ці гроші не вважаються ${op.can_link === "in" ? "доходом" : "витратою"}.`)
                : earning
                  ? "Якщо ця виплата вже є серед ваших доходів, вкажіть її: з операції можна буде перейти сюди."
                  : `Якщо ця сума вже є серед ваших ${op.can_link === "in" ? "доходів" : "витрат"}, вкажіть її: вона стане переказом і не псуватиме бюджет.`}
            </Footnote>
          </Section>
        )}
        {op.note && (
          <Section title="Нотатка">
            <Note>{op.note}</Note>
          </Section>
        )}
      </Body>
      <Lazy>{editing && <InvestAdd open operation={op} onOpenChange={setEditing} />}</Lazy>
      {move && (
        <CardPicker
          open={linking}
          onOpenChange={setLinking}
          move={move}
          value={null}
          allowNone={false}
          onPick={(choice) => {
            if (!choice) return;
            // Рахунок в іншій валюті: треба ще знати суму в ній, а її питає форма.
            if (choice.account_id && choice.currency !== op.currency) {
              toast(`Вкажіть у формі, скільки пройшло в ${choice.currency}`);
              setEditing(true);
            } else link.mutate({ tx_id: choice.tx_id, account_id: choice.account_id });
          }}
        />
      )}
    </Page>
  );
}
