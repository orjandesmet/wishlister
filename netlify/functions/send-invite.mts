/// <reference types="node" />
// Emails someone a group manager invited who has no account yet.
//
// POST /.netlify/functions/send-invite with { groupId, email } and the manager's
// access token as "Authorization: Bearer …". The email itself is Supabase's
// "Invite user" auth email, so it goes out through the same sender as login emails.
//
// Sending it creates their account straight away, and the handle_new_account
// trigger turns the pending invite into a membership: they're in the group from
// now on, and the link in the email signs them in.
import { emailLocale } from "../lib/emailParts.ts";
import { message } from "../lib/respond.ts";
import { adminClient, signedInCaller, supabaseKeys } from "../lib/supabase.ts";

export default async (request: Request) => {
  if (request.method !== "POST") return message(405, "Method not allowed");

  const setup = supabaseKeys("Sending invite emails isn't set up yet.");
  if ("response" in setup) return setup.response;
  const { url, secretKey } = setup.keys;

  const { groupId, email } = (await request.json().catch(() => ({}))) as {
    groupId?: string;
    email?: string;
  };
  if (!groupId || !email) return message(400, "groupId and email are required");

  // Everything is checked as the manager (asCaller), so row-level security applies:
  // only a manager of the group can see its pending invites.
  const signedIn = await signedInCaller(request, setup.keys);
  if ("response" in signedIn) return signedIn.response;
  const { user, asCaller } = signedIn;

  const normalized = email.trim().toLowerCase();
  const { data: invite, error: inviteError } = await asCaller
    .from("group_invites")
    .select("email, groups(name)")
    .eq("group_id", groupId)
    .eq("email", normalized)
    .maybeSingle();
  if (!invite) {
    return message(
      404,
      "There's no pending invite for this email in your group",
      `group ${groupId}, account ${user.id}: ${inviteError?.message ?? "no row"}`,
    );
  }

  const { data: inviter, error: inviterError } = await asCaller
    .from("profiles")
    .select("display_name")
    .eq("account_id", user.id)
    .maybeSingle();

  if (!inviter) {
    console.warn(`No profile for account ${user.id}: ${inviterError?.message ?? "no row"}`);
  }

  const groupName = (invite.groups as unknown as { name: string } | null)?.name ?? "a group";
  const admin = adminClient(url, secretKey);
  // The new account starts in the inviter's language: the email is written in it,
  // and the app opens in it. They can switch on their account page.
  const locale = emailLocale(user.user_metadata.locale);
  const { error } = await admin.auth.admin.inviteUserByEmail(normalized, {
    // Available in the email template as {{ .Data.group_name }}, {{ .Data.invited_by }}
    // and {{ .Data.locale }}.
    data: {
      group_name: groupName,
      invited_by: inviter?.display_name ?? (locale === "nl" ? "Iemand" : "Someone"),
      locale,
      // A new account sees no "What's new" for what came before it (#194).
      whats_new_new_account: true,
    },
    redirectTo: new URL(request.url).origin,
  });
  if (error) {
    return message(
      502,
      error.message,
      `inviteUserByEmail failed: ${error.status ?? "?"} ${error.code ?? ""}`,
    );
  }

  return message(200, "sent");
};
