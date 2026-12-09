import type { Metadata } from "next";

import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Termos de uso" };

export default function TermosPage() {
  const app = publicEnv.NEXT_PUBLIC_APP_NAME;
  return (
    <>
      <h1>Termos de uso</h1>
      <p>
        O portal {app} é de uso exclusivo dos alunos da turma, depois que a representação aprova o cadastro. Ao usar o
        portal, você concorda com estas regras simples:
      </p>
      <ul>
        <li>Use seus próprios dados e não crie contas em nome de outra pessoa.</li>
        <li>Não compartilhe fora da turma os contatos e fotos dos colegas que aparecem no carômetro.</li>
        <li>Respeite os colegas em votações, comentários e na ouvidoria. Conteúdo ofensivo pode ser removido.</li>
        <li>A representação pode suspender o acesso de quem descumprir estas regras.</li>
      </ul>
      <p>
        O portal é mantido de forma voluntária e pode ficar fora do ar de vez em quando. Dúvidas ou pedidos: fale com o
        delegado da turma. O tratamento de dados segue a nossa política de privacidade.
      </p>
    </>
  );
}
