import { describe, expect, it } from "vitest";
import {
  activeProgramIds,
  applyFilters,
  cairoDateString,
  canMarkMissing,
  canMarkMistake,
  emptyFilters,
  findMismatches,
  isProgramActive,
  isSupplierPayment,
  isUsableMasterRow,
  isValidTransactionDate,
  isValidWallet,
  matchesCustomerQuery,
  normalizeEnrollments,
  normalizePhone,
  pickActiveEnrollment,
  resolveTransactionDate,
  suggestCustomers,
  parseEnrollmentId,
  transactionDay,
} from "@/lib/filters";

const items = [
  { id: 1, wallet: "instapay", status: "pending", transactionDate: "2026-10-26", recordDate: "2026-10-28T13:56:53.019Z" },
  { id: 2, wallet: "vodaphone", status: "confirmed", transactionDate: "2026-10-28", recordDate: "2026-10-26T14:35:34.143Z" },
];

describe("transaction filters", () => {
  it("filters by wallet", () => {
    expect(applyFilters(items, { ...emptyFilters, wallet: "vodaphone" }).map((i) => i.id)).toEqual([2]);
  });
  it("filters by status", () => {
    expect(applyFilters(items, { ...emptyFilters, status: "pending" }).map((i) => i.id)).toEqual([1]);
  });
  it("date range is inclusive and uses transaction_date, not record_date", () => {
    expect(applyFilters(items, { ...emptyFilters, from: "2026-10-28", to: "2026-10-28" }).map((i) => i.id)).toEqual([2]);
  });
});

describe("transaction and record dates", () => {
  it("accepts a manually selected calendar date", () => {
    expect(isValidTransactionDate("2026-09-15")).toBe(true);
  });
  it("rejects missing and impossible transaction dates", () => {
    expect(isValidTransactionDate("")).toBe(false);
    expect(isValidTransactionDate("2026-02-30")).toBe(false);
  });
  it("uses today's Cairo date when the optional transaction date is blank", () => {
    const now = new Date("2026-12-07T22:30:00.000Z");
    expect(resolveTransactionDate("", now)).toBe("2026-12-08");
    expect(resolveTransactionDate(undefined, now)).toBe("2026-12-08");
  });
  it("keeps a manually entered transaction date", () => {
    expect(resolveTransactionDate("2026-11-15", new Date("2026-12-07T12:00:00.000Z"))).toBe("2026-11-15");
  });
  it("derives an existing row's transaction date from its record timestamp in Cairo", () => {
    expect(transactionDay("2026-11-10T22:30:00.000Z")).toBe("2026-11-11");
    expect(cairoDateString(new Date("2026-11-10T22:30:00.000Z"))).toBe("2026-11-11");
  });
});

describe("wallet is mandatory on every entry", () => {
  it("accepts only the three wallets", () => {
    expect(isValidWallet("instapay")).toBe(true);
    expect(isValidWallet("vodaphone")).toBe(true);
    expect(isValidWallet("cash")).toBe(true);
    expect(isValidWallet(" INSTAPAY ")).toBe(true);
  });
  it("rejects a missing or unknown wallet", () => {
    expect(isValidWallet("")).toBe(false);
    expect(isValidWallet(undefined)).toBe(false);
    expect(isValidWallet("wallet")).toBe(false);
  });
});

describe("missing review status", () => {
  it("allows pending transactions but never confirmed ones", () => {
    expect(canMarkMissing("pending")).toBe(true);
    expect(canMarkMissing("missing")).toBe(true);
    expect(canMarkMissing(" confirmed ")).toBe(false);
  });
});

describe("has a mistake review status", () => {
  it("allows Accountant 1 to flag the other accountant's pending entry", () => {
    expect(canMarkMistake("accountant1", "pending", "first@example.com", "second@example.com")).toBe(true);
  });
  it("does not give Accountant 2 the mistake action", () => {
    expect(canMarkMistake("accountant2", "pending", "second@example.com", "first@example.com")).toBe(false);
  });
  it("does not change a confirmed transaction to has a mistake", () => {
    expect(canMarkMistake("accountant1", "confirmed", "first@example.com", "second@example.com")).toBe(false);
  });
  it("does not let Accountant 1 review their own transaction", () => {
    expect(canMarkMistake("accountant1", "pending", "first@example.com", " FIRST@example.com ")).toBe(false);
  });
  it("finds transactions with the has a mistake status", () => {
    const flagged = { id: 3, wallet: "cash", status: "has a mistake", transactionDate: "2026-12-07" };
    expect(applyFilters([...items, flagged], { ...emptyFilters, status: "has a mistake" })).toEqual([flagged]);
  });
});

describe("SMS mismatch", () => {
  it("flags different amount and wallet", () => {
    expect(findMismatches({ amount: 2000, wallet: "instapay" }, { amount: 1500, wallet: "cash" }).map((m) => m.field)).toEqual(["amount", "wallet"]);
  });
  it("no flags when matching", () => {
    expect(findMismatches({ amount: 2000, wallet: "instapay" }, { amount: 2000, wallet: "instapay" })).toEqual([]);
  });
});

describe("transaction type (column O)", () => {
  it("treats supplier payment rows as payments", () => {
    expect(isSupplierPayment("supplier payment")).toBe(true);
    expect(isSupplierPayment(" Supplier Payment ")).toBe(true);
  });
  it("treats customer collection rows as collections", () => {
    expect(isSupplierPayment("customer collection")).toBe(false);
    expect(isSupplierPayment("")).toBe(false);
  });
});

describe("master-data rows need an id and a name", () => {
  it("keeps customer rows that have both", () => {
    expect(isUsableMasterRow(["C001", "رضوى نبيل", "0100"], 1)).toBe(true);
  });
  it("drops customer rows with an id but no name", () => {
    expect(isUsableMasterRow(["C004"], 1)).toBe(false);
    expect(isUsableMasterRow(["C004", "   "], 1)).toBe(false);
  });
  it("drops kid rows with no name in column C", () => {
    expect(isUsableMasterRow(["6", "C001", "حلا"], 2)).toBe(true);
    expect(isUsableMasterRow(["6", "C001"], 2)).toBe(false);
  });
});

describe("enrollment_id is the Enrollments primary key", () => {
  it("splits kid_id_program_id at the last underscore", () => {
    expect(parseEnrollmentId("12_P008")).toEqual({ kidId: "12", programId: "P008" });
  });
  it("rejects ids that are not a kid/course pair", () => {
    expect(parseEnrollmentId("P001")).toBeNull();
    expect(parseEnrollmentId("_P001")).toBeNull();
    expect(parseEnrollmentId("12_")).toBeNull();
    expect(parseEnrollmentId("")).toBeNull();
  });
  it("keeps only rows carrying an enrollment_id", () => {
    const rows = [
      ["1_P001", "1", "P001"],
      ["", "2", "P006"],
      ["3_P008", "3", "P008"],
    ];
    expect(normalizeEnrollments(rows).map((e) => e.id)).toEqual(["1_P001", "3_P008"]);
  });
  it("drops a repeated enrollment_id", () => {
    const rows = [
      ["1_P001", "1", "P001"],
      ["1_P001", "1", "P001"],
      ["2_P006", "2", "P006"],
    ];
    expect(normalizeEnrollments(rows).map((e) => e.id)).toEqual(["1_P001", "2_P006"]);
  });
  it("recovers kid and course from the id when their columns are blank", () => {
    expect(normalizeEnrollments([["7_P008", "", ""]])).toEqual([{ id: "7_P008", kidId: "7", programId: "P008" }]);
  });
});


describe("active enrollment = course whose Programs Status says Active", () => {
  const programs = [
    { id: "P001", name: "مدرسة الكبار 2027", status: "Active" },
    { id: "P006", name: "اليافعات", status: "Active" },
    { id: "P008", name: "مدرسة الصغار 26 الصيد", status: "Inactive" },
    { id: "P009", name: "مدرسة الكبار 2026", status: "" },
  ];
  const en = normalizeEnrollments([
    ["1_P008", "1", "P008"],
    ["1_P006", "1", "P006"],
    ["2_P008", "2", "P008"],
    ["3_P009", "3", "P009"],
  ]);
  const active = activeProgramIds(programs);

  it("only Active counts; Inactive, blank and other spellings do not", () => {
    expect(isProgramActive("Active")).toBe(true);
    expect(isProgramActive(" active ")).toBe(true);
    expect(isProgramActive("Inactive")).toBe(false);
    expect(isProgramActive("")).toBe(false);
    expect([...active]).toEqual(["P001", "P006"]);
  });
  it("skips the kid's inactive course and picks the running one", () => {
    expect(pickActiveEnrollment(en, "1", active)?.id).toBe("1_P006");
  });
  it("is null when every course the kid takes is inactive", () => {
    expect(pickActiveEnrollment(en, "2", active)).toBeNull();
    expect(pickActiveEnrollment(en, "3", active)).toBeNull();
  });
  it("is null for a kid with no enrollment", () => {
    expect(pickActiveEnrollment(en, "99", active)).toBeNull();
  });
});

describe("customer picker search", () => {
  const customer = {
    id: "C001",
    name: "رضوى نبيل",
    phone: "",
    fatherName: "محمد رأفت",
    instapayUser1: "Radwa Nabil",
    instapayUser2: "MR InstaPay",
  };

  it("finds the customer by customer name", () => {
    expect(matchesCustomerQuery(customer, "رضوى")).toBe(true);
  });
  it("finds the customer by father name", () => {
    expect(matchesCustomerQuery(customer, "رأفت")).toBe(true);
  });
  it("finds the customer by either InstaPay user field", () => {
    expect(matchesCustomerQuery(customer, "radwa")).toBe(true);
    expect(matchesCustomerQuery(customer, "instapay")).toBe(true);
  });
  it("does not match unrelated text", () => {
    expect(matchesCustomerQuery(customer, "غير موجود")).toBe(false);
  });
});

describe("customer suggestion from SMS", () => {
  const customers = [
    { id: "C001", name: "رضوى نبيل", phone: "01001234567" },
    { id: "C002", name: "محمد صبري", phone: "" },
  ];
  it("normalizes +20 and leading zero", () => {
    expect(normalizePhone("+20 100 123 4567")).toBe("1001234567");
    expect(normalizePhone("01001234567")).toBe("1001234567");
  });
  it("matches by phone first", () => {
    expect(suggestCustomers(customers, { phones: ["+201001234567"], names: ["محمد صبري"] }).map((c) => c.id)).toEqual(["C001"]);
  });
  it("falls back to name, ignoring alef/taa marbuta variants", () => {
    expect(suggestCustomers(customers, { phones: [], names: ["محمد صبري احمد"] }).map((c) => c.id)).toEqual(["C002"]);
  });
  it("suggests nothing for an unknown name", () => {
    expect(suggestCustomers(customers, { phones: [], names: ["علي حسن"] })).toEqual([]);
  });
});
