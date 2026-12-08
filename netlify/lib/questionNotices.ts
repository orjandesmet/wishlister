// Emails about anonymous questions on items (#100): the list's owner (or a child's
// parents) hears about a new question, and the one who asked hears about the
// answer. Never who asked: the database doesn't hand that out.
//
// The link opens the list with the item's questions open, where they can answer.
// See supabase/migrations/20261026160000_item_questions.sql.
//
// Like the digest, the texts live here instead of in src/i18n (which holds JSX).
import type { SupabaseClient } from "@supabase/supabase-js";
import { footerHtml, siteBase, textsFor, type EmailLocale } from "./emailParts.ts";
import { escapeHtml, type Email } from "./mail.ts";
import { sendClaimedNotices, type NoticeKind } from "./notices.ts";

/** One row of claim_question_notices(): one email. */
export type QuestionRow = {
  /** "changed": the answer was emailed before and has changed since. */
  kind: "question" | "answer" | "changed";
  question_id: string;
  item_id: string;
  item_name: string;
  list_id: string;
  list_name: string;
  question: string;
  answer: string | null;
  answerer_name: string | null;
  /** A question about the recipient's own list, not their child's. */
  own_list: boolean;
  email: string;
  locale: string;
  /**
   * About a suggestion (#191): the question went to its suggester, and an answer
   * comes from "the suggester", without a name. Missing before migration 20261208120000.
   */
  suggestion?: boolean;
};

type Texts = {
  questionSubject: (item: string) => string;
  /** `item` and `list` come escaped for the HTML version. */
  asked: (item: string, list: string, ownList: boolean) => string;
  /** A question about something you suggested for someone else's list. */
  askedSuggestion: (item: string, list: string) => string;
  /** Who answered a question about a suggestion. */
  suggester: string;
  answerSubject: (item: string) => string;
  answered: (item: string, list: string, answerer: string | null) => string;
  changedSubject: (item: string) => string;
  changed: (item: string, list: string, answerer: string | null) => string;
  question: string;
  answer: string;
  openToAnswer: string;
  open: string;
  questionFooter: string;
  suggestionFooter: string;
  answerFooter: string;
};

const texts: Record<EmailLocale, Texts> = {
  en: {
    questionSubject: (item) => `Someone has a question about "${item}"`,
    asked: (item, list, ownList) =>
      ownList
        ? `Someone asked a question about ${item} on your wishlist.`
        : `Someone asked a question about ${item} on ${list}'s wishlist.`,
    askedSuggestion: (item, list) =>
      `Someone asked a question about ${item}, which you suggested for ${list}'s wishlist.`,
    suggester: "The suggester",
    answerSubject: (item) => `Your question about "${item}" was answered`,
    answered: (item, list, answerer) =>
      `${answerer ?? list} answered your question about ${item} on ${list}'s wishlist.`,
    changedSubject: (item) => `The answer to your question about "${item}" changed`,
    changed: (item, list, answerer) =>
      `${answerer ?? list} changed the answer to your question about ${item} on ${list}'s wishlist.`,
    question: "Question",
    answer: "Answer",
    openToAnswer: "Answer in Wishlister",
    open: "Open the list",
    questionFooter:
      "Questions are anonymous: nobody sees who asked. Your answer shows with your name.",
    suggestionFooter:
      "Questions are anonymous: nobody sees who asked. Your answer shows as from the suggester, without your name.",
    answerFooter: "You get this email because you asked this question in Wishlister.",
  },
  nl: {
    questionSubject: (item) => `Iemand heeft een vraag over "${item}"`,
    asked: (item, list, ownList) =>
      ownList
        ? `Iemand heeft een vraag gesteld over ${item} op je verlanglijstje.`
        : `Iemand heeft een vraag gesteld over ${item} op het verlanglijstje van ${list}.`,
    askedSuggestion: (item, list) =>
      `Iemand heeft een vraag gesteld over ${item}, dat jij voorstelde voor het verlanglijstje van ${list}.`,
    suggester: "Wie het voorstelde",
    answerSubject: (item) => `Je vraag over "${item}" is beantwoord`,
    answered: (item, list, answerer) =>
      `${answerer ?? list} heeft je vraag over ${item} op het verlanglijstje van ${list} beantwoord.`,
    changedSubject: (item) => `Het antwoord op je vraag over "${item}" is aangepast`,
    changed: (item, list, answerer) =>
      `${answerer ?? list} heeft het antwoord op je vraag over ${item} op het verlanglijstje van ${list} aangepast.`,
    question: "Vraag",
    answer: "Antwoord",
    openToAnswer: "Antwoorden in Wishlister",
    open: "Lijstje openen",
    questionFooter:
      "Vragen zijn anoniem: niemand ziet wie ze stelde. Je antwoord staat er met je naam bij.",
    suggestionFooter:
      "Vragen zijn anoniem: niemand ziet wie ze stelde. Je antwoord staat er zonder je naam bij, als antwoord van wie het voorstelde.",
    answerFooter: "Je krijgt deze e-mail omdat je deze vraag gesteld hebt in Wishlister.",
  },
};

/** The question, or the answer, as a quote. */
function quoteHtml(label: string, text: string) {
  const lines = escapeHtml(text).replaceAll("\n", "<br>");
  return `<p style="margin:0 0 4px;color:#666;font-size:13px">${label}</p><blockquote style="margin:0 0 16px;padding:8px 12px;border-left:3px solid #ccc">${lines}</blockquote>`;
}

/** One email per row. `siteUrl` is where the app runs, for the link. */
export function buildQuestionEmails(rows: QuestionRow[], siteUrl: string): Email[] {
  const site = siteBase(siteUrl);
  return rows.map((row) => {
    const t = textsFor(texts, row.locale);
    const link = `${site}/lists/${row.list_id}?questions=${row.item_id}`;
    const item = `<strong>${escapeHtml(row.item_name)}</strong>`;
    const list = escapeHtml(row.list_name);

    if (row.kind === "question") {
      const asked = (itemText: string, listText: string) =>
        row.suggestion
          ? t.askedSuggestion(itemText, listText)
          : t.asked(itemText, listText, row.own_list);
      const footer = row.suggestion ? t.suggestionFooter : t.questionFooter;
      return {
        to: row.email,
        subject: t.questionSubject(row.item_name),
        html: [
          `<p>${asked(item, list)}</p>`,
          quoteHtml(t.question, row.question),
          `<p><a href="${link}">${t.openToAnswer}</a></p>`,
          footerHtml(footer),
        ].join("\n"),
        text: [
          asked(`"${row.item_name}"`, row.list_name),
          `${t.question}: ${row.question}`,
          `${t.openToAnswer}: ${link}`,
          footer,
        ].join("\n\n"),
      };
    }
    // About a suggestion, never a name: the suggester stays anonymous.
    const answererName = row.suggestion ? t.suggester : row.answerer_name;
    const answerer = answererName ? escapeHtml(answererName) : null;
    const changed = row.kind === "changed";
    const intro = changed ? t.changed : t.answered;
    return {
      to: row.email,
      subject: changed ? t.changedSubject(row.item_name) : t.answerSubject(row.item_name),
      html: [
        `<p>${intro(item, list, answerer)}</p>`,
        quoteHtml(t.question, row.question),
        quoteHtml(t.answer, row.answer ?? ""),
        `<p><a href="${link}">${t.open}</a></p>`,
        footerHtml(t.answerFooter),
      ].join("\n"),
      text: [
        intro(`"${row.item_name}"`, row.list_name, answererName),
        `${t.question}: ${row.question}`,
        `${t.answer}: ${row.answer ?? ""}`,
        `${t.open}: ${link}`,
        t.answerFooter,
      ].join("\n\n"),
    };
  });
}

/** The questions of these rows, either those asked (`answers` false) or those answered. */
function questionIds(rows: QuestionRow[], answers: boolean) {
  return [
    ...new Set(
      rows.filter((row) => (row.kind !== "question") === answers).map((row) => row.question_id),
    ),
  ];
}

/**
 * Mails everyone who hasn't heard about a new question or answer yet (see
 * sendClaimedNotices). `admin` is a client with the secret key.
 */
export function sendQuestionNotices(
  admin: SupabaseClient,
  siteUrl: string,
): Promise<{ sent: number; errors: string[] }> {
  return sendClaimedNotices<QuestionRow>(admin, {
    claim: "claim_question_notices",
    rows: "questions",
    build: (rows) => buildQuestionEmails(rows, siteUrl),
    release: (rows) => [
      "release_question_notices",
      { question_ids: questionIds(rows, false), answer_ids: questionIds(rows, true) },
    ],
  });
}

export const questionNotices: NoticeKind = { what: "question emails", send: sendQuestionNotices };
