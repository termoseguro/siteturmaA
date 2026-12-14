import type { Metadata } from "next";

import { Badge } from "@/components/ui/badge";
import { aiProviders } from "@/lib/ai/llm";
import { getCurrentProfile, isAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { AUTOMATIONS, automationSettings, type AutomationKind } from "@/lib/whatsapp/automations";
import { aiLimits, botCallNames } from "@/lib/whatsapp/config";
import { AiSwitch } from "./ai-switch";
import { AiTester } from "./ai-tester";
import { AutomationSwitches } from "./automation-switches";
import { FaqEditor, type FaqRow } from "./faq-editor";

export const metadata: Metadata = { title: "IA da turma" };

/** Nome amigável do provedor, sem chave nem detalhe técnico demais. */
function providerLabel(name: string): string {
  const [vendor, model] = name.split(":");
  const vendorName = vendor === "gemini" ? "Google Gemini" : vendor === "groq" ? "Groq" : vendor === "nvidia" ? "NVIDIA" : vendor;
  return `${vendorName} (${model})`;
}

export default async function AdminIaPage() {
  const supabase = await createClient();
  const admin = isAdmin(await getCurrentProfile());
  const now = new Date().getTime();
  const since = new Date(now - 24 * 3600_000).toISOString();
  const [{ data: setting }, { count: answeredDay }, { data: faqs }] = await Promise.all([
    supabase.from("app_settings").select("value").eq("key", "bot_ai_enabled").maybeSingle(),
    supabase
      .from("bot_messages")
      .select("id", { count: "exact", head: true })
      .eq("direction", "out")
      .eq("kind", "ai")
      .gte("created_at", since),
    supabase
      .from("kb_documents")
      .select("id, title, content, url, updated_at")
      .eq("source_type", "faq")
      .order("updated_at", { ascending: false })
      .limit(200),
  ]);

  const autoSettings = await automationSettings(supabase);
  const autoRows = (Object.keys(AUTOMATIONS) as AutomationKind[]).map((k) => ({
    kind: k,
    label: AUTOMATIONS[k].label,
    hint: AUTOMATIONS[k].hint,
    enabled: autoSettings[k],
  }));
  const enabled = !setting || setting.value === true || setting.value === "true";
  const providers = aiProviders().map((p) => providerLabel(p.name));
  const limits = aiLimits();
  const callName = botCallNames()[0] ?? "bot";

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">IA da turma</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          A secretária do WhatsApp. Responde no privado e quando alguém escreve &quot;{callName}, …&quot; ou marca o bot no grupo,
          sempre com os dados do portal. O que não está no portal ela não inventa: diz que não sabe e oferece falar com a
          representação. Pergunta de estudo ela recusa.
        </p>
      </header>

      <section className="flex flex-col gap-3" aria-labelledby="ia-estado">
        <h2 id="ia-estado" className="text-lg font-bold">
          Situação
        </h2>
        <div className="surface squircle flex flex-col gap-4 rounded-2xl p-4">
          {admin ? (
            <AiSwitch enabled={enabled} />
          ) : (
            <p className="text-sm text-pretty">
              A IA está <strong>{enabled ? "ligada" : "desligada"}</strong>. Só o admin liga e desliga.
            </p>
          )}
          <div className="flex flex-col gap-1.5 border-t pt-4 text-sm">
            <p className="font-semibold">Modelos, em ordem de uso</p>
            {providers.length ? (
              <ol className="text-muted-foreground flex list-decimal flex-col gap-0.5 pl-5">
                {providers.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ol>
            ) : (
              <p className="text-muted-foreground text-pretty">
                Nenhuma chave de IA configurada. Coloque <code>GEMINI_API_KEY</code> nas variáveis da Vercel (gratuita no Google AI
                Studio). Sem ela, o bot responde só os atalhos (provas, aulas, câmbio, mensalidade) e o menu.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t pt-4 text-sm">
            <span className="font-semibold">Últimas 24 horas:</span>
            <Badge variant={(answeredDay ?? 0) >= limits.maxPerDay ? "warning" : "muted"}>
              <span data-numeric>{answeredDay ?? 0}</span>&nbsp;de {limits.maxPerDay} respostas
            </Badge>
            <span className="text-muted-foreground text-xs">
              Até {limits.maxPerStudentDay} por aluno por dia e {limits.maxPerGroupHour} por grupo por hora.
            </span>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="ia-auto">
        <div className="flex flex-col gap-1">
          <h2 id="ia-auto" className="text-lg font-bold">
            Disparos automáticos
          </h2>
          <p className="text-muted-foreground text-sm text-pretty">
            Você publica no portal e o bot avisa nos grupos sozinho. Sempre uma mensagem por grupo, juntando os itens, fora do
            horário de silêncio e com no máximo seis disparos automáticos por grupo por dia.
            {admin ? null : " Só o admin liga e desliga cada disparo."}
          </p>
        </div>
        <AutomationSwitches rows={autoRows} readOnly={!admin} />
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="ia-teste">
        <div className="flex flex-col gap-1">
          <h2 id="ia-teste" className="text-lg font-bold">
            Testar a IA
          </h2>
          <p className="text-muted-foreground text-sm text-pretty">
            Pergunte como um aluno no privado (usa o seu grupo prático). Nada é enviado ao WhatsApp.
          </p>
        </div>
        <AiTester />
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="ia-faq">
        <div className="flex flex-col gap-1">
          <h2 id="ia-faq" className="text-lg font-bold">
            Perguntas frequentes
          </h2>
          <p className="text-muted-foreground text-sm text-pretty">
            Ensine a IA: o que a turma sempre pergunta e a resposta oficial (regras da faculdade, procedimentos, prazos fixos).
            Avisos, agenda, horários, materiais e valores ela já lê sozinha do portal.
          </p>
        </div>
        <FaqEditor faqs={(faqs ?? []) as FaqRow[]} />
      </section>
    </div>
  );
}
