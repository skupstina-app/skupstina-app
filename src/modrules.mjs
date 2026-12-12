// Rules for muting and banning chat accounts (users.banned_until, ms). Used by the chat room and the admin menu; tested in test/.
/** A ban has no end: banned_until this far away (1 Jan 2100). A mute is banned_until = now + MUTE_MIN minutes. */
export const BAN_FOREVER = 4102444800000;
export const MUTE_MIN = [15, 60, 1440];
/** Raise banned_until to ?1 for account ?2, only if that is more than a minute later than what is there now. A mute never shortens a longer
 *  mute or a ban, and a double tap (or two moderators at once) changes nothing the second time, so it is applied and logged once. */
/** An account whose word counts in reports and crowd answers: signed in with Google and without a password (the email is
 *  proved). Watching time can't make one: the page reports it, so a script can fake it, and email + password accounts cost
 *  nothing — a few fresh ones must not be able to hide messages, ban someone or settle an opomena. */
export const trusted = (u) => !!u && !!u.sub && !u.pw;
export const RAISE_SQL = "UPDATE users SET banned_until=?1 WHERE id=?2 AND COALESCE(CAST(banned_until AS INTEGER),0)<?1-60000";
