import { run } from "../lib.ts";

// Whether each site is up, every 15 minutes
export default () => run("Site check", { do: "sites" }, 25);

export const config = { schedule: "*/15 * * * *" };
