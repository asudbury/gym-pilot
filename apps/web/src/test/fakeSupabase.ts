type Row = Record<string, unknown>
type Action = 'select' | 'insert' | 'update' | 'delete'

/** An in-memory database for service tests. */
export type FakeDatabase = {
  tables: Record<string, Row[]>
  /** Rejects matching requests, for example `insert workout_plan`. */
  failOn: Set<string>
  /** Accepts matching requests but changes nothing, as a missing access rule does. */
  blocked: Set<string>
  /** Tables whose rows go when the row they point to is deleted. */
  cascades: Array<{ parent: string; child: string; column: string }>
}

/** Creates an empty database. */
export function createFakeDatabase(): FakeDatabase {
  return { tables: {}, failOn: new Set(), blocked: new Set(), cascades: [] }
}

function removeRows(db: FakeDatabase, table: string, removed: Row[]) {
  db.tables[table] = (db.tables[table] ?? []).filter(
    (row) => !removed.includes(row),
  )
  for (const { parent, child, column } of db.cascades) {
    if (parent === table && removed.length > 0) {
      const ids = removed.map((row) => row.id)
      const children = (db.tables[child] ?? []).filter((row) =>
        ids.includes(row[column]),
      )
      removeRows(db, child, children)
    }
  }
}

/** A Supabase client over `db`, covering the calls the services make. */
export function createFakeClient(db: FakeDatabase, userId = 'user-1') {
  const from = (table: string) => {
    let action: Action = 'select'
    let payload: Row[] = []
    let single = false
    const filters: Array<(row: Row) => boolean> = []

    const run = () => {
      const request = `${action} ${table}`
      if (db.failOn.has(request)) {
        return { data: null, error: new Error(`${request} failed`) }
      }

      const stored = db.tables[table] ?? []
      let result: Row[]
      if (action === 'insert') {
        const added = payload.map((row) => ({
          id: crypto.randomUUID(),
          ...row,
        }))
        const next = [...stored, ...added]
        if (new Set(next.map((row) => row.id)).size < next.length) {
          return { data: null, error: new Error('duplicate key') }
        }
        db.tables[table] = next
        result = added
      } else {
        result = db.blocked.has(request)
          ? []
          : stored.filter((row) => filters.every((filter) => filter(row)))
        if (action === 'delete') {
          removeRows(db, table, result)
        }
        if (action === 'update') {
          result.forEach((row) => Object.assign(row, payload[0]))
        }
      }
      return { data: single ? (result[0] ?? null) : result, error: null }
    }

    const start = (next: Action, rows: Row[] = []) => {
      action = next
      payload = rows
      return query
    }
    const query = {
      select: () => query,
      insert: (rows: Row | Row[]) =>
        start('insert', Array.isArray(rows) ? rows : [rows]),
      update: (values: Row) => start('update', [values]),
      delete: () => start('delete'),
      eq: (column: string, value: unknown) => {
        filters.push((row) => row[column] === value)
        return query
      },
      is: (column: string, value: unknown) => {
        filters.push((row) => (row[column] ?? null) === value)
        return query
      },
      in: (column: string, values: unknown[]) => {
        filters.push((row) => values.includes(row[column]))
        return query
      },
      order: () => query,
      maybeSingle: () => {
        single = true
        return query
      },
      then: (resolve: (result: unknown) => void) => resolve(run()),
    }
    return query
  }

  return {
    auth: {
      getUser: async () => ({ data: { user: { id: userId } }, error: null }),
    },
    from,
  }
}
