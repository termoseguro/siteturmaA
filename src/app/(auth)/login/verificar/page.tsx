import type { Metadata } from "next";
import Link from "next/link";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VerifyCodeForm } from "./verify-code-form";

export const metadata: Metadata = { title: "Digite o código" };

export default async function VerifyPage({ searchParams }: PageProps<"/login/verificar">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 items-center p-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl">Confira seu e-mail</CardTitle>
          <CardDescription>
            Enviamos um código de 6 números. Pode levar até um minuto; olhe também o spam.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <VerifyCodeForm next={next} />
          <Link href="/login" className="text-primary text-center text-sm">
            Usar outro e-mail ou pedir novo código
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
