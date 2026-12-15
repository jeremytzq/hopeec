import type { RosterPerson, WeeklyPlan } from "./types";
import { chainSecondServiceTimes, chainTimes, displayTime, displayTimeCompact, displayTimeWithMeridiem, dualServiceSummary, isTwoServiceWeek } from "./utils/time";
import { richTextToPlainText, styleRichText } from "./utils/richText";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Outlook renders pasted HTML through Word's engine, which does not reliably
// cascade font-family/size from a wrapping element down into <table>/<td>/<th> -
// every text-bearing tag below sets this explicitly rather than relying on inheritance.
const FONT = "font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#000000;";
const TABLE_STYLE = `border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%;${FONT}"`;

function rich(html: string): string {
  return styleRichText(html, FONT);
}

export function buildEmailHtml(plan: WeeklyPlan): string {
  const { times: segTimes } = chainTimes(plan.startTime, plan.segments);
  const second = isTwoServiceWeek(plan) ? chainSecondServiceTimes(plan.secondStartTime, plan.segments) : null;
  const startLabel = displayTimeWithMeridiem(plan.serviceClockTime || plan.startTime).replace(" ", "");
  // One service: the Services cell stays the public clock. Two services: the
  // overview table is a single centred line; each team table stacks the same
  // two starts with one <br> and no blank line between them.
  const servicesOneLine = (second && dualServiceSummary(plan.startTime, second.startTime)) || startLabel;
  const servicesStacked = second
    ? `1st Svc ${esc(displayTimeCompact(plan.startTime))}<br>2nd Svc ${esc(displayTimeCompact(second.startTime))}`
    : startLabel;

  const parts: string[] = [];
  parts.push(`<p style="${FONT}">Hi ${esc(plan.teamGreetingName)},</p>`);
  parts.push(`<p style="${FONT}">&nbsp;</p>`);
  if (plan.introNote && plan.introNote !== "<br>") {
    parts.push(`<div style="${FONT}">${rich(plan.introNote)}</div>`);
    parts.push(`<p style="${FONT}">&nbsp;</p>`);
  }

  parts.push(`<table ${TABLE_STYLE}>`);
  parts.push(
    `<tr><th style="${FONT}background:#f2f2f2;font-weight:bold">Services</th><th style="${FONT}background:#f2f2f2;font-weight:bold">Overview</th><th style="${FONT}background:#f2f2f2;font-weight:bold">Holy Communion?</th></tr>`
  );
  parts.push(
    second
      ? `<tr><td rowspan="2" align="center" valign="middle" style="${FONT}text-align:center;vertical-align:middle;font-weight:bold;white-space:nowrap">${esc(servicesOneLine)}</td><td style="${FONT}">Service Title: &nbsp; ${esc(plan.sermonTitle)}</td><td rowspan="2" align="center" valign="middle" style="${FONT}text-align:center;vertical-align:middle;font-weight:bold">${plan.holyCommunion ? "Yes" : "No"}</td></tr>`
      : `<tr><td rowspan="2" style="${FONT}text-align:center;font-weight:bold">${startLabel}</td><td style="${FONT}">Service Title: &nbsp; ${esc(plan.sermonTitle)}</td><td rowspan="2" style="${FONT}text-align:center;font-weight:bold">${plan.holyCommunion ? "Yes" : "No"}</td></tr>`
  );
  parts.push(`<tr><td style="${FONT}">Speaker: &nbsp; ${esc(plan.speaker)}</td></tr>`);
  parts.push(`</table>`);
  parts.push(`<p style="${FONT}">&nbsp;</p>`);

  for (const team of plan.teams) {
    const rows = plan.segments
      .map((seg, i) => ({
        seg,
        time: segTimes[i],
        secondTime: second?.times[i],
        assignment: seg.assignments.find((a) => a.team === team),
      }))
      .filter((r) => r.assignment);
    if (rows.length === 0) continue;

    parts.push(`<p style="${FONT}"><b>${esc(team)}</b></p>`);
    if (!second) {
      parts.push(`<table ${TABLE_STYLE}>`);
      parts.push(
        `<tr><th style="${FONT}background:#f2f2f2;font-weight:bold">Services</th><th style="${FONT}background:#f2f2f2;font-weight:bold">Programme</th><th style="${FONT}background:#f2f2f2;font-weight:bold">Action Required</th></tr>`
      );
      rows.forEach((r, i) => {
        const cells = [`<td style="${FONT}">${esc(r.seg.program)}</td>`, `<td style="${FONT}">${rich(r.assignment!.action)}</td>`];
        if (i === 0) {
          parts.push(`<tr><td rowspan="${rows.length}" style="${FONT}text-align:center;font-weight:bold">${startLabel}</td>${cells.join("")}</tr>`);
        } else {
          parts.push(`<tr>${cells.join("")}</tr>`);
        }
      });
    } else {
      // Same widths on every team table. Pixel-free percentages plus
      // table-layout:fixed stop a short team (Sound) from shrinking columns,
      // and one <br> stacks the two starts without a blank line between them.
      const W = { services: "22%", first: "12%", second: "12%", programme: "26%", action: "28%" };
      const headCell = (label: string, width: string, align: "left" | "center") =>
        `<th width="${width}" align="${align}" style="${FONT}background:#f2f2f2;font-weight:bold;width:${width};text-align:${align}">${label}</th>`;
      const timeCell = (label: string, width: string) =>
        `<td width="${width}" align="center" valign="middle" style="${FONT}width:${width};text-align:center;vertical-align:middle;font-weight:bold;white-space:nowrap">${esc(label)}</td>`;
      parts.push(`<table border="1" cellspacing="0" cellpadding="6" width="100%" style="border-collapse:collapse;width:100%;table-layout:fixed;${FONT}">`);
      parts.push(
        `<tr>${headCell("Services", W.services, "center")}${headCell("1st Svc", W.first, "center")}${headCell("2nd Svc", W.second, "center")}${headCell("Programme", W.programme, "left")}${headCell("Action Required", W.action, "left")}</tr>`
      );
      rows.forEach((r, i) => {
        const programme = `<td width="${W.programme}" valign="top" style="${FONT}width:${W.programme};vertical-align:top">${esc(r.seg.program)}</td>`;
        const action = `<td width="${W.action}" valign="top" style="${FONT}width:${W.action};vertical-align:top">${rich(r.assignment!.action)}</td>`;
        const times = `${timeCell(displayTime(r.time), W.first)}${timeCell(displayTime(r.secondTime ?? ""), W.second)}`;
        if (i === 0) {
          parts.push(
            `<tr><td width="${W.services}" rowspan="${rows.length}" align="center" valign="middle" style="${FONT}width:${W.services};text-align:center;vertical-align:middle;font-weight:bold;white-space:nowrap">${servicesStacked}</td>${times}${programme}${action}</tr>`
          );
        } else {
          parts.push(`<tr>${times}${programme}${action}</tr>`);
        }
      });
    }
    parts.push(`</table>`);
    parts.push(`<p style="${FONT}">&nbsp;</p>`);
  }

  if (plan.callTimes.length > 0) {
    const CARD_BORDER = "#cccccc";
    const CARD_HEAD_BG = "#f2f2f2";
    parts.push(`<p style="${FONT}"><b>${esc(plan.serviceName.split(" ")[0])} ${esc(plan.teamGreetingName)} &mdash; Reporting Times</b></p>`);

    // Group consecutive call times sharing the same displayed time into one card,
    // then lay all cards out side by side in a single row of small rounded boxes.
    const groups: { label: string; roles: string[] }[] = [];
    let i = 0;
    while (i < plan.callTimes.length) {
      const label = displayTimeWithMeridiem(plan.callTimes[i].time);
      let j = i;
      while (j < plan.callTimes.length && displayTimeWithMeridiem(plan.callTimes[j].time) === label) j++;
      groups.push({ label, roles: plan.callTimes.slice(i, j).map((ct) => ct.label) });
      i = j;
    }

    const cardWidth = (100 / groups.length).toFixed(2);
    parts.push(`<table border="0" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:8px 0;width:100%;${FONT}"><tr>`);
    for (const group of groups) {
      parts.push(`<td style="width:${cardWidth}%;vertical-align:top;padding:0">`);
      parts.push(
        `<table border="0" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:separate;border:1px solid ${CARD_BORDER};border-radius:8px;overflow:hidden;${FONT}">`
      );
      parts.push(
        `<tr><td style="${FONT}background:${CARD_HEAD_BG};font-weight:bold;font-size:15pt;text-align:center;padding:8px 8px;border-bottom:1px solid ${CARD_BORDER}">${esc(group.label)}</td></tr>`
      );
      parts.push(
        `<tr><td style="${FONT}padding:8px 10px;text-align:center">` +
          group.roles.map((role) => `<div style="${FONT}padding:1px 0">${esc(role)}</div>`).join("") +
          `</td></tr>`
      );
      parts.push(`</table></td>`);
    }
    parts.push(`</tr></table>`);
    parts.push(`<p style="${FONT}">&nbsp;</p>`);
  }

  if (plan.closingNote && plan.closingNote !== "<br>") {
    parts.push(`<div style="${FONT}">${rich(plan.closingNote)}</div>`);
  }

  return parts.join("\n");
}

export function buildRecipientsString(plan: WeeklyPlan, roster: RosterPerson[]): string {
  const ids = new Set(plan.recipientIds);
  return roster
    .filter((p) => ids.has(p.id))
    .map((p) => p.email)
    .filter(Boolean)
    .join("; ");
}

export async function copyEmailToClipboard(plan: WeeklyPlan): Promise<void> {
  const html = buildEmailHtml(plan);
  const plain = richTextToPlainText(html);
  const item = new ClipboardItem({
    "text/html": new Blob([html], { type: "text/html" }),
    "text/plain": new Blob([plain], { type: "text/plain" }),
  });
  await navigator.clipboard.write([item]);
}
