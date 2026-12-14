import { redirect } from "next/navigation";

import { requireStaff } from "@/lib/auth/guards";
import { getActiveSemester } from "@/lib/semesters";

// A prestação de contas vive na área da turma (a representação lança e confere o extrato lá).
export default async function AdminContasPage() {
  await requireStaff();
  const semester = await getActiveSemester();
  redirect(semester ? `/${semester.code}/contas` : "/admin");
}
