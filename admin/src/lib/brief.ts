// The build brief: one Markdown file with what's known about a website, to start building from. Pure.
// Jacob's private notes and client logins stay out, because it's meant to be passed around
import { readAnswers, type AnswerRow } from "#lib/forms/answers.ts";
import { describeAnswer, isByEmail } from "#lib/forms/progress.ts";
import type { Answer, Question } from "#lib/forms/types.ts";
import { formatPhone } from "#lib/phone.ts";
import {
	BUSINESSES,
	formatDay,
	formatMoment,
	isLaunched,
	keysOf,
	PACKAGES,
	prioritiesFor,
	PRIORITIES,
	sortItems,
	STAGES,
	type Item,
	type Known,
	type Stage
} from "#lib/projects.ts";

export type BriefProject = {
	name: string;
	package: string | null;
	stage: Stage;
	launch_on: string | null;
	known: Known;
	client: { name: string };
	items: Item[];
	forms: {
		created_at: string;
		questions: Question[];
		contact: { name: string } | null;
		answers: AnswerRow[];
	}[];
};

type Reply = { question: Question; answer: Answer; by: string };

// Skipping is an answer where it has its own wording, such as "there's no rush"
const isReal = ({ question, answer }: Reply) =>
	!answer.passedTo && (!answer.skipped || !!question.skip);

// One reply per question. The newest wins, but "not sure" never replaces a real answer
function latestReplies(forms: BriefProject["forms"]): Map<string, Reply> {
	const replies = new Map<string, Reply>();
	for (const form of forms.toSorted((a, b) => a.created_at.localeCompare(b.created_at))) {
		const answers = readAnswers(form.answers);
		for (const question of form.questions) {
			const answer = answers[question.id];
			if (!answer) continue;
			const reply = { question, answer, by: form.contact?.name ?? "someone" };
			const before = replies.get(question.id);
			if (!before || isReal(reply) || !isReal(before)) replies.set(question.id, reply);
		}
	}
	return replies;
}

// "Classes & Events" becomes "classes-and-events"
export const slug = (text: string) =>
	text
		.normalize("NFKD")
		.replace(/[\u0300-\u036f'’]/g, "")
		.replace(/&/g, " and ")
		.toLowerCase()
		.replace(/[^a-z\d]+/g, "-")
		.replace(/^-|-$/g, "");

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const cell = (text: string) => oneLine(text).replaceAll("|", "\\|");
// Quoted, so nothing a client typed can be mistaken for part of the brief
const quote = (lines: string[]) =>
	lines
		.flatMap((line) => line.split(/\r?\n/))
		.map((line) => `> ${line}`.trimEnd())
		.join("\n");

// Several choices are a list, or Markdown would run them together
function inWords(question: Question, answer: Answer): string[] {
	const lines = describeAnswer(question, answer);
	return Array.isArray(answer.value) ? lines.map((line) => `- ${line}`) : lines;
}

export const briefName = ({ client }: Pick<BriefProject, "client">) =>
	`${slug(client.name) || "website"}-brief.md`;

export function buildBrief(project: BriefProject, now: Date): string {
	const { known, client } = project;
	const replies = latestReplies(project.forms);
	const real = (key: string) => {
		const reply = replies.get(key);
		return reply && isReal(reply) ? reply : undefined;
	};
	const list = (key: string) => {
		const value = real(key)?.answer.value;
		return Array.isArray(value) ? value : [];
	};
	const siteName = oneLine(known.details?.name || client.name);
	const words = slug(siteName).split("-").filter(Boolean);
	const pages = list("pages").map((page) => ({
		title: oneLine(page),
		route: slug(page) === "home" ? "/" : `/${slug(page)}`
	}));
	const site = real("domain")?.answer.value;

	const placeholders = [
		["PROJECT_NAME", words.join("") || "To choose"],
		["SITE_NAME", siteName],
		["SITE_SHORT_NAME", words.map((w) => w[0].toUpperCase() + w.slice(1)).join("") || "To choose"],
		["SITE_DESCRIPTION", "To write"],
		[
			"DOMAIN",
			known.domain
				? known.domain.name
				: site === "Yes"
					? "To confirm. They have a website now"
					: site === "No"
						? "To choose. They have no website now"
						: "To confirm"
		],
		["HEADING_FONT", "To choose"],
		[
			"ROUTES",
			pages
				.filter((p) => p.route !== "/")
				.map((p) => p.route.slice(1) || p.title)
				.join(", ") || "To confirm"
		],
		["Brand colours", "To choose"]
	];

	const details = [
		["Phone", formatPhone(known.details?.phone ?? "")],
		["Email", known.details?.email],
		["Address", known.details?.address],
		["Hours", known.details?.hours],
		["Domain registered with", known.domain?.registrar],
		["DNS at", known.domain?.dns],
		["Email hosted by", known.domain?.email],
		["Type of business", BUSINESSES[known.business as keyof typeof BUSINESSES]],
		// Theirs is under "What they told us" once they've answered
		["What they offer", real("services") ? "" : known.services?.join(", ")]
	].flatMap(([label, value]) => (value ? [`- ${label}: ${oneLine(value)}`] : []));

	const given = sortItems(
		[...replies.values()].filter(isReal).map((reply) => ({
			...reply,
			key: reply.question.id,
			label: reply.question.ask
		}))
	);
	const labelOf = ({ key, label }: { key: string; label: string }) =>
		oneLine(project.items.find((i) => i.key === key)?.label ?? label);

	const told = given
		.filter(
			({ question }) => !["link", "login"].includes(question.type) && question.id !== "details"
		)
		.map(
			({ question, answer, by }) =>
				`### ${oneLine(question.ask)}\n\n${quote(inWords(question, answer))}\n\nFrom ${oneLine(by)}.`
		);

	const files = given
		.filter(({ question }) => question.type === "link")
		.map((reply) => {
			const [line] = describeAnswer(reply.question, reply.answer);
			const arrived = !["needed", "asked"].includes(
				project.items.find((i) => i.key === reply.key)?.status ?? ""
			);
			const where = isByEmail(reply.answer)
				? arrived
					? "sent by email"
					: "they said they'd email it"
				: /^https?:/.test(line)
					? `<${line}>`
					: line;
			return `- ${labelOf(reply)}: ${where}`;
		});

	const describe = (item: Item) => {
		const reply = replies.get(item.key);
		const notes = [
			item.status === "stand_in" && "using a stand-in, to approve or replace before launch",
			item.waiting_on === "me"
				? "with Jacob"
				: item.status === "asked"
					? "asked, waiting on the client"
					: "not asked yet",
			reply && !isReal(reply) && (reply.answer.passedTo ? "passed on" : "they weren't sure"),
			item.due_on && `due ${formatDay(item.due_on)}`
		].filter(Boolean);
		return `- ${oneLine(item.label)}: ${notes.join("; ")}`;
	};
	const missing = keysOf(PRIORITIES).flatMap((priority) => {
		const items = sortItems(project.items).filter(
			(i) => i.priority === priority && ["needed", "asked", "stand_in"].includes(i.status)
		);
		return items.length
			? [`### ${prioritiesFor(project)[priority]}\n\n${items.map(describe).join("\n")}`]
			: [];
	});

	const section = (title: string, parts: string[], empty: string, between = "\n") =>
		`## ${title}\n\n${parts.length ? parts.join(between) : empty}`;

	return `${[
		`# Build brief: ${siteName}`,
		[
			`- Project: ${oneLine(project.name)}, for ${oneLine(client.name)}`,
			`- Package: ${PACKAGES[project.package as keyof typeof PACKAGES] ?? "None"}`,
			`- Stage: ${STAGES[project.stage]}`,
			`- ${isLaunched(project) ? "Launched" : "Launch date"}: ${project.launch_on ? formatDay(project.launch_on) : "Not set"}`,
			`- Made: ${formatMoment(now.toISOString())}`
		].join("\n"),
		`## Placeholders\n\nFor section 0 of the starter spec. The project and short names are suggestions.\n\n| Placeholder | Value |\n| --- | --- |\n${placeholders
			.map(([name, value]) => `| ${name} | ${cell(value)} |`)
			.join("\n")}`,
		section("Business details", details, "Nothing yet.") +
			(details.length && !real("details") ? "\n\nThe client hasn't confirmed these." : ""),
		section(
			"Pages",
			pages.map((p) => `- ${p.title}: \`${p.route}\``),
			"Not chosen yet."
		),
		section("What they told us", told, "No answers yet.", "\n\n"),
		section("Files", files, "None yet."),
		section("Still missing", missing, "Nothing.", "\n\n")
	].join("\n\n")}\n`;
}
