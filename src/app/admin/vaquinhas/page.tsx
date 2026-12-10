import { redirect } from "next/navigation";

import { requireStaff } from "@/lib/auth/guards";
import { getActiveSemester } from "@/lib/semesters";

// As vaquinhas vivem na área da turma (a representação gerencia na própria página).
export default async function AdminVaquinhasPage() {
  await requireStaff();
  const semester = await getActiveSemester();
  redirect(semester ? `/${semester.code}/vaquinhas` : "/admin");
}
