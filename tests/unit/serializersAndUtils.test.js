const { serializeTransaction, serializeAccount } = require("../../src/utils/serializers");
const { escapeRegex } = require("../../src/utils/regex");
const { sanitizeCsvCell, exportAuditLogCsv, exportTransactionsCsv } = require("../../src/services/csvExport.service");

describe("serializers", () => {
  it("converts transaction amount from paise to rupees", () => {
    const serialized = serializeTransaction({ _id: "tx1", amount: 15025, status: "COMPLETED" });
    expect(serialized.amount).toBe(150.25);
  });

  it("converts account dailyLimit and balance from paise to rupees", () => {
    const acc = serializeAccount({ _id: "acc1", dailyLimit: 1000000, status: "ACTIVE" }, 50050);
    expect(acc.dailyLimit).toBe(10000);
    expect(acc.balance).toBe(500.5);
    expect(acc.balancePaise).toBe(50050);
  });

  it("preserves null dailyLimit", () => {
    const acc = serializeAccount({ _id: "acc1", dailyLimit: null, status: "ACTIVE" }, 0);
    expect(acc.dailyLimit).toBeNull();
    expect(acc.balance).toBe(0);
  });
});

describe("escapeRegex", () => {
  it("escapes regex metacharacters to prevent ReDoS", () => {
    expect(escapeRegex("a+b*(c)?[d].$")).toBe("a\\+b\\*\\(c\\)\\?\\[d\\]\\.\\$");
  });
});

describe("csvExport.service", () => {
  it("neutralizes spreadsheet formula injection characters", () => {
    expect(sanitizeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(sanitizeCsvCell("+1+2")).toBe("'+1+2");
    expect(sanitizeCsvCell("-100")).toBe("'-100");
    expect(sanitizeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(sanitizeCsvCell("Normal memo")).toBe("Normal memo");
  });

  it("exports AuditLogModel documents using userId, ip, and metadata", async () => {
    const csv = await exportAuditLogCsv([
      {
        createdAt: new Date("2026-06-12T10:00:00Z"),
        userId: { _id: "u1", email: "admin@bank.com" },
        action: "ACCOUNT_FROZEN",
        ip: "127.0.0.1",
        metadata: { reason: "=malicious" },
      },
    ]);
    expect(csv).toContain("u1");
    expect(csv).toContain("admin@bank.com");
    expect(csv).toContain("ACCOUNT_FROZEN");
    expect(csv).toContain("127.0.0.1");
  });

  it("neutralizes formula payloads in transaction descriptions", async () => {
    const csv = await exportTransactionsCsv([
      {
        _id: "tx1",
        fromAccount: { _id: "a1", user: { name: "=HYPERLINK(\"http://evil\")" } },
        toAccount: { _id: "a2", user: { name: "Bob" } },
        amount: 10000,
        status: "COMPLETED",
        createdAt: new Date("2026-06-12T10:00:00Z"),
        description: "+SUM(1,2)",
      },
    ]);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("'+SUM(1,2)");
  });
});
