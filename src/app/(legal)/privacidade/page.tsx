import type { Metadata } from "next";

import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Política de privacidade" };

export default function PrivacidadePage() {
  const app = publicEnv.NEXT_PUBLIC_APP_NAME;
  return (
    <>
      <h1>Política de privacidade</h1>
      <p>
        O portal {app} é um site feito pela representação da turma, sem fins lucrativos, para reunir avisos,
        agenda, votações e o carômetro dos alunos. Este texto explica, de forma simples, quais dados usamos e por quê,
        seguindo a Lei Geral de Proteção de Dados (LGPD).
      </p>

      <h2>Quais dados coletamos</h2>
      <ul>
        <li>Do login com Google ou por código: nome, e-mail e foto de perfil da sua conta.</li>
        <li>Do cadastro: nome completo, apelido, telefone (WhatsApp), data de nascimento e foto, se você enviar.</li>
        <li>Do uso do portal: votos, respostas e mensagens que você mesmo enviar.</li>
      </ul>

      <h2>Para que usamos</h2>
      <ul>
        <li>Confirmar que você é aluno da turma antes de liberar o acesso.</li>
        <li>Mostrar seu nome e foto no carômetro para os colegas aprovados.</li>
        <li>Mandar avisos da turma, inclusive nos grupos de WhatsApp.</li>
        <li>Contar votos e quórum das votações.</li>
      </ul>

      <h2>Quem vê seus dados</h2>
      <ul>
        <li>Telefone, e-mail e data de nascimento ficam numa área protegida. Só colegas aprovados e a representação da turma conseguem ver.</li>
        <li>Mensagens da ouvidoria são anônimas: o portal não guarda quem enviou.</li>
        <li>Não vendemos nem repassamos dados a terceiros. Telefone, e-mail e data de nascimento nunca são enviados a serviços de inteligência artificial.</li>
        <li>Os dados ficam guardados nos serviços que fazem o site funcionar (Supabase e Vercel).</li>
      </ul>

      <h2>Seus direitos</h2>
      <p>
        Você pode pedir a qualquer momento para ver, corrigir ou apagar seus dados, ou para sair do portal. É só falar
        com o delegado da turma.
      </p>
    </>
  );
}
