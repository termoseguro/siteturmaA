import type { Metadata } from "next";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Entrar" };

// O formulário de login por código no e-mail é implementado no módulo 2.
export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 items-center p-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Entrar no portal</CardTitle>
          <CardDescription>O login por código no e-mail chega no módulo 2.</CardDescription>
        </CardHeader>
      </Card>
    </main>
  );
}
