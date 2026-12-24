import { encryptToken, hashToken, isGeldigeReiscode } from '@/lib/tokens';
import { getD1, type D1Value } from '@/lib/cloudflare';

type Filter = { column: string; op: 'eq' | 'in' | 'not-is-null'; value: unknown };

type Row = Record<string, unknown>;

const REIS_KOLOMMEN: Record<string, string> = {
  id: 'id',
  share_token_hash: 'token_hash',
  share_token: 'token_hash',
  share_expires_at: 'expires_at',
  share_paid: 'share_paid',
  share_role: 'share_role',
  user_id: 'user_id',
  bestemming: 'bestemming',
  plan_data: 'plan_data',
  created_at: 'created_at',
  updated_at: 'updated_at',
  version: 'version',
  mode: 'mode',
};

function mapColumn(table: string, column: string): string {
  if (table === 'reisplannen') return REIS_KOLOMMEN[column] || column;
  return column;
}

function mapSelectColumns(table: string, columns: string): string {
  const trimmed = columns.trim();
  if (!trimmed || trimmed === '*') return '*';
  return trimmed
    .split(',')
    .map((part) => {
      const clean = part.trim();
      if (!clean) return '';
      const [rawCol, alias] = clean.split(/\s+as\s+/i);
      const source = rawCol.trim();
      const mapped = mapColumn(table, source);
      if (alias) return `${mapped} AS ${alias}`;
      if (table === 'reisplannen' && mapped !== source) return `${mapped} AS ${source}`;
      return mapped;
    })
    .filter(Boolean)
    .join(', ');
}

function normaliseOutRow(table: string, row: Row): Row {
  const out: Row = { ...row };
  if (table === 'reisplannen') {
    if (typeof out.plan_data === 'string') {
      try {
        out.plan_data = JSON.parse(out.plan_data);
      } catch {
        out.plan_data = {};
      }
    }
    if ('share_paid' in out) out.share_paid = Boolean(out.share_paid);
    if ('share_token_hash' in out) out.share_token_hash = out.share_token_hash ?? out.token_hash;
    if ('share_token' in out && out.share_token === undefined) out.share_token = out.token_hash;
  }
  return out;
}

function toD1Value(value: unknown): D1Value {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' || typeof value === 'string') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return JSON.stringify(value);
}

async function prepareInsertValues(table: string, values: Row): Promise<{ columns: string[]; binds: D1Value[]; ownerEmails: string[] }> {
  if (table !== 'reisplannen') {
    const columns = Object.keys(values);
    return { columns, binds: columns.map((c) => toD1Value(values[c])), ownerEmails: [] };
  }

  const now = new Date().toISOString();
  const planData = values.plan_data && typeof values.plan_data === 'object'
    ? (values.plan_data as Record<string, unknown>)
    : {};
  const rawToken = isGeldigeReiscode(planData.shareToken)
    ? String(planData.shareToken)
    : isGeldigeReiscode(values.share_token)
      ? String(values.share_token)
      : '';
  const tokenHash = String(values.share_token_hash || values.share_token || (rawToken ? await hashToken(rawToken) : ''));
  const mode = values.mode === 'shared' || planData._reiscodeMode === 'shared' || values.share_paid === true
    ? 'shared'
    : 'personal';
  const expiresAt = values.share_expires_at
    || (typeof planData._shareExpiresAt === 'string' ? planData._shareExpiresAt : null)
    || new Date(Date.now() + (mode === 'shared' ? 30 : 365) * 24 * 60 * 60 * 1000).toISOString();

  const record: Row = {
    id: values.id || crypto.randomUUID(),
    token_hash: tokenHash,
    token_enc: await encryptToken(rawToken),
    mode,
    share_role: values.share_role === 'view' ? 'view' : 'edit',
    share_paid: values.share_paid === true ? 1 : 0,
    user_id: values.user_id ?? null,
    bestemming: String(values.bestemming || planData.bestemming || '').slice(0, 120),
    plan_data: JSON.stringify(planData),
    version: 1,
    created_at: values.created_at || now,
    updated_at: values.updated_at || now,
    expires_at: expiresAt,
  };

  const ownerEmails = Array.isArray(planData._reiscodeOwnerEmails)
    ? [...new Set(planData._reiscodeOwnerEmails.map((e) => String(e).trim().toLowerCase()).filter((e) => e.includes('@')))]
    : [];

  const columns = Object.keys(record);
  return { columns, binds: columns.map((c) => toD1Value(record[c])), ownerEmails };
}

async function prepareUpdateValues(table: string, values: Row): Promise<{ assignments: string[]; binds: D1Value[] }> {
  if (table !== 'reisplannen') {
    return {
      assignments: Object.keys(values).map((c) => `${c} = ?`),
      binds: Object.keys(values).map((c) => toD1Value(values[c])),
    };
  }
  const mapped: Row = { ...values };
  if ('plan_data' in mapped) {
    const plan = mapped.plan_data && typeof mapped.plan_data === 'object' ? mapped.plan_data : {};
    mapped.plan_data = JSON.stringify(plan);
  }
  if ('share_paid' in mapped) mapped.share_paid = mapped.share_paid === true ? 1 : 0;
  if (!('updated_at' in mapped)) mapped.updated_at = new Date().toISOString();
  delete mapped.share_token;
  delete mapped.share_token_hash;
  delete mapped.mode;
  delete mapped.id;
  delete mapped.created_at;
  const assignments = Object.keys(mapped).map((raw) => `${mapColumn(table, raw)} = ?`);
  const binds = Object.keys(mapped).map((raw) => toD1Value(mapped[raw]));
  assignments.push('version = version + 1');
  return { assignments, binds };
}

function buildWhere(table: string, filters: Filter[]): { clause: string; binds: D1Value[] } {
  if (filters.length === 0) return { clause: '', binds: [] };
  const parts: string[] = [];
  const binds: D1Value[] = [];
  for (const f of filters) {
    const col = mapColumn(table, f.column);
    if (f.op === 'eq') {
      if (f.value === null) {
        parts.push(`${col} IS NULL`);
      } else {
        parts.push(`${col} = ?`);
        binds.push(toD1Value(f.value));
      }
    } else if (f.op === 'in') {
      const values = Array.isArray(f.value) ? f.value : [];
      if (values.length === 0) {
        parts.push('1 = 0');
      } else {
        parts.push(`${col} IN (${values.map(() => '?').join(', ')})`);
        values.forEach((v) => binds.push(toD1Value(v)));
      }
    } else if (f.op === 'not-is-null') {
      parts.push(`${col} IS NOT NULL`);
    }
  }
  return { clause: parts.length ? ` WHERE ${parts.join(' AND ')}` : '', binds };
}

export class D1QueryBuilder {
  private table: string;
  private action: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private columns = '*';
  private filters: Filter[] = [];
  private orderBy: Array<{ column: string; ascending: boolean }> = [];
  private limitValue: number | null = null;
  private insertValue: Row | null = null;
  private updateValue: Row | null = null;
  private returning: string | null = null;
  private singleMode: 'many' | 'maybeSingle' | 'single' = 'many';

  constructor(table: string) {
    this.table = table;
  }

  select(columns = '*'): this {
    if (this.action === 'select') this.columns = columns || '*';
    else this.returning = columns || '*';
    return this;
  }

  insert(values: Row | Row[]): this {
    this.action = 'insert';
    this.insertValue = Array.isArray(values) ? values[0] || {} : values;
    return this;
  }

  update(values: Row): this {
    this.action = 'update';
    this.updateValue = values;
    return this;
  }

  delete(): this {
    this.action = 'delete';
    return this;
  }

  eq(column: string, value: unknown): this {
    this.filters.push({ column, op: 'eq', value });
    return this;
  }

  in(column: string, value: unknown[]): this {
    this.filters.push({ column, op: 'in', value });
    return this;
  }

  not(column: string, op: string, value: unknown): this {
    if (op.toLowerCase() === 'is' && value === null) {
      this.filters.push({ column, op: 'not-is-null', value: null });
    }
    return this;
  }

  order(column: string, options?: { ascending?: boolean }): this {
    this.orderBy.push({ column, ascending: options?.ascending !== false });
    return this;
  }

  limit(value: number): this {
    this.limitValue = value;
    return this;
  }

  maybeSingle(): this {
    this.singleMode = 'maybeSingle';
    return this;
  }

  single(): this {
    this.singleMode = 'single';
    return this;
  }

  then<TResult1 = { data: unknown; error: { message: string } | null }, TResult2 = never>(
    onfulfilled?: ((value: { data: any; error: { message: string } | null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private async execute(): Promise<{ data: any; error: { message: string } | null }> {
    try {
      if (this.table === 'reisplannen') return await this.executeTrips();
      return await this.executeGeneric();
    } catch (e: any) {
      return { data: null, error: { message: e?.message || String(e) } };
    }
  }

  private async executeGeneric(): Promise<{ data: any; error: null }> {
    const db = getD1();
    if (this.action === 'select') {
      const cols = mapSelectColumns(this.table, this.columns);
      const where = buildWhere(this.table, this.filters);
      const order = this.orderBy.length
        ? ` ORDER BY ${this.orderBy.map((o) => `${mapColumn(this.table, o.column)} ${o.ascending ? 'ASC' : 'DESC'}`).join(', ')}`
        : '';
      const limit = this.limitValue !== null ? ` LIMIT ${Math.max(0, Math.floor(this.limitValue))}` : '';
      const stmt = db.prepare(`SELECT ${cols} FROM ${this.table}${where.clause}${order}${limit}`).bind(...where.binds);
      if (this.singleMode !== 'many') {
        const row = await stmt.first<Row>();
        return { data: row ? normaliseOutRow(this.table, row) : null, error: null };
      }
      const res = await stmt.all<Row>();
      return { data: res.results.map((r) => normaliseOutRow(this.table, r)), error: null };
    }
    return { data: null, error: null };
  }

  private async executeTrips(): Promise<{ data: any; error: { message: string } | null }> {
    const db = getD1();
    if (this.action === 'select') {
      const cols = mapSelectColumns('reisplannen', this.columns);
      const where = buildWhere('reisplannen', this.filters);
      const order = this.orderBy.length
        ? ` ORDER BY ${this.orderBy.map((o) => `${mapColumn('reisplannen', o.column)} ${o.ascending ? 'ASC' : 'DESC'}`).join(', ')}`
        : '';
      const limit = this.limitValue !== null ? ` LIMIT ${Math.max(0, Math.floor(this.limitValue))}` : '';
      const stmt = db.prepare(`SELECT ${cols} FROM trips${where.clause}${order}${limit}`).bind(...where.binds);
      if (this.singleMode !== 'many') {
        const row = await stmt.first<Row>();
        return { data: row ? normaliseOutRow('reisplannen', row) : null, error: null };
      }
      const res = await stmt.all<Row>();
      return { data: res.results.map((r) => normaliseOutRow('reisplannen', r)), error: null };
    }

    if (this.action === 'insert') {
      const { columns, binds, ownerEmails } = await prepareInsertValues('reisplannen', this.insertValue || {});
      const stmt = db.prepare(`INSERT INTO trips (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).bind(...binds);
      const res = await stmt.run();
      if (!res.success) return { data: null, error: { message: 'Insert mislukt.' } };
      if (ownerEmails.length > 0) {
        const id = binds[columns.indexOf('id')] as string;
        const created = new Date().toISOString();
        const inserts = ownerEmails.map((email) =>
          db.prepare('INSERT OR IGNORE INTO trip_owner_emails (email, trip_id, created_at) VALUES (?, ?, ?)').bind(email, id, created)
        );
        await db.batch(inserts);
      }
      return { data: null, error: null };
    }

    if (this.action === 'update') {
      const { assignments, binds } = await prepareUpdateValues('reisplannen', this.updateValue || {});
      const where = buildWhere('reisplannen', this.filters);
      const returning = this.returning ? ` RETURNING ${mapSelectColumns('reisplannen', this.returning)}` : '';
      const stmt = db.prepare(`UPDATE trips SET ${assignments.join(', ')}${where.clause}${returning}`).bind(...binds, ...where.binds);
      if (returning) {
        const res = await stmt.all<Row>();
        return { data: res.results.map((r) => normaliseOutRow('reisplannen', r)), error: null };
      }
      const res = await stmt.run();
      return { data: null, error: res.success ? null : { message: 'Update mislukt.' } };
    }

    if (this.action === 'delete') {
      const where = buildWhere('reisplannen', this.filters);
      const stmt = db.prepare(`DELETE FROM trips${where.clause}`).bind(...where.binds);
      const res = await stmt.run();
      return { data: null, error: res.success ? null : { message: 'Delete mislukt.' } };
    }

    return { data: null, error: null };
  }
}

export function createD1CompatClient() {
  return {
    from(table: string) {
      return new D1QueryBuilder(table);
    },
  };
}
