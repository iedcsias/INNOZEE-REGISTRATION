import { Pool } from 'pg';

function intEnv(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

export function getInitialConfig() {
  return {
    event: (process.env.EVENT_NAME || 'Event Registration').trim(),
    upi: (process.env.EVENT_UPI_ID || '').trim(),
    qrMode: 'upload',
    qrFiles: {},
    entryOpen: true,
    treasureHuntOpen: true,
    fees: {
      student: {
        food: intEnv('FEE_STUDENT_FOOD', 199),
        nofood: intEnv('FEE_STUDENT_NOFOOD', 99),
      },
      general: {
        food: intEnv('FEE_GENERAL_FOOD', 249),
        nofood: intEnv('FEE_GENERAL_NOFOOD', 149),
      },
    },
  };
}

export function getEnvConfig() {
  const {
    ADMIN_PASSWORD,
    SESSION_SECRET,
    DATABASE_URL,
    SUPABASE_URL,
    SUPABASE_SERVICE_KEY,
    SUPABASE_BUCKET,
  } = process.env;
  const local = !DATABASE_URL;

  if (
    !ADMIN_PASSWORD ||
    ADMIN_PASSWORD.length < 8 ||
    (!local && (!SUPABASE_URL || !SUPABASE_SERVICE_KEY))
  ) {
    throw new Error(
      'Set ADMIN_PASSWORD (8+ chars). Supabase mode also requires DATABASE_URL, SUPABASE_URL and SUPABASE_SERVICE_KEY.'
    );
  }

  return {
    adminPassword: ADMIN_PASSWORD,
    sessionSecret: SESSION_SECRET && SESSION_SECRET.length >= 16 ? SESSION_SECRET : ADMIN_PASSWORD,
    databaseUrl: DATABASE_URL || '',
    supabaseUrl: (SUPABASE_URL || '').replace(/\/$/, ''),
    supabaseKey: SUPABASE_SERVICE_KEY || '',
    supabaseBucket: (SUPABASE_BUCKET || 'ids').trim() || 'ids',
    local,
  };
}

async function initPool() {
  const env = getEnvConfig();
  let pool;

  if (env.local) {
    const { PGlite } = await import('@electric-sql/pglite');
    const pg = new PGlite('./localdata');
    pool = {
      query: async (text, params) => {
        const res = await pg.query(text, params);
        return {
          rows: res.rows,
          rowCount: /^\s*select/i.test(text)
            ? res.rows.length
            : (res.affectedRows ?? res.rows.length),
        };
      },
    };
    console.log('Local mode: data is saved in ./localdata');
  } else {
    pool = new Pool({
      connectionString: env.databaseUrl,
      ssl: { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
  }

  const queries = [
    `CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT)`,
    `CREATE TABLE IF NOT EXISTS volunteers(code TEXT PRIMARY KEY, name TEXT, points INT DEFAULT 0, discount_pct INT DEFAULT 0)`,
    `ALTER TABLE volunteers ADD COLUMN IF NOT EXISTS discount_pct INT DEFAULT 0`,
    `CREATE TABLE IF NOT EXISTS regs(
      uid TEXT PRIMARY KEY,
      category TEXT,
      name TEXT,
      email TEXT,
      phone TEXT,
      place TEXT,
      college TEXT,
      department TEXT,
      occupation TEXT,
      food INT,
      bus INT DEFAULT 0,
      referral TEXT,
      txn TEXT,
      amount INT,
      photo TEXT,
      payment_photo TEXT,
      paid INT DEFAULT 0,
      checked_in INT DEFAULT 0,
      checked_at TIMESTAMPTZ,
      created TIMESTAMPTZ DEFAULT now()
    )`,
    `ALTER TABLE regs ADD COLUMN IF NOT EXISTS payment_photo TEXT`,
    `ALTER TABLE regs ADD COLUMN IF NOT EXISTS bus INT DEFAULT 0`,
    `ALTER TABLE regs ADD COLUMN IF NOT EXISTS department TEXT`,
    `CREATE TABLE IF NOT EXISTS treasure_hunt_regs(
      uid TEXT PRIMARY KEY,
      team_name TEXT,
      leader_name TEXT,
      leader_phone TEXT,
      leader_email TEXT,
      place TEXT,
      college TEXT,
      participants INT,
      member2 TEXT,
      member2_phone TEXT,
      member3 TEXT,
      member3_phone TEXT,
      member4 TEXT,
      member4_phone TEXT,
      bus INT DEFAULT 0,
      txn TEXT,
      payment_photo TEXT,
      agreed INT DEFAULT 1,
      paid INT DEFAULT 0,
      checked_in INT DEFAULT 0,
      checked_at TIMESTAMPTZ,
      created TIMESTAMPTZ DEFAULT now()
    )`,
    `ALTER TABLE treasure_hunt_regs ADD COLUMN IF NOT EXISTS checked_in INT DEFAULT 0`,
    `ALTER TABLE treasure_hunt_regs ADD COLUMN IF NOT EXISTS checked_at TIMESTAMPTZ`,
    `ALTER TABLE treasure_hunt_regs ADD COLUMN IF NOT EXISTS college TEXT`,
    `ALTER TABLE treasure_hunt_regs ADD COLUMN IF NOT EXISTS member2_phone TEXT`,
    `ALTER TABLE treasure_hunt_regs ADD COLUMN IF NOT EXISTS member3_phone TEXT`,
    `ALTER TABLE treasure_hunt_regs ADD COLUMN IF NOT EXISTS member4_phone TEXT`,
    `CREATE TABLE IF NOT EXISTS stall_regs(
      uid TEXT PRIMARY KEY,
      name TEXT,
      place TEXT,
      contact TEXT,
      business_name TEXT,
      business_category TEXT,
      business_duration TEXT,
      business_about TEXT,
      electricity INT DEFAULT 0,
      additional_requirements TEXT,
      created TIMESTAMPTZ DEFAULT now()
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS u_th_email ON treasure_hunt_regs(lower(leader_email))`,
    `CREATE UNIQUE INDEX IF NOT EXISTS u_th_phone ON treasure_hunt_regs(leader_phone)`,
    `CREATE UNIQUE INDEX IF NOT EXISTS u_th_txn ON treasure_hunt_regs(lower(txn))`,
    `CREATE UNIQUE INDEX IF NOT EXISTS u_email ON regs(lower(email))`,
    `CREATE UNIQUE INDEX IF NOT EXISTS u_phone ON regs(phone)`,
    `CREATE UNIQUE INDEX IF NOT EXISTS u_txn ON regs(lower(txn))`,
  ];

  for (const q of queries) {
    await pool.query(q);
  }

  // Enable Row Level Security on Supabase/Postgres so PostgREST anon key cannot access tables directly
  if (!env.local) {
    for (const tbl of ['settings', 'volunteers', 'regs', 'treasure_hunt_regs', 'stall_regs']) {
      await pool.query(`ALTER TABLE ${tbl} ENABLE ROW LEVEL SECURITY`).catch(() => {});
    }

    await fetch(`${env.supabaseUrl}/storage/v1/bucket`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.supabaseKey}`,
        apikey: env.supabaseKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: env.supabaseBucket,
        name: env.supabaseBucket,
        public: false,
      }),
    }).catch(() => {});
  }

  // Seed initial settings in DB if none exist yet
  const existing = await pool.query("SELECT v FROM settings WHERE k='cfg'");
  if (!existing.rows[0]) {
    await pool.query(
      "INSERT INTO settings(k, v) VALUES('cfg', $1) ON CONFLICT(k) DO NOTHING",
      [JSON.stringify(getInitialConfig())]
    );
  }

  return pool;
}

export async function getPool() {
  if (!globalThis.__eventRegInitPromise) {
    globalThis.__eventRegInitPromise = initPool().catch((err) => {
      globalThis.__eventRegInitPromise = null;
      throw err;
    });
  }
  return globalThis.__eventRegInitPromise;
}

export async function getSettings() {
  const pool = await getPool();
  const r = await pool.query("SELECT v FROM settings WHERE k='cfg'");
  if (!r.rows[0]) {
    return getInitialConfig();
  }
  const parsed = JSON.parse(r.rows[0].v);
  const base = getInitialConfig();
  return {
    ...base,
    ...parsed,
    fees: {
      student: { ...base.fees.student, ...(parsed.fees?.student || {}) },
      general: { ...base.fees.general, ...(parsed.fees?.general || {}) },
    },
    qrFiles: parsed.qrFiles || {},
  };
}
