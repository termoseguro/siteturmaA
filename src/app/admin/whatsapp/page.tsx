import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { MessageCircle, Moon, PlugZap } from "lucide-react";

import { CopyButton } from "@/components/admin/copy-button";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { List, ListItem } from "@/components/ui/list";
import { formatDateTime } from "@/lib/dates";
import { publicEnv } from "@/lib/env";
import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { BOT_TIMEZONE, sendLimits } from "@/lib/whatsapp/config";
import { clip, isGroupId, isQuietHour, maskPhone } from "@/lib/whatsapp/rules";
import { getZapiStatus, zapiConfig, type ZapiStatus } from "@/lib/whatsapp/zapi";
import { BotSwitch } from "./bot-switch";
import { OutboxActions } from "./outbox-actions";
import { WhatsAppGroups, type GroupRow, type SemesterOption } from "./whatsapp-groups";

export const metadata: Metadata = { title: "WhatsApp" };

const QUEUE_TABS = [
  { value: "pending", label: "Na fila" },
  { value: "sent", label: "Enviadas" },
  { value: "failed", label: "Falhas" },
  { value: "skipped", label: "Canceladas" },
] as const;
type QueueTab = (typeof QUEUE_TABS)[number]["value"];

type Connection =
  | { state: "unconfigured" }
  | { state: "ok"; status: ZapiStatus }
  | { state: "unreachable"; message: string };

async function connection(): Promise<Connection> {
  const cfg = zapiConfig();
  if (!cfg) return { state: "unconfigured" };
  try {
    return { state: "ok", status: await getZapiStatus(cfg, 4_000) };
  } catch (e) {
    return { state: "unreachable", message: e instanceof Error ? e.message : "Sem resposta da Z-API." };
  }
}

function hourLabel(h: number) {
  return `${h}h`;
}

export default async function AdminWhatsAppPage({ searchParams }: PageProps<"/admin/whatsapp">) {
  await requireAdmin();
  const params = await searchParams;
  const tab: QueueTab = QUEUE_TABS.some((t) => t.value === params.fila) ? (params.fila as QueueTab) : "pending";
  const limits = sendLimits();
  const now = new Date().getTime();
  const hourAgo = new Date(now - 3600_000).toISOString();
  const dayAgo = new Date(now - 24 * 3600_000).toISOString();

  const supabase = await createClient();
  const count = (status: QueueTab, since?: string) => {
    let q = supabase.from("whatsapp_outbox").select("id", { count: "exact", head: true }).eq("status", status);
    if (since) q = q.gte(status === "sent" ? "sent_at" : "created_at", since);
    return q;
  };

  let queue = supabase
    .from("whatsapp_outbox")
    .select("id, to_id, kind, payload, priority, is_reply, source, status, attempts, not_before, sent_at, last_error, created_at")
    .eq("status", tab)
    .limit(50);
  queue =
    tab === "pending"
      ? queue.order("priority").order("not_before")
      : tab === "sent"
        ? queue.order("sent_at", { ascending: false })
        : queue.order("created_at", { ascending: false });

  const [
    conn,
    { data: semesters },
    { data: groups },
    { data: setting },
    { count: sentHour },
    { count: sentDay },
    { count: pending },
    { count: failed },
    { count: skipped },
    { data: rows },
  ] = await Promise.all([
    connection(),
    supabase
      .from("semesters")
      .select("id, code, label, is_active, practical_groups(id, name, sort_order)")
      .order("starts_on", { ascending: false }),
    supabase
      .from("whatsapp_groups")
      .select("id, name, zapi_group_id, kind, semester_id, practical_group_id, is_active, practical_groups(name), semesters(code)")
      .order("created_at"),
    supabase.from("app_settings").select("value").eq("key", "bot_enabled").maybeSingle(),
    count("sent", hourAgo),
    count("sent", dayAgo),
    count("pending"),
    count("failed"),
    count("skipped"),
    queue,
  ]);

  const botEnabled = !setting || setting.value === true || setting.value === "true";
  const quietNow = isQuietHour(new Date(), BOT_TIMEZONE, limits.quiet);
  const groupNames = new Map((groups ?? []).map((g) => [g.zapi_group_id, g.name]));
  const tabCounts: Record<QueueTab, number | null> = { pending: pending, sent: sentDay, failed: failed, skipped: skipped };

  const semesterOptions: SemesterOption[] = (semesters ?? []).map((s) => ({
    id: s.id,
    label: `${s.code.toUpperCase()}, ${s.label}`,
    isActive: s.is_active,
    groups: [...s.practical_groups].sort((a, b) => a.sort_order - b.sort_order).map((g) => ({ id: g.id, name: g.name })),
  }));
  const groupRows: GroupRow[] = (groups ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    zapiGroupId: g.zapi_group_id,
    kind: g.kind,
    semesterId: g.semester_id,
    semesterCode: g.semesters?.code ?? "",
    practicalGroupId: g.practical_group_id,
    practicalGroupName: g.practical_groups?.name ?? null,
    isActive: g.is_active,
  }));

  const webhookBase = `${publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/webhooks/zapi/`;
  const webhookSecretSet = Boolean(process.env.ZAPI_WEBHOOK_SECRET);
  const cronSecretSet = Boolean(process.env.CRON_SECRET);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.03em]">WhatsApp</h1>
        <p className="text-muted-foreground max-w-prose text-[0.95rem] text-pretty">
          O bot fala nos grupos cadastrados e, no privado, só responde a alunos aprovados que escreveram primeiro.
          Tudo o que ele manda passa pela fila, com os limites contra banimento.
        </p>
      </header>

      <section aria-labelledby="status-title" className="flex flex-col gap-3">
        <h2 id="status-title" className="text-xl leading-tight font-bold tracking-[-0.02em]">
          Situação do bot
        </h2>
        <Card>
          <CardContent className="flex flex-col divide-y">
            <ConnectionRow conn={conn} />

            <div className="flex flex-col gap-1 py-4 first:pt-0">
              <BotSwitch enabled={botEnabled} />
            </div>

            <div className="grid gap-5 py-4 sm:grid-cols-2">
              <Meter label="Enviadas na última hora" value={sentHour ?? 0} max={limits.maxPerHour} />
              <Meter label="Enviadas nas últimas 24 horas" value={sentDay ?? 0} max={limits.maxPerDay} />
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-4 text-sm">
              <p className="flex items-center gap-2">
                <Moon className="text-muted-foreground size-4" aria-hidden />
                {limits.quiet ? (
                  <span>
                    Silêncio das {hourLabel(limits.quiet.start)} às {hourLabel(limits.quiet.end)}
                    <span className="text-muted-foreground">, só respostas saem</span>
                  </span>
                ) : (
                  <span>Sem janela de silêncio configurada</span>
                )}
              </p>
              {quietNow ? <Badge variant="secondary">Em silêncio agora</Badge> : null}
              <p className="text-muted-foreground">
                Intervalo entre mensagens:{" "}
                <span className="text-foreground tabular-nums">
                  {limits.minDelay} a {limits.maxDelay} s
                </span>
              </p>
            </div>
          </CardContent>
        </Card>

        {conn.state === "unconfigured" || !webhookSecretSet || !cronSecretSet ? (
          <Card>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p className="flex items-center gap-2 font-semibold">
                <PlugZap className="text-primary size-4" aria-hidden />
                Para ligar o bot
              </p>
              <ul className="text-muted-foreground flex flex-col gap-1.5 text-pretty">
                <SetupItem done={conn.state !== "unconfigured"}>
                  Variáveis ZAPI_INSTANCE_ID, ZAPI_INSTANCE_TOKEN e ZAPI_CLIENT_TOKEN na Vercel.
                </SetupItem>
                <SetupItem done={webhookSecretSet}>
                  ZAPI_WEBHOOK_SECRET na Vercel e o webhook “Ao receber” da Z-API apontando para o endereço abaixo,
                  com o segredo no fim.
                </SetupItem>
                <SetupItem done={cronSecretSet}>CRON_SECRET na Vercel e o agendamento do pg_cron a cada minuto.</SetupItem>
              </ul>
              <div className="bg-muted/60 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2">
                <code className="min-w-0 flex-1 text-[0.8rem] break-all">
                  {webhookBase}
                  <span className="text-muted-foreground">‹segredo›</span>
                </code>
                <CopyButton text={webhookBase} label="Copiar início" toastTitle="Endereço copiado" variant="ghost" />
              </div>
            </CardContent>
          </Card>
        ) : null}
      </section>

      <section aria-labelledby="grupos-title" id="grupos" className="flex scroll-mt-32 flex-col gap-3">
        <div>
          <h2 id="grupos-title" className="text-xl leading-tight font-bold tracking-[-0.02em]">
            Grupos
          </h2>
          <p className="text-muted-foreground text-sm text-pretty">
            Avisos para a turma toda vão para o grupo geral; avisos de um grupo prático, para o subgrupo dele. Em
            grupos fora desta lista o bot fica calado.
          </p>
        </div>
        <WhatsAppGroups
          groups={groupRows}
          semesters={semesterOptions}
          canFetch={conn.state === "ok" && conn.status.connected}
        />
      </section>

      <section aria-labelledby="fila-title" id="fila" className="flex scroll-mt-32 flex-col gap-3">
        <div>
          <h2 id="fila-title" className="text-xl leading-tight font-bold tracking-[-0.02em]">
            Fila de envio
          </h2>
          <p className="text-muted-foreground text-sm">
            Respostas a quem escreveu saem primeiro. Cada mensagem tem até 5 tentativas.
          </p>
        </div>

        <nav aria-label="Filtrar a fila" className="flex flex-wrap gap-2">
          {QUEUE_TABS.map((t) => {
            const active = t.value === tab;
            const n = tabCounts[t.value];
            return (
              <Link
                key={t.value}
                href={`/admin/whatsapp?fila=${t.value}#fila`}
                replace
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-visible:ring-ring/40 inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]",
                  active ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground/80 hover:bg-accent",
                )}
              >
                {t.label}
                {n !== null ? (
                  <span
                    data-numeric
                    className={cn("rounded-full px-1.5 text-xs", active ? "bg-primary-foreground/20" : "bg-muted")}
                    title={t.value === "sent" ? "Nas últimas 24 horas" : undefined}
                  >
                    {n}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        {(rows ?? []).length === 0 ? (
          <EmptyState
            icon={<MessageCircle aria-hidden />}
            title={
              tab === "pending"
                ? "Fila vazia"
                : tab === "sent"
                  ? "Nada enviado ainda"
                  : tab === "failed"
                    ? "Nenhuma falha"
                    : "Nada cancelado"
            }
            description={
              tab === "pending" ? "Avisos publicados e respostas do bot aparecem aqui até saírem." : undefined
            }
          />
        ) : (
          <List>
            {(rows ?? []).map((m) => {
              const payload = (m.payload ?? {}) as { message?: unknown };
              const text = typeof payload.message === "string" ? clip(payload.message, 140) : `(${m.kind})`;
              const to = isGroupId(m.to_id) ? (groupNames.get(m.to_id) ?? "Grupo não cadastrado") : `Privado ${maskPhone(m.to_id)}`;
              const when =
                m.status === "sent" && m.sent_at
                  ? `enviada ${formatDateTime(m.sent_at)}`
                  : m.status === "pending"
                    ? new Date(m.not_before).getTime() > now
                      ? `sai a partir de ${formatDateTime(m.not_before)}`
                      : `na fila desde ${formatDateTime(m.created_at)}`
                    : formatDateTime(m.created_at);
              return (
                <ListItem
                  key={m.id}
                  title={
                    <span className="flex items-center gap-2">
                      <span className="truncate">{to}</span>
                      {m.is_reply ? <Badge variant="secondary">Resposta</Badge> : null}
                      {m.source?.startsWith("announcement:") ? <Badge variant="muted">Aviso</Badge> : null}
                    </span>
                  }
                  subtitle={
                    <span className="flex flex-col gap-0.5 whitespace-normal">
                      <span className="text-foreground/85 line-clamp-2">{text}</span>
                      <span>
                        {when}
                        {m.attempts > 0 ? `, ${m.attempts} ${m.attempts === 1 ? "tentativa" : "tentativas"}` : ""}
                      </span>
                      {m.last_error && m.status !== "sent" ? (
                        <span className={m.status === "failed" ? "text-destructive" : undefined}>{m.last_error}</span>
                      ) : null}
                    </span>
                  }
                  trailing={<OutboxActions id={m.id} status={m.status} isReply={m.is_reply} />}
                />
              );
            })}
          </List>
        )}
      </section>
    </div>
  );
}

function ConnectionRow({ conn }: { conn: Connection }) {
  let badge: ReactNode;
  let text: string;
  if (conn.state === "unconfigured") {
    badge = <Badge variant="muted">Não configurado</Badge>;
    text = "O chip do bot ainda não foi ligado à Z-API. Enquanto isso, nada é enviado: avisos ficam na fila.";
  } else if (conn.state === "unreachable") {
    badge = <Badge variant="warning">Sem resposta</Badge>;
    text = `Não deu para consultar a Z-API agora (${conn.message}). A fila tenta de novo a cada minuto.`;
  } else if (conn.status.connected) {
    badge = <Badge variant="success">Conectado</Badge>;
    text = conn.status.smartphoneConnected
      ? "O número do bot está conectado e o celular está online."
      : "Conectado, mas o celular do bot parece sem internet.";
  } else {
    badge = <Badge variant="danger">Desconectado</Badge>;
    text = "A instância existe, mas o WhatsApp não está conectado. Leia o QR code no painel da Z-API.";
  }
  return (
    <div className="flex flex-col gap-1.5 pb-4">
      <p className="flex items-center gap-2 text-[0.95rem] font-semibold">
        Conexão com o WhatsApp {badge}
      </p>
      <p className="text-muted-foreground text-sm text-pretty">{text}</p>
    </div>
  );
}

function Meter({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 100;
  const full = value >= max;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums">
          {value} <span className="text-muted-foreground font-normal">de {max}</span>
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="bg-muted h-2 overflow-hidden rounded-full"
      >
        <div
          className={cn("h-full rounded-full", full ? "bg-destructive" : pct >= 80 ? "bg-warning" : "bg-primary")}
          style={{ width: `${pct}%` }}
        />
      </div>
      {full ? <p className="text-destructive text-xs font-medium">Teto atingido: a fila espera até abrir espaço.</p> : null}
    </div>
  );
}

function SetupItem({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Badge variant={done ? "success" : "muted"} className="mt-0.5">
        {done ? "Feito" : "Falta"}
      </Badge>
      <span>{children}</span>
    </li>
  );
}
