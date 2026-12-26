import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { HiOutlineArchiveBox, HiOutlineArrowPath, HiOutlineArrowUpTray } from "react-icons/hi2";
import toast from "react-hot-toast";

import { deleteInvestAccountApi, getInvestOperationsApi, saveInvestAccountApi } from "../../../services/apiInvest";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Amount, Group, Meta, Row, Section, SectionAction } from "../../../mobile/ui/Group";
import { MoreMenu, type MenuAction } from "../../../mobile/ui/MoreMenu";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar } from "../../../mobile/ui/NavBar";
import { ActionButton, Actions, Body, DetailHero, Page } from "../../../mobile/ui/Page";
import { DataState } from "./DataState";
import { AccountSheet } from "./AccountSheet";
import { ACCOUNT_KIND, amountHeld, currencyName, exact, money, SOURCE_NAME, timeText } from "./format";
import { InvestAdd, InvestUpload } from "./lazySheets";
import { Lazy } from "./layout";
import { ClassTile, Gain, InvestAccountTile, Notice } from "./parts";
import { OperationRow } from "./rows";
import { showError, usePortfolio, useRefreshInvest } from "./useInvest";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";

// Рахунок: що на ньому лежить і що з ним можна зробити.

export default function InvestAccount() {
  useAmountsHidden();
  const { accountId = "" } = useParams();
  const navigate = useNavigate();
  const refresh = useRefreshInvest();
  const { data, ...query } = usePortfolio();
  const account = data?.accounts.find((a) => a.id === accountId);
  const [opened, setOpened] = useState<null | "edit" | "add" | "deposit" | "upload">(null);
  usePageTitle(account?.name ?? "Рахунок");
  const { data: page } = useQuery({
    queryKey: ["invest", "operations", { account: accountId, limit: 5 }],
    queryFn: () => getInvestOperationsApi({ account: accountId, limit: 5 }),
    enabled: !!accountId,
  });

  const home = () => navigate("/investments/portfolio?by=accounts", { replace: true });
  const archive = useMutation({
    mutationFn: (is_archived: boolean) => {
      const { name, kind, institution, currency, lot_method, track_cash, note } = account!;
      return saveInvestAccountApi(accountId, { name, kind, institution, currency, lot_method, track_cash, note, is_archived });
    },
    onSuccess: async (saved) => {
      await refresh();
      toast.success(saved.is_archived ? "Рахунок в архіві" : "Рахунок повернуто");
    },
    onError: showError("Не вдалося змінити рахунок"),
  });
  const remove = useMutation({
    mutationFn: () => deleteInvestAccountApi(accountId),
    onSuccess: async () => {
      home();
      await refresh();
      toast.success("Рахунок видалено");
    },
    onError: showError("Не вдалося видалити рахунок"),
  });

  const back = () => (window.history.length > 1 ? navigate(-1) : navigate("/investments/portfolio?by=accounts"));
  if (!data || !account) {
    return (
      <Page>
        <NavBar backLabel="Портфель" onBack={back} />
        <DataState query={query} missing="Такого рахунку немає." />
      </Page>
    );
  }

  const { currency } = data;
  const holdings = account.holdings ?? [];
  const assets = holdings.filter((h) => h.instrument_id);
  const cash = holdings.filter((h) => !h.instrument_id);
  // Банк чи брокер буває в кількох валютах одразу: показуємо ті, що справді там є.
  const used = [...new Set(holdings.map((h) => h.currency))];
  const sync = account.connection;
  const actions: MenuAction[] = [
    { label: "Змінити", icon: editIcon, onSelect: () => setOpened("edit") },
    { label: "Завантажити файл", icon: <HiOutlineArrowUpTray size={20} aria-hidden="true" />, onSelect: () => setOpened("upload") },
    ...(sync ? [] : [{ label: "Оновлювати автоматично", icon: <HiOutlineArrowPath size={20} aria-hidden="true" />, onSelect: () => navigate(`/investments/sources?connect=${account.id}`) }]),
    ...(account.is_archived
      ? [{ label: "Повернути з архіву", icon: <HiOutlineArchiveBox size={20} aria-hidden="true" />, onSelect: () => archive.mutate(false) }]
      : account.operations > 0
        ? [{ label: "В архів", icon: <HiOutlineArchiveBox size={20} aria-hidden="true" />, onSelect: () => archive.mutate(true), confirm: "Рахунок зникне зі списків, а його операції, прибуток і податки залишаться в обліку." }]
        : []),
    ...(account.operations === 0 ? [{ label: "Видалити", icon: deleteIcon, destructive: true, onSelect: () => remove.mutate(), confirm: `Видалити «${account.name}»? Операцій на ньому немає.` }] : []),
  ];

  return (
    <Page>
      <NavBar backLabel="Портфель" onBack={back} trailing={<MoreMenu label="Дії з рахунком" actions={actions} disabled={archive.isPending || remove.isPending} />} />
      <Body>
        <DetailHero
          tile={<InvestAccountTile account={account} size={44} />}
          title={account.name}
          meta={[ACCOUNT_KIND[account.kind], account.is_archived && "в архіві"].filter(Boolean).join(", ")}
          amount={money(account.value, currency)}
          balance
        />
        <Actions>
          <ActionButton $primary onClick={() => setOpened("add")}>
            Додати операцію
          </ActionButton>
          {account.track_cash && <ActionButton onClick={() => setOpened("deposit")}>Поповнити</ActionButton>}
        </Actions>

        {sync && (
          <Notice role="status">
            <strong>{SOURCE_NAME[sync.source] ?? "Підключення"}</strong>
            {sync.last_error ? sync.last_error : sync.last_success_at ? `Оновлено ${timeText(sync.last_success_at)}` : "Ще не оновлювалося"}
          </Notice>
        )}

        {assets.length > 0 && (
          <Section title="Активи">
            <Group>
              {assets.map((h) => (
                <Row
                  key={h.instrument_id}
                  to={`/investments/portfolio/${h.instrument_id}`}
                  leading={<ClassTile type={h.class} />}
                  title={h.name}
                  subtitle={h.currency !== currency && h.value_own && h.kind !== "deposit" ? `${amountHeld(h)}, ${balanceText(exact(h.value_own, h.currency))}` : amountHeld(h)}
                  trailing={
                    <>
                      <Amount>{money(h.value, currency)}</Amount>
                      <Meta>
                        <Gain value={h.gain} currency={currency} />
                      </Meta>
                    </>
                  }
                />
              ))}
            </Group>
          </Section>
        )}
        {cash.length > 0 && (
          <Section title="Гроші на рахунку">
            <Group>
              {cash.map((h) => (
                <Row key={h.currency} title={h.currency} trailing={<Amount>{balanceText(exact(h.quantity, h.currency))}</Amount>} />
              ))}
            </Group>
          </Section>
        )}
        {page && page.items.length > 0 && (
          <Section title="Останні операції" action={page.total > 5 ? <SectionAction to={`/investments/operations?account=${account.id}`}>Усі {page.total}</SectionAction> : undefined}>
            <Group>
              {page.items.map((op) => (
                <OperationRow key={op.id} op={op} />
              ))}
            </Group>
          </Section>
        )}
        <Section title="Про рахунок">
          <Group>
            {used.length > 0 && <Row title={used.length > 1 ? "Валюти" : "Валюта"} trailing={<Meta>{used.map(currencyName).join(", ")}</Meta>} />}
            <Row title="Купівлі" trailing={<Meta>{account.track_cash ? "з грошей на рахунку" : "одразу з картки"}</Meta>} />
          </Group>
        </Section>
      </Body>
      <Lazy>
        {opened === "edit" && <AccountSheet open account={account} onOpenChange={() => setOpened(null)} />}
        {opened === "add" && <InvestAdd open start={{ accountId: account.id }} onOpenChange={() => setOpened(null)} />}
        {opened === "deposit" && <InvestAdd open start={{ kind: "deposit", accountId: account.id }} onOpenChange={() => setOpened(null)} />}
        {opened === "upload" && <InvestUpload open accountId={account.id} onOpenChange={() => setOpened(null)} />}
      </Lazy>
    </Page>
  );
}
