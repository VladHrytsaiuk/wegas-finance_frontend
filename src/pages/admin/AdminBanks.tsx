import { useState } from "react";
import { HiOutlineBuildingLibrary, HiPlus } from "react-icons/hi2";

import { QuietButton } from "../../desktop/QuietButton";
import { useAdminAction } from "../../hooks/Admin/useAdminAction";
import { useBanksQuery } from "../../hooks/useBanks";
import { usePageTitle } from "../../hooks/usePageTitle";
import { bankLogoOf } from "../../mobile/bankLogo";
import { ConfirmSheet } from "../../mobile/ui/ConfirmSheet";
import { Footnote, RowInput } from "../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../mobile/ui/Group";
import { LargeTitle } from "../../mobile/ui/Screen";
import { PrimaryButton, Sheet } from "../../mobile/ui/Sheet";
import { Tile } from "../../mobile/ui/Tile";
import { archiveBankApi, restoreBankApi, saveBankApi, type Bank, type BankInput } from "../../services/apiBanks";
import { AdminScreen, Loading, LoadProblem, Panel } from "./AdminScreen";
import { LOGO_HINT } from "../../utils/logoFile";
import { LogoRows } from "./LogoRows";

// Банки, які пропонує форма картки та форма рахунку в інвестиціях.

const BankTile = ({ bank, size }: { bank?: Bank; size?: number }) => <Tile logo={bankLogoOf(bank)} icon={<HiOutlineBuildingLibrary size={20} />} size={size} />;

export default function AdminBanks() {
  usePageTitle("Банки");
  const banks = useBanksQuery();
  const [editing, setEditing] = useState<Bank | null>(null);
  const [open, setOpen] = useState(false);
  // Щоразу чиста форма, навіть для того самого запису.
  const [opening, setOpening] = useState(0);
  const restore = useAdminAction(restoreBankApi, () => "Повернуто в список");

  if (banks.isError && !banks.data) return <LoadProblem onRetry={banks.refetch} />;

  const show = (bank: Bank | null) => {
    setEditing(bank);
    setOpening((n) => n + 1);
    setOpen(true);
  };
  const active = banks.data?.filter((b) => !b.is_archived) ?? [];
  const archived = banks.data?.filter((b) => b.is_archived) ?? [];

  return (
    <AdminScreen>
      <Panel>
        <LargeTitle
          title="Банки"
          trailing={
            <QuietButton onClick={() => show(null)}>
              <HiPlus size={17} aria-hidden="true" />
              Додати
            </QuietButton>
          }
        />
        {banks.isLoading && <Loading />}
        {active.length > 0 && (
          <Section>
            <Group>
              {active.map((b) => (
                <Row key={b.id} onClick={() => show(b)} leading={<BankTile bank={b} />} title={b.name} trailing={!bankLogoOf(b) && <Meta>без логотипа</Meta>} chevron />
              ))}
            </Group>
            <Footnote>Їх бачать усі, коли додають картку або рахунок в інвестиціях.</Footnote>
          </Section>
        )}
        {archived.length > 0 && (
          <Section title="Архів">
            <Group>
              {archived.map((b) => (
                <Row
                  key={b.id}
                  leading={<BankTile bank={b} />}
                  title={b.name}
                  trailing={
                    <QuietButton disabled={restore.isPending} aria-label={`Повернути «${b.name}»`} onClick={() => restore.mutate(b.id)}>
                      Повернути
                    </QuietButton>
                  }
                />
              ))}
            </Group>
          </Section>
        )}
      </Panel>
      {opening > 0 && <BankSheet key={opening} open={open} onOpenChange={setOpen} bank={editing} />}
    </AdminScreen>
  );
}

function BankSheet({ open, onOpenChange, bank }: { open: boolean; onOpenChange: (open: boolean) => void; bank: Bank | null }) {
  const [form, setForm] = useState<BankInput>({ name: bank?.name ?? "", logo: bank?.logo ?? "" });
  const [confirm, setConfirm] = useState(false);
  const save = useAdminAction(
    (input: BankInput) => saveBankApi(input, bank?.id),
    () => (bank ? "Збережено" : "Додано"),
  );
  const archive = useAdminAction(archiveBankApi, () => "Прибрано в архів");
  const pending = save.isPending || archive.isPending;
  const name = form.name.trim();
  const submit = () => name && !pending && save.mutate({ ...form, name }, { onSuccess: () => onOpenChange(false) });

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={bank ? "Банк" : "Новий банк"}
      footer={
        <PrimaryButton type="button" disabled={!name || pending} onClick={submit}>
          {bank ? "Зберегти" : "Додати"}
        </PrimaryButton>
      }
    >
      <Section>
        <Group>
          <Row
            title="Назва"
            trailing={
              <RowInput
                aria-label="Назва"
                placeholder="Напр. Укргазбанк"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && submit()}
              />
            }
          />
          <LogoRows
            logo={form.logo}
            builtIn={!!bank && !!bankLogoOf({ ...bank, logo: "" })}
            preview={<BankTile bank={{ id: "", code: "", is_archived: false, ...bank, ...form }} size={30} />}
            onChange={(logo) => setForm((f) => ({ ...f, logo }))}
          />
        </Group>
        <Footnote>{LOGO_HINT}</Footnote>
      </Section>
      {bank && (
        <Group>
          <Row onClick={() => setConfirm(true)} disabled={pending} title={<span style={{ color: "var(--m-danger)" }}>Прибрати в архів</span>} />
        </Group>
      )}
      <ConfirmSheet
        open={confirm}
        onOpenChange={setConfirm}
        message={`Прибрати «${bank?.name}» в архів? Для нових карток його не пропонуватимемо, у наявних усе лишиться як є.`}
        actions={[
          {
            label: "Прибрати в архів",
            destructive: true,
            onSelect: () => bank && archive.mutate(bank.id, { onSuccess: () => onOpenChange(false) }),
          },
        ]}
      />
    </Sheet>
  );
}
