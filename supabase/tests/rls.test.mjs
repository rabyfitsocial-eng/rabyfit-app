// Prüft, dass jeder Nutzer nur seine eigenen Daten sieht (Row Level Security) und Konto-Löschen alles entfernt.
// Läuft ohne Server mit PGlite: npm run test:db
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
const db = new PGlite();
await db.exec(`create schema auth; create table auth.users(id uuid primary key);
create role anon; create role authenticated; create role service_role;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.uid', true),'')::uuid $$;
grant usage on schema auth to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;`);
const dir = new URL('../migrations/', import.meta.url);
for (const f of ['0001_init.sql', '0002_coach_limit.sql', '0003_user_data.sql', '0004_exercises.sql', '0007_meal_photo_limit.sql']) await db.exec(fs.readFileSync(new URL(f, dir), 'utf8'));
const A='11111111-1111-1111-1111-111111111111', B='22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users values ('${A}'),('${B}'); grant usage on schema public to authenticated, anon; grant select, insert, update, delete on public.user_data to anon; -- wie Supabase-Standard`);
const as = async (uid, role='authenticated') => db.exec(`reset role; select set_config('request.jwt.uid','${uid}',false); set role ${role};`);
const out = [];
const check = (name, ok) => { out.push(`${ok ? 'OK  ' : 'FAIL'} ${name}`); };
await as(A); await db.query(`insert into public.user_data(user_id,data,client_updated_at) values ($1,'{"who":"A"}',now())`,[A]);
await as(B); await db.query(`insert into public.user_data(user_id,data,client_updated_at) values ($1,'{"who":"B"}',now())`,[B]);
await as(A); let rows=(await db.query('select user_id, data from public.user_data')).rows;
check('A sieht nur eigene Zeile', rows.length===1 && rows[0].user_id===A);
await as(B); rows=(await db.query('select user_id from public.user_data')).rows;
check('B sieht nur eigene Zeile', rows.length===1 && rows[0].user_id===B);
await as(A); let r=await db.query(`update public.user_data set data='{"hack":1}' where user_id=$1`,[B]);
check('A kann B nicht ändern', r.affectedRows===0);
try { await db.query(`insert into public.user_data(user_id,data,client_updated_at) values ($1,'{}',now())`,[B]); check('A kann nicht als B schreiben', false);} catch { check('A kann nicht als B schreiben', true); }
r=await db.query(`delete from public.user_data where user_id=$1`,[B]); check('A kann B nicht löschen', r.affectedRows===0);
await as('', 'anon'); rows=(await db.query('select * from public.user_data')).rows; check('Nicht angemeldet sieht nichts', rows.length===0);
try { await db.query('select public.delete_my_account()'); check('Nicht angemeldet kann nichts löschen', false);} catch { check('Nicht angemeldet kann nichts löschen', true); }
await as(A); await db.query('select public.delete_my_account()');
await db.exec('reset role');
const users=(await db.query('select id from auth.users')).rows.map(x=>x.id);
const data=(await db.query('select user_id from public.user_data')).rows.map(x=>x.user_id);
check('Konto löschen: A und seine Daten weg, B bleibt', !users.includes(A) && users.includes(B) && !data.includes(A) && data.includes(B));

// Übungsbibliothek: alle lesen nur freigegebene, niemand schreibt aus der App
await db.exec(`reset role; insert into public.exercises(id,status,pattern,level) values ('ok1','freigegeben','squat','beginner'),('draft1','entwurf','squat','beginner'),('old1','veraltet','squat','beginner'); grant insert, update, delete on public.exercises to anon, authenticated; -- wie Supabase-Standard`);
await as('', 'anon'); rows=(await db.query('select id from public.exercises order by id')).rows.map(x=>x.id);
check('Bibliothek: Entwürfe sind unsichtbar', !rows.includes('draft1') && rows.includes('ok1') && rows.includes('old1'));
try { await db.query(`insert into public.exercises(id,status,pattern,level) values ('x','freigegeben','squat','beginner')`); check('Bibliothek: niemand kann aus der App Übungen anlegen', false);} catch { check('Bibliothek: niemand kann aus der App Übungen anlegen', true); }
await as(B); r=await db.query(`update public.exercises set status='entwurf' where id='ok1'`); check('Bibliothek: angemeldete Nutzer können nichts ändern', r.affectedRows===0);
r=await db.query(`delete from public.exercises where id='ok1'`); check('Bibliothek: angemeldete Nutzer können nichts löschen', r.affectedRows===0);
await db.exec(`reset role; update public.exercises set pattern='hinge' where id='ok1'`);
rows=(await db.query(`select version from public.exercises where id='ok1'`)).rows; check('Bibliothek: Änderung erhöht die Version', rows[0].version===2);

// Essensfotos: Limit pro Nutzer und für alle zusammen, zählen darf nur der Server
await db.exec(`reset role; insert into auth.users values ('${A}'); grant select on public.meal_photo_usage to authenticated;`);
const photo = async (uid, limit, total) => (await db.query('select public.meal_photo_take($1,$2,$3) ok', [uid, limit, total])).rows[0].ok;
check('Fotos: Limit pro Nutzer', (await photo(A,2,9)) && (await photo(A,2,9)) && !(await photo(A,2,9)));
check('Fotos: Limit für alle zusammen', (await photo(B,2,3)) && !(await photo(B,2,3)));
await as(B); rows=(await db.query('select user_id, count from public.meal_photo_usage')).rows;
check('Fotos: B sieht nur eigene Zählung', rows.length===1 && rows[0].user_id===B && rows[0].count===1);
try { await photo(B,99,99); check('Fotos: App kann nicht selbst zählen', false);} catch { check('Fotos: App kann nicht selbst zählen', true); }
console.log(out.join('\n'));
if (out.some((l) => l.startsWith('FAIL'))) process.exit(1);
