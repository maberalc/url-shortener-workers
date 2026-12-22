import { describe, expect, it } from "vitest";
import { LinkCreate, LinkUpdate } from "../src/types";

describe("link input validation", () => {
	it.each(["http://example.com/path", "https://example.com/path"])(
		"accepts HTTP URL %s",
		(url) => {
			expect(LinkCreate.safeParse({ url }).success).toBe(true);
		},
	);

	it.each(["ftp://example.com/file", "javascript:alert(1)"])(
		"rejects non-HTTP URL %s",
		(url) => {
			expect(LinkCreate.safeParse({ url }).success).toBe(false);
		},
	);

	it("accepts four-character ASCII aliases and preserves their case", () => {
		for (const alias of ["abcd", "AbCd", "ABCD", "1234"]) {
			expect(LinkCreate.parse({ url: "https://example.com", alias }).alias).toBe(alias);
		}
	});

	it.each(["abc", "abc_", "café", "四個字"])("rejects invalid alias %s", (alias) => {
		expect(LinkCreate.safeParse({ url: "https://example.com", alias }).success).toBe(false);
	});

	it("rejects an update with no fields", () => {
		expect(LinkUpdate.safeParse({}).success).toBe(false);
	});
});
