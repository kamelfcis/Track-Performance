import pg from 'pg'
import {AsyncLocalStorage} from 'node:async_hooks'
const scope=new AsyncLocalStorage()
const embedded=process.env.NODE_ENV==='test'
if(!embedded&&!process.env.DATABASE_URL)throw Error('DATABASE_URL required')
const db=embedded?new (await import('@electric-sql/pglite')).PGlite():new pg.Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000})
await (embedded?db.exec.bind(db):db.query.bind(db))(`
BEGIN;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,admin INT DEFAULT 0,enabled INT DEFAULT 1,salt TEXT,pw BYTEA,invite TEXT UNIQUE,until BIGINT,fail INTEGER DEFAULT 0,locked BIGINT DEFAULT 0,rowid BIGSERIAL);
CREATE TABLE IF NOT EXISTS sessions(sid TEXT PRIMARY KEY,uid TEXT REFERENCES users,expires BIGINT,seen BIGINT);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS persistent BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS athletes(id TEXT PRIMARY KEY,name TEXT,club TEXT,coach TEXT REFERENCES users,medical INTEGER,note TEXT,version INTEGER DEFAULT 1,photo TEXT,rowid BIGSERIAL);
CREATE UNIQUE INDEX IF NOT EXISTS athlete_number ON athletes(rowid);
CREATE TABLE IF NOT EXISTS tests(id TEXT PRIMARY KEY,name TEXT,unit TEXT,up INTEGER,rowid BIGSERIAL);
ALTER TABLE tests ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tests ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1;
ALTER TABLE tests DROP CONSTRAINT IF EXISTS tests_name_key;
CREATE UNIQUE INDEX IF NOT EXISTS active_test_name ON tests(lower(name)) WHERE NOT archived;
DROP INDEX IF EXISTS test_lower_name;
CREATE TABLE IF NOT EXISTS player_training(
 id TEXT PRIMARY KEY,athlete TEXT NOT NULL REFERENCES athletes,kind TEXT NOT NULL,day TEXT NOT NULL,
 payload JSONB NOT NULL,revision INTEGER NOT NULL DEFAULT 1,updated BIGINT NOT NULL,actor TEXT NOT NULL REFERENCES users,
 removed BOOLEAN NOT NULL DEFAULT FALSE);
CREATE INDEX IF NOT EXISTS player_training_period ON player_training(athlete,kind,day) WHERE NOT removed;
CREATE UNIQUE INDEX IF NOT EXISTS player_week ON player_training(athlete,day) WHERE kind='session' AND NOT removed;
CREATE UNIQUE INDEX IF NOT EXISTS player_goal_target ON player_training(athlete,day,(payload->>'test')) WHERE kind='goal' AND NOT removed;
CREATE TABLE IF NOT EXISTS results(id TEXT PRIMARY KEY,athlete TEXT REFERENCES athletes,test TEXT REFERENCES tests,uid TEXT REFERENCES users,value DOUBLE PRECISION CHECK(value>0),time BIGINT,version INTEGER,received BIGINT);
ALTER TABLE results ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1;
ALTER TABLE results ADD COLUMN IF NOT EXISTS original_value DOUBLE PRECISION;
ALTER TABLE results ADD COLUMN IF NOT EXISTS deleted BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS timeline ON results(athlete,time DESC);
ALTER TABLE tests ADD COLUMN IF NOT EXISTS updated BIGINT;
CREATE TABLE IF NOT EXISTS audit(time BIGINT,actor TEXT,event TEXT,target TEXT);
UPDATE tests SET updated=(SELECT MAX(time) FROM audit WHERE target=tests.id AND event IN ('create test','test edit','test restore')) WHERE updated IS NULL;
ALTER TABLE audit ADD COLUMN IF NOT EXISTS seq BIGSERIAL;
ALTER TABLE audit ADD COLUMN IF NOT EXISTS who TEXT;
ALTER TABLE audit ADD COLUMN IF NOT EXISTS subject TEXT;
ALTER TABLE audit ADD COLUMN IF NOT EXISTS changed TEXT;
ALTER TABLE audit ADD COLUMN IF NOT EXISTS changes JSONB;
CREATE INDEX IF NOT EXISTS audit_player ON audit(target,seq DESC);
CREATE UNIQUE INDEX IF NOT EXISTS audit_sequence ON audit(seq);
UPDATE audit SET who=u.name FROM users u WHERE audit.actor=u.id AND audit.who IS NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS resetting BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS can_injuries integer NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS can_edit integer NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS can_add integer NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN IF NOT EXISTS removed integer NOT NULL DEFAULT 0;
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS bio JSONB NOT NULL DEFAULT '{}';
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS health JSONB NOT NULL DEFAULT '{}';
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1;
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS profile_links(
 athlete TEXT PRIMARY KEY REFERENCES athletes, issuer TEXT NOT NULL REFERENCES users,
 version INTEGER NOT NULL, revision INTEGER NOT NULL, secret TEXT UNIQUE, viewer TEXT UNIQUE,
 minutes INT NOT NULL, expires BIGINT NOT NULL
);
ALTER TABLE profile_links ADD COLUMN IF NOT EXISTS training BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE profile_links ADD COLUMN IF NOT EXISTS visibility JSONB;
CREATE TABLE IF NOT EXISTS nutrition (
 athlete TEXT PRIMARY KEY REFERENCES athletes, details JSONB NOT NULL, revision INTEGER NOT NULL, updated BIGINT NOT NULL, actor TEXT NOT NULL REFERENCES users);
CREATE TABLE IF NOT EXISTS nutrition_files (
 id TEXT PRIMARY KEY, athlete TEXT NOT NULL REFERENCES athletes, filename TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL,
 purpose TEXT NOT NULL, created BIGINT NOT NULL, actor TEXT NOT NULL REFERENCES users);
CREATE INDEX IF NOT EXISTS nutrition_files_owner ON nutrition_files(athlete,created DESC);
CREATE TABLE IF NOT EXISTS body_readings(
 seq BIGSERIAL PRIMARY KEY,athlete TEXT NOT NULL REFERENCES athletes,day TEXT NOT NULL,
 measurements JSONB NOT NULL,legacy BOOLEAN NOT NULL DEFAULT FALSE,actor TEXT NOT NULL REFERENCES users,created BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS body_timeline ON body_readings(athlete,day,seq);
CREATE UNIQUE INDEX IF NOT EXISTS body_import ON body_readings(athlete) WHERE legacy;
INSERT INTO body_readings(athlete,day,measurements,legacy,actor,created)
 SELECT athlete,to_char(to_timestamp(updated/1000.0) AT TIME ZONE 'Africa/Cairo','YYYY-MM-DD'),
 jsonb_build_object('weight',details->>'weight','height',details->>'height','bmi',details->>'bmi','smm',details->>'smm','pbf',details->>'pbf','bfm',details->>'bfm','ffm',details->>'ffm'),TRUE,actor,updated
 FROM nutrition n WHERE NOT EXISTS(SELECT 1 FROM body_readings r WHERE r.athlete=n.athlete)
 AND concat(details->>'weight',details->>'height',details->>'smm',details->>'pbf',details->>'bfm',details->>'ffm')<>'' ON CONFLICT DO NOTHING;
ALTER TABLE users ADD COLUMN IF NOT EXISTS rights JSONB NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'custom';
UPDATE users SET rights='{"injuries":true}'::jsonb || rights WHERE can_injuries=1 AND admin=0 AND removed=0 AND NOT (rights ? 'injuries');
CREATE TABLE IF NOT EXISTS specialists(uid TEXT REFERENCES users, athlete TEXT REFERENCES athletes, overrides JSONB DEFAULT '{}', PRIMARY KEY(uid,athlete));
CREATE INDEX IF NOT EXISTS specialists_by_player ON specialists(athlete);
CREATE TABLE IF NOT EXISTS alerts(id BIGSERIAL PRIMARY KEY,recipient TEXT REFERENCES users,actor TEXT,kind TEXT,athlete TEXT,stamp BIGINT,seen BOOLEAN DEFAULT FALSE,amount INT DEFAULT 1);
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS focus TEXT;
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS audit_seq BIGINT;
CREATE INDEX IF NOT EXISTS inbox ON alerts(recipient,id DESC);
ALTER TABLE users ADD COLUMN IF NOT EXISTS muted JSONB DEFAULT '[]';
CREATE TABLE IF NOT EXISTS devices(endpoint TEXT PRIMARY KEY,uid TEXT REFERENCES users,subscription JSONB);
CREATE TABLE IF NOT EXISTS push_keys(id INTEGER PRIMARY KEY, keys JSONB);
COMMIT;`)
async function query(sql,args){
 let i=0
 return (scope.getStore()||db).query(sql.replaceAll('?',()=>'$'+(++i)),args)
}
export async function all(sql,...args){
 const {rows}=await query(sql,args)
 for(const row of rows)for(const k of ['time','expires','until','locked'])if(row[k]!=null)row[k]=Number(row[k])
 return rows
}
export async function one(sql,...args){return (await all(sql,...args))[0]}
export async function run(sql,...args){const r=await query(sql,args);return r.rowCount??r.affectedRows}
export async function transaction(fn){
 if(embedded)return db.transaction(c=>scope.run(c,fn))
 const c=await db.connect()
 try{await c.query('BEGIN');const out=await scope.run(c,fn);await c.query('COMMIT');return out}
 catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}
export const close=()=>embedded?db.close():db.end()
