/**
 * Seções do painel que só o admin máximo vê. A delegada (ou delegado) tem todo o
 * resto: publicar, aprovar alunos, caixa de entrada, provas, vaquinhas etc.
 * As páginas e ações também checam (requireAdmin) e o banco barra via is_admin().
 */
export const ADMIN_ONLY_PATHS = ["/admin/whatsapp", "/admin/semestres"] as const;

export function isAdminOnlyPath(href: string): boolean {
  const path = href.split(/[?#]/)[0];
  return ADMIN_ONLY_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}
