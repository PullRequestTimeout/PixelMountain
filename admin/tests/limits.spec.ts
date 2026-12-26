import { describe, expect, it } from "vitest";
import { networkOf } from "../src/lib/server/limits.ts";

describe("which network a try came from", () => {
	it("keeps IPv4 addresses apart", () => {
		expect(networkOf("203.0.113.7")).toBe("203.0.113.7");
		expect(networkOf("::ffff:203.0.113.7")).toBe("203.0.113.7");
	});

	it("counts every address in an IPv6 /64 as one, however it's written", () => {
		const network = "2001:db8:0:12::/64";
		expect(networkOf("2001:db8:0:12::1")).toBe(network);
		expect(networkOf("2001:0DB8:0000:0012:aaaa:bbbb:cccc:dddd")).toBe(network);
		expect(networkOf("2001:db8:0:13::1")).not.toBe(network);
		expect(networkOf("::1")).toBe("0:0:0:0::/64");
	});
});
