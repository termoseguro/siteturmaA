/**
 * Banco de mentira para a auditoria da IA: imita o pedaço do cliente do Supabase
 * que as ferramentas usam (from/select/eq/is/in/gte/lte/gt/or/order/limit/
 * maybeSingle/single e rpc search_kb_any), lendo de tabelas em memória.
 *
 * Serve para estressar o bot com uma turma fictícia sem tocar nos dados reais.
 * Relações no select ("subjects(name)", "exam_files(id)") são resolvidas pelo
 * nome: tabela "subjects" → coluna "subject_id" na linha; se a linha não tiver
 * a coluna, procura linhas da outra tabela que apontem para esta ("exam_id").
 */

export type Row = Record<string, unknown>;
export type Tables = Record<string, Row[]>;

const SINGULAR: Record<string, string> = {
  subjects: "subject",
  practical_groups: "practical_group",
  exams: "exam",
  exam_files: "exam_file",
  meetings: "meeting",
  meeting_agenda_items: "meeting_agenda_item",
  announcements: "announcement",
  announcement_groups: "announcement_group",
  semesters: "semester",
};
const singular = (t: string) => SINGULAR[t] ?? t.replace(/s$/, "");

type Filter = (r: Row) => boolean;

/** "a, b, rel(x, y), rel2!inner(z)" → campos e relações do nível de cima. */
function parseSelect(sel: string): { fields: string[]; rels: { name: string; inner: boolean; sel: string }[] } {
  const fields: string[] = [];
  const rels: { name: string; inner: boolean; sel: string }[] = [];
  let depth = 0;
  let cur = "";
  const flush = () => {
    const s = cur.trim();
    cur = "";
    if (!s) return;
    const m = s.match(/^([a-z_]+)(!inner)?\(([\s\S]*)\)$/);
    if (m) rels.push({ name: m[1], inner: Boolean(m[2]), sel: m[3] });
    else fields.push(s);
  };
  for (const ch of sel) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) flush();
    else cur += ch;
  }
  flush();
  return { fields, rels };
}

function project(db: Tables, table: string, row: Row, sel: string): Row {
  const { fields, rels } = parseSelect(sel);
  const out: Row = {};
  for (const f of fields) out[f] = f === "*" ? undefined : (row[f] ?? null);
  if (fields.includes("*")) Object.assign(out, row);
  for (const r of rels) {
    const fk = `${singular(r.name)}_id`;
    if (fk in row) {
      const target = (db[r.name] ?? []).find((x) => x.id === row[fk]);
      out[r.name] = target ? project(db, r.name, target, r.sel) : null;
    } else {
      const back = `${singular(table)}_id`;
      out[r.name] = (db[r.name] ?? []).filter((x) => x[back] === row.id).map((x) => project(db, r.name, x, r.sel));
    }
  }
  return out;
}

const cmp = (a: unknown, b: unknown) => (a === b ? 0 : a === null || a === undefined ? 1 : b === null || b === undefined ? -1 : String(a) < String(b) ? -1 : 1);

function getPath(r: Row, path: string): unknown {
  return path.split(".").reduce<unknown>((v, k) => (v && typeof v === "object" ? (v as Row)[k] : undefined), r);
}

/** Uma condição do .or(): "col.is.null", "col.eq.X", "col.gt.X". */
function orPart(expr: string): Filter {
  const [col, op, ...rest] = expr.split(".");
  const val = rest.join(".");
  return (r) => {
    const v = r[col];
    if (op === "is") return val === "null" ? v === null || v === undefined : String(v) === val;
    if (op === "eq") return String(v) === val;
    if (op === "gt") return v !== null && v !== undefined && String(v) > val;
    if (op === "gte") return v !== null && v !== undefined && String(v) >= val;
    if (op === "lt") return v !== null && v !== undefined && String(v) < val;
    return false;
  };
}

class Query implements PromiseLike<{ data: unknown; error: null }> {
  private filters: Filter[] = [];
  private postFilters: Filter[] = [];
  private orders: { col: string; asc: boolean; nullsFirst: boolean }[] = [];
  private max = Infinity;
  private sel = "*";
  private one: "single" | "maybe" | null = null;

  constructor(
    private db: Tables,
    private table: string,
  ) {}

  select(sel = "*") {
    this.sel = sel;
    return this;
  }
  eq(col: string, val: unknown) {
    if (col.includes(".")) this.postFilters.push((r) => getPath(r, col) === val);
    else this.filters.push((r) => r[col] === val);
    return this;
  }
  neq(col: string, val: unknown) {
    this.filters.push((r) => r[col] !== val);
    return this;
  }
  is(col: string, val: null) {
    this.filters.push((r) => (val === null ? r[col] === null || r[col] === undefined : r[col] === val));
    return this;
  }
  in(col: string, vals: unknown[]) {
    this.filters.push((r) => vals.includes(r[col]));
    return this;
  }
  gte(col: string, val: string) {
    this.filters.push((r) => r[col] !== null && r[col] !== undefined && String(r[col]) >= val);
    return this;
  }
  lte(col: string, val: string) {
    this.filters.push((r) => r[col] !== null && r[col] !== undefined && String(r[col]) <= val);
    return this;
  }
  gt(col: string, val: string) {
    this.filters.push((r) => r[col] !== null && r[col] !== undefined && String(r[col]) > val);
    return this;
  }
  lt(col: string, val: string) {
    this.filters.push((r) => r[col] !== null && r[col] !== undefined && String(r[col]) < val);
    return this;
  }
  like(col: string, pattern: string) {
    const re = new RegExp(`^${pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*")}$`);
    this.filters.push((r) => re.test(String(r[col] ?? "")));
    return this;
  }
  or(expr: string) {
    const parts = expr.split(",").map(orPart);
    this.filters.push((r) => parts.some((p) => p(r)));
    return this;
  }
  order(col: string, opts?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.orders.push({ col, asc: opts?.ascending ?? true, nullsFirst: opts?.nullsFirst ?? false });
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  maybeSingle() {
    this.one = "maybe";
    return this;
  }
  single() {
    this.one = "single";
    return this;
  }

  private run(): unknown {
    let rows = (this.db[this.table] ?? []).filter((r) => this.filters.every((f) => f(r)));
    rows = [...rows].sort((a, b) => {
      for (const o of this.orders) {
        const an = a[o.col] === null || a[o.col] === undefined;
        const bn = b[o.col] === null || b[o.col] === undefined;
        if (an !== bn) return (an ? 1 : -1) * (o.nullsFirst ? -1 : 1);
        const c = cmp(a[o.col], b[o.col]);
        if (c) return o.asc ? c : -c;
      }
      return 0;
    });
    const { rels } = parseSelect(this.sel);
    let out = rows.map((r) => project(this.db, this.table, r, this.sel));
    for (const rel of rels.filter((x) => x.inner)) out = out.filter((r) => r[rel.name]);
    out = out.filter((r) => this.postFilters.every((f) => f(r))).slice(0, this.max);
    if (this.one) return out[0] ?? null;
    return out;
  }

  then<A, B>(ok?: ((v: { data: unknown; error: null }) => A | PromiseLike<A>) | null, fail?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve({ data: this.run(), error: null as null }).then(ok, fail);
  }
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function createFixtureDb(tables: Tables) {
  return {
    from: (table: string) => new Query(tables, table),
    rpc: async (fn: string, args: Record<string, unknown>) => {
      if (fn !== "search_kb_any") return { data: null, error: { message: `rpc ${fn} não existe na auditoria` } };
      const words = norm(String(args.p_query ?? ""))
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4);
      const scored = (tables.kb_documents ?? [])
        .map((d) => ({ d, s: words.filter((w) => norm(`${d.title} ${d.content}`).includes(w)).length }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, Number(args.p_limit ?? 4))
        .map((x) => ({ title: x.d.title, content: x.d.content, url: x.d.url ?? null }));
      return { data: scored, error: null };
    },
  };
}
