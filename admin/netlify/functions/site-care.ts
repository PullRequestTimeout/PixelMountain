import { run } from "../lib.ts";

// The slower checks on each site. Between the hourly check and the 15-minute ones, which it doesn't need
export default () => run("Site care", { do: "care" }, 28);

export const config = { schedule: "38 * * * *" };
