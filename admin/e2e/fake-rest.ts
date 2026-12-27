// The small part of Supabase's REST API that the admin uses, for the browser tests. It throws on
// anything it doesn't know, so a new kind of query fails loudly instead of returning the wrong rows.
import type { PGlite } from "@electric-sql/pglite";
import type { IncomingMessage } from "node:http";
import { queryAs } from "../tests/local-database.ts";

const name = (text: string) => {
	if (!/^[a-z_]+$/.test(text)) throw new Error(`Unexpected name: ${text}`);
	return `"${text}"`;
};

// Splits on commas that aren't inside brackets
function split(text: string): string[] {
	const parts = [""];
	let depth = 0;
	for (const c of text) {
		if (c === "(") depth++;
		if (c === ")") depth--;
		if (c === "," && !depth) parts.push("");
		else parts[parts.length - 1] += c;
	}
	return parts.map((p) => p.trim());
}

const foreignKey = (table: string) =>
	table === "form_requests" ? "request_id" : `${table.replace(/s$/, "")}_id`;

export async function answer(
	db: PGlite,
	role: string,
	claims: object,
	req: IncomingMessage,
	params: URLSearchParams,
	body: object | object[]
): Promise<{ status: number; value?: object }> {
	const table = new URL(req.url!, "http://localhost").pathname.split("/").pop()!;
	const { rows: columns } = await db.query<{ table_name: string; column_name: string }>(
		"select table_name, column_name from information_schema.columns where table_schema = 'public'"
	);
	const has = (t: string, c: string) =>
		columns.some((r) => r.table_name === t && r.column_name === c);
	const values: unknown[] = [];
	const bind = (value: unknown) => `$${values.push(value)}`;
	const isFunction = new URL(req.url!, "http://localhost").pathname.includes("/rpc/");

	// Columns, and related tables written as alias:table(columns)
	const select = (from: string, list: string): string =>
		split(list)
			.map((part) => {
				const related = part.match(/^(?:(\w+):)?(\w+)\((.*)\)$/s);
				if (!related) return part === "*" ? "*" : `${name(from)}.${name(part)}`;
				const [, alias, to, inner] = related;
				const one = has(from, foreignKey(to));
				const on = one
					? `${name(to)}.id = ${name(from)}.${name(foreignKey(to))}`
					: `${name(to)}.${name(foreignKey(from))} = ${name(from)}.id`;
				const rows = `(select ${select(to, inner)} from ${name(to)} where ${on}) r`;
				return `(select ${one ? "to_json(r)" : "coalesce(json_agg(r), '[]')"} from ${rows}) as ${name(alias ?? to)}`;
			})
			.join(", ");

	const test = (column: string, rule: string): string => {
		const [, operator, value] = rule.match(/^(\w+)\.(.*)$/s) ?? [];
		if (operator === "eq") return `${name(column)}::text = ${bind(value)}`;
		if (rule === "is.null") return `${name(column)}::text is null`;
		if (operator === "lte") return `${name(column)}::timestamptz <= ${bind(value)}::timestamptz`;
		if (operator === "in")
			return `${name(column)}::text = any(${bind(split(value.slice(1, -1)))}::text[])`;
		throw new Error(`Unexpected filter: ${column}=${rule}`);
	};
	const where = () => {
		const tests = [...params]
			.filter(
				([key]) => !["select", "order", "limit", "offset", "columns", "on_conflict"].includes(key)
			)
			.map(([key, rule]) => {
				if (key !== "or") return test(key, rule);
				const any = split(rule.slice(1, -1)).map((part) => {
					const dot = part.indexOf(".");
					return test(part.slice(0, dot), part.slice(dot + 1));
				});
				return `(${any.join(" or ")})`;
			});
		return tests.length ? `where ${tests.join(" and ")}` : "";
	};

	const list = params.get("select") ?? "*";
	const t = name(table);
	let sql: string;
	if (isFunction) {
		const given = Object.entries(body).map(([key, value]) => `${name(key)} => ${bind(value)}`);
		sql = `select public.${t}(${given.join(", ")}) as result`;
	} else if (req.method === "GET") {
		const order = split(params.get("order") ?? "").map((part) => part.match(/^(\w+)\.(asc|desc)$/));
		sql = `select ${select(table, list)} from ${t} ${where()}
			${order[0] ? `order by ${order.map((o) => `${name(o![1])} ${o![2]}`).join(", ")}` : ""}
			${params.has("limit") ? `limit ${Number(params.get("limit"))}` : ""}
			${params.has("offset") ? `offset ${Number(params.get("offset"))}` : ""}`;
	} else {
		const rows = Array.isArray(body) ? body : [body];
		const keys = Object.keys(rows[0] ?? {}).map(name);
		const given = () =>
			`select ${keys.join(", ")} from jsonb_populate_recordset(null::${t}, ${bind(JSON.stringify(rows))}::jsonb)`;
		// An upsert
		const merge = (all: string[]) =>
			params.has("on_conflict")
				? `on conflict (${split(params.get("on_conflict")!).map(name).join(", ")}) do ${
						String(req.headers.prefer).includes("ignore-duplicates")
							? "nothing"
							: `update set ${all.map((k) => `${k} = excluded.${k}`).join(", ")}`
					}`
				: "";
		const change =
			req.method === "POST"
				? `insert into ${t} (${keys.join(", ")}) ${given()} ${merge(keys)}`
				: req.method === "PATCH"
					? `update ${t} set (${keys.join(", ")}) = row(${keys.map((k) => `new.${k}`).join(", ")}) from (${given()}) new ${where().replace(/"(\w+)"::(text|timestamptz)/g, `${t}."$1"::$2`)}`
					: `delete from ${t} ${where()}`;
		// "returning" needs permission to read, which adding to the log shouldn't rely on
		sql = params.has("select")
			? `${change} returning ${split(list)
					.map((c) => `${t}.${name(c)}`)
					.join(", ")}`
			: change;
	}

	try {
		// Through JSON, so dates and numbers arrive the way Supabase sends them
		const wrapped = req.method === "GET" ? `select to_json(r) as row from (${sql}) r` : sql;
		const { rows } = await queryAs<Record<string, unknown>>(db, role, claims, wrapped, values);
		if (isFunction) return { status: 200, value: rows[0].result as object };
		const found = req.method === "GET" ? rows.map((r) => r.row as object) : rows;
		if (req.headers.accept?.includes("vnd.pgrst.object")) {
			if (found.length !== 1)
				return {
					status: 406,
					value: {
						code: "PGRST116",
						message: "Not one row",
						details: `The result contains ${found.length} rows`
					}
				};
			return { status: req.method === "POST" ? 201 : 200, value: found[0] };
		}
		return { status: req.method === "POST" ? 201 : 200, value: found };
	} catch (problem) {
		const { code = "", message } = problem as { code?: string; message: string };
		if (!code) throw problem;
		return { status: code === "42501" ? 403 : 400, value: { code, message } };
	}
}
