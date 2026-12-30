// Replies to Poruke: the super admin answers a message in Admin meni → Poruke; the person who sent it (signed in at the time)
// sees the answer once, behind the envelope in the header (25-info.js / 26-odgovor.js), and gets a push if a device of his has push on.
// D1 messages gains: uid (account that sent it, null = not signed in), reply, reply_at, read_at (when he closed it).
// Pure helpers here are tested in test/odgovor.test.mjs; the routes are called from worker.js and admin.js.
import { json } from "./util.mjs";
import { sendPush } from "./push.mjs";

export const REPLY_MAX = 2000;

let cols = false;
export async function ensureMsgCols(env) {
  if (cols) return;
  for (const c of ["uid INTEGER", "reply TEXT", "reply_at TEXT", "read_at TEXT"]) try { await env.DB.prepare("ALTER TABLE messages ADD COLUMN " + c).run(); } catch (e) { } // already there
  try { await env.DB.prepare("CREATE INDEX IF NOT EXISTS messages_uid ON messages(uid)").run(); } catch (e) { }
  cols = true;
}

/** The reply text as it is saved: trimmed, at most REPLY_MAX, "" when there is nothing to send. */
export const cleanReply = (s) => String(s ?? "").replace(/\r\n?/g, "\n").trim().slice(0, REPLY_MAX);

/** One message for the admin page: only what the page shows (no ip hash); `from` is the sender's account, if any. */
export const adminRow = (r, seen) => ({
  id: r.id, at: r.at, kind: r.kind, msg: r.msg, mail: r.mail || null,
  from: r.uid && r.uname != null ? { id: r.uid, name: r.uname, color: r.ucolor ?? 0, avatar: r.uavatar || null } : null,
  reply: r.reply || null, replyAt: r.reply_at || null, readAt: r.read_at || null, nw: r.id > (seen || 0) ? 1 : 0,
});

/** What the sender's page gets: his own unread replies, oldest first. */
export const userRow = (r) => ({ id: r.id, kind: r.kind, msg: r.msg, reply: r.reply, at: r.reply_at });

/** Which messages an admin with Poruke has opened: import_state key, one per admin (the super admin keeps the old key, and an
 *  admin who never opened Poruke starts from what the super admin has read). SEEN_SQL → {v}, bind: the key. */
export const porSeen = (who) => who.super ? "por_seen" : "por_seen:" + who.email;
export const SEEN_SQL = "SELECT COALESCE((SELECT v FROM import_state WHERE k=?),(SELECT v FROM import_state WHERE k='por_seen'),'0') v";
export const ADMIN_SQL = "SELECT m.id,m.at,m.kind,m.msg,m.mail,m.uid,m.reply,m.reply_at,m.read_at,u.name uname,u.color ucolor,u.avatar uavatar FROM messages m LEFT JOIN users u ON u.id=m.uid ORDER BY m.id DESC LIMIT 300";

/** Admin: save (or change) the reply to message `id`; only messages from an account can be answered here. Returns an error code or "". */
export async function saveReply(env, id, text) {
  await ensureMsgCols(env);
  const t = cleanReply(text);
  if (!t) return "empty";
  const m = await env.DB.prepare("SELECT id,uid,kind FROM messages WHERE id=?").bind(id).first();
  if (!m) return "gone";
  if (!m.uid) return "anon";
  await env.DB.prepare("UPDATE messages SET reply=?, reply_at=?, read_at=NULL WHERE id=?").bind(t, new Date().toISOString(), id).run();
  if (env.VAPID_JWK) {
    const { results } = await env.DB.prepare("SELECT endpoint,p256dh,auth FROM push_subs WHERE uid=? LIMIT 10").bind(m.uid).all().catch(() => ({ results: [] }));
    const b = m.kind === "predlog" ? "Stigao je odgovor na tvoj predlog." : "Stigao je odgovor na tvoju poruku.";
    for (const s of results) try { await sendPush(env, s, { t: "Skupština app", b, tag: "odg", url: "/#odgovor" }); } catch (e) { /* skip this device */ }
  }
  return "";
}

/** /api/odgovor: GET → the signed-in person's unread replies; POST {id} → that one is read (it won't show again). */
export async function odgovorRoute(req, env, me) {
  if (!me) return json({ ok: true, items: [] });
  await ensureMsgCols(env);
  if (req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    if (Number.isInteger(b.id)) await env.DB.prepare("UPDATE messages SET read_at=? WHERE id=? AND uid=? AND read_at IS NULL").bind(new Date().toISOString(), b.id, me.id).run();
  }
  const { results } = await env.DB.prepare("SELECT id,kind,msg,reply,reply_at FROM messages WHERE uid=? AND reply IS NOT NULL AND read_at IS NULL ORDER BY reply_at LIMIT 20").bind(me.id).all();
  return json({ ok: true, items: results.map(userRow) }, 200, { "cache-control": "no-store" });
}
