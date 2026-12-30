import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { PushNotifications } from "@/components/push-notifications";
import { AutomaticReceipt } from "@/components/automatic-receipt";
import { receiptPayload } from "@/lib/shared-receipt";
import { ReceiptTypeChoice, useReceiptDraft } from "@/components/receipt-flow";
import { equalShares, splitError } from "@/lib/split-payments";
import { activeProgramIds, cairoDateString, findMismatches, isValidTransactionDate, matchesCustomerQuery, pickActiveEnrollment } from "@/lib/filters";
import { SmartReadResult, customerSuggestions, type Extraction } from "@/components/smart-read";
import { toast } from "sonner";
import { BadgeCheck, Banknote, ListChecks, Loader2, LogOut, Search, Wallet, Plus, Trash2 } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import {
  getMyRole,
  getMasterData,
  getTransactionsForReview,
  analyzeSms,
  submitCollection,
  type MasterData,
} from "@/lib/collections.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "تحصيل الرسوم المدرسية" },
      {
        name: "description",
        content:
          "أداة سهلة الاستخدام على الهاتف لفريق المالية لتسجيل تحصيلات الرسوم المدرسية في جدول Google.",
      },
      { property: "og:title", content: "تحصيل الرسوم المدرسية" },
      {
        property: "og:description",
        content: "سجّل تحصيلات الرسوم المدرسية من هاتفك — تُحفظ مباشرة في جدول الفريق.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Role =
  | { state: "loading" }
  | { state: "signedOut" }
  | { state: "unauthorized"; email: string | undefined }
  | { state: "ready"; name: string; role: string; email: string };

function Index() {
  const [role, setRole] = useState<Role>({ state: "loading" });
  const [master, setMaster] = useState<MasterData | null>(null);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const { receipt: sharedReceipt, setReceipt: setSharedReceipt } = useReceiptDraft();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        if (!cancelled) setRole({ state: "signedOut" });
        return;
      }
      try {
        const r = await getMyRole();
        if (cancelled) return;
        if (!r.authorized) {
          setRole({ state: "unauthorized", email: r.email });
        } else {
          setRole({ state: "ready", name: r.name, role: r.role, email: r.email });
          const [m, review] = await Promise.all([getMasterData(), getTransactionsForReview()]);
          if (cancelled) return;
          setMaster(m);
          setPendingCount(review.filter((t) => t.status === "pending").length);
        }
      } catch (e) {
        console.error(e);
        if (!cancelled) setRole({ state: "signedOut" });
      }
    }
    load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => load());
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function signIn() {
    setSigningIn(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error("فشل تسجيل الدخول. حاول مرة أخرى.");
      setSigningIn(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setRole({ state: "signedOut" });
    setMaster(null);
    setSharedReceipt(null);
  }

  return (
    <div dir="rtl" className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 pb-10">
        {sharedReceipt && role.state !== "ready" && (
          <p role="status" className="mt-4 rounded-xl border border-border bg-muted p-3 text-sm text-foreground">
            تم استلام الصورة. سجّل الدخول لإرفاقها بالتحصيل. إذا انتقلت إلى صفحة تسجيل دخول أخرى، شارك الصورة مرة أخرى بعد الدخول.
          </p>
        )}
        <header className="flex items-center justify-between py-5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold leading-tight">
                تحصيل الرسوم المدرسية
              </h1>
              <p className="text-xs text-muted-foreground">فريق المالية</p>
            </div>
          </div>
          {role.state === "ready" && (
            <button
              onClick={signOut}
              className="flex items-center gap-1 rounded-lg border border-input px-3 py-1.5 text-xs text-muted-foreground"
            >
              <LogOut className="h-3.5 w-3.5" /> تسجيل الخروج
            </button>
          )}
        </header>

        {role.state === "loading" && (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {role.state === "signedOut" && (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
            <p className="text-sm text-muted-foreground">
              سجّل الدخول بحساب Google لتسجيل التحصيل.
            </p>
            <button
              onClick={signIn}
              disabled={signingIn}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground disabled:opacity-60"
            >
              {signingIn && <Loader2 className="h-4 w-4 animate-spin" />}
              تسجيل الدخول بحساب Google
            </button>
          </div>
        )}

        {role.state === "unauthorized" && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm font-medium">
              هذا الحساب غير مضاف في قائمة المحاسبين.
            </p>
            <p className="text-xs text-muted-foreground">
              {role.email ? `سجّلت الدخول كـ ${role.email}. ` : ""}
              اطلب من مالك الجدول إضافة بريدك إلى تبويب Accountants.
            </p>
            <button
              onClick={signOut}
              className="rounded-xl border border-input px-4 py-2 text-sm"
            >
              تسجيل الخروج
            </button>
          </div>
        )}

        {role.state === "ready" && !master && (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {role.state === "ready" && master && (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              أهلاً {role.name || role.email} — تسجّل باسم{" "}
              <span className="font-medium text-foreground">
                {role.role === "accountant2" ? "المحاسب الثاني" : "المحاسب الأول"}
              </span>
              .
            </p>

            <div className="rounded-2xl bg-primary p-3 shadow-md">
              <p className="mb-2 text-xs font-semibold text-primary-foreground/80">
                السجلات والمراجعة
              </p>
              <div className="grid grid-cols-3 gap-2">
                <Link to="/review" className={`${tileCls} relative`}>
                  {pendingCount !== null && pendingCount > 0 && (
                    <span className="absolute -top-2 left-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground shadow ring-2 ring-primary">
                      {pendingCount}
                    </span>
                  )}
                  <BadgeCheck className="h-5 w-5 text-primary" />
                  بانتظار المراجعة
                </Link>
                <Link to="/transactions" className={tileCls}>
                  <ListChecks className="h-5 w-5 text-primary" />
                  كل التحصيلات
                </Link>
                <Link to="/payments" className={tileCls}>
                  <Banknote className="h-5 w-5 text-primary" />
                  دفعة لمورّد
                </Link>
              </div>
            </div>

            <PushNotifications />
            <div className="my-8 h-1 rounded-full bg-border" />

            <section className="overflow-hidden rounded-2xl border-2 border-primary bg-card shadow-md">
              <h2 className="border-b-2 border-primary bg-secondary px-4 py-3 text-base font-bold text-foreground">
                ✍️ تسجيل تحصيل جديد
              </h2>
              <div className="p-4">
                {role.role === "accountant2" ? (
                  <Accountant2Form master={master} />
                ) : (
                  <Accountant1Form master={master} />
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function CustomerPicker({
  customers,
  value,
  onChange,
}: {
  customers: MasterData["customers"];
  value: { id: string; name: string } | null;
  onChange: (c: { id: string; name: string } | null) => void;
}) {
  const [query, setQuery] = useState(value?.name ?? "");
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value) setQuery(value.name);
  }, [value]);

  useEffect(() => {
    function close(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers.slice(0, 20);
    return customers.filter((c) => matchesCustomerQuery(c, q)).slice(0, 20);
  }, [customers, query]);

  return (
    <div ref={boxRef} className="relative">
      <label className="mb-1 block text-sm font-medium">العميل</label>
      <div className="flex items-center gap-2 rounded-xl border border-input bg-background px-3">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            onChange(null);
          }}
          onFocus={() => setOpen(true)}
          placeholder="اسم العميل أو الأب أو مستخدم إنستاباي…"
          className="w-full bg-transparent py-3 text-sm outline-none"
        />
      </div>
      {open && matches.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-border bg-popover shadow-lg">
          {matches.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => {
                  onChange({ id: c.id, name: c.name });
                  setQuery(c.name);
                  setOpen(false);
                }}
                className="w-full px-3 py-2.5 text-right text-sm hover:bg-accent"
              >
                <span className="font-medium">{c.name}</span>
                <span className="mr-2 text-xs text-muted-foreground">{c.id}</span>
                {[c.fatherName, c.instapayUser1, c.instapayUser2].some(Boolean) && (
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {[c.fatherName, c.instapayUser1, c.instapayUser2].filter(Boolean).join(" · ")}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && query.trim() && matches.length === 0 && (
        <div className="absolute z-20 mt-1 w-full rounded-xl border border-border bg-popover px-3 py-2.5 text-sm text-muted-foreground shadow-lg">
          لا يوجد عميل مطابق لـ "{query}"
        </div>
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-input bg-background px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-ring";
const labelCls = "mb-1 block text-sm font-medium";
const tileCls =
  "flex flex-col items-center gap-1.5 rounded-xl border border-input bg-background px-1.5 py-3 text-center text-[11px] font-medium leading-tight text-foreground transition-colors hover:border-primary hover:bg-accent";

function SuccessBanner({ transactionId, onReset }: { transactionId: string; onReset: () => void }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 text-center">
      <p className="text-sm font-medium text-foreground">تم حفظ التحصيل</p>
      <p className="mt-1 break-all text-xs text-muted-foreground">
        عملية رقم {transactionId}
      </p>
      <button
        onClick={onReset}
        className="mt-4 w-full rounded-xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground"
      >
        تسجيل تحصيل آخر
      </button>
    </div>
  );
}

function Accountant1Form({ master }: { master: MasterData }) {
  const [customer, setCustomer] = useState<{ id: string; name: string } | null>(null);
  const [kidId, setKidId] = useState("");
  const [programId, setProgramId] = useState("");
  const [amount, setAmount] = useState("");
  const [transactionDate, setTransactionDate] = useState(() => cairoDateString());
  const [reference, setReference] = useState("");
  const [wallet, setWallet] = useState("");
  const [sms, setSms] = useState("");
  const [reading, setReading] = useState(false);
  const [ext, setExt] = useState<Extraction | null>(null);
  async function readSms() {
    if (!sms.trim()) {
      toast.error("الصق نص رسالة التأكيد أولاً");
      return;
    }
    setReading(true);
    try {
      const r = await analyzeSms({ data: { smsText: sms } });
      setExt(r);
      if (r.amount != null) setAmount(String(r.amount));
      if (r.wallet) setWallet(r.wallet);
      if (r.transferReference) setReference(r.transferReference);
      const sug = customerSuggestions(master.customers, r);
      if (sug.length === 1 && !customer) {
        setCustomer({ id: sug[0]!.id, name: sug[0]!.name });
        setKidId("");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذر تحليل الرسالة");
    } finally {
      setReading(false);
    }
  }
  const { receipt, setReceipt } = useReceiptDraft();
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const kids = useMemo(
    () => master.kids.filter((k) => k.customerId === customer?.id),
    [master, customer],
  );
  // Courses whose Programs-tab Status says Active decide the child's current course.
  const activePrograms = useMemo(() => activeProgramIds(master.programs), [master]);
  const programs = useMemo(() => {
    const enrolled = master.enrollments
      .filter((e) => e.kidId === kidId)
      .map((e) => e.programId);
    const list = master.programs.filter((p) => enrolled.includes(p.id));
    const active = pickActiveEnrollment(master.enrollments, kidId, activePrograms)?.programId;
    const base = list.length > 0 ? list : master.programs;
    return [...base].sort((a, b) => Number(b.id === active) - Number(a.id === active));
  }, [master, kidId, activePrograms]);
  useEffect(() => {
    const active = pickActiveEnrollment(master.enrollments, kidId, activePrograms);
    setProgramId(active?.programId ?? "");
  }, [master, kidId, activePrograms]);

  if (done) return <SuccessBanner transactionId={done} onReset={() => resetAll()} />;

  function resetAll() {
    setCustomer(null);
    setKidId("");
    setProgramId("");
    setAmount("");
    setTransactionDate(cairoDateString());
    setReference("");
    setWallet("");
    setSms("");
    setExt(null);
    setReceipt(null);
    setDone(null);
  }

  async function submit() {
    if (!customer) {
      toast.error("اختر العميل من القائمة");
      return;
    }
    if (!kidId) {
      toast.error("اختر الطفل");
      return;
    }
    if (!programId) {
      toast.error("اختر الدورة");
      return;
    }
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      toast.error("أدخل مبلغاً صحيحاً");
      return;
    }
    if (transactionDate && !isValidTransactionDate(transactionDate)) {
      toast.error("أدخل تاريخ عملية صحيحاً");
      return;
    }
    if (!wallet) {
      toast.error("اختر المحفظة");
      return;
    }
    if (!reference.trim()) {
      toast.error("أدخل مرجع التحويل");
      return;
    }

    setBusy(true);
    try {
      let receiptPayload: { name: string; mimeType: string; dataBase64: string } | undefined;
      if (receipt) {
        const buf = await receipt.arrayBuffer();
        let binary = "";
        const bytes = new Uint8Array(buf);
        for (let i = 0; i < bytes.length; i += 8192) {
          binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
        }
        receiptPayload = {
          name: receipt.name,
          mimeType: receipt.type || "application/octet-stream",
          dataBase64: btoa(binary),
        };
      }
      const kid = master.kids.find((k) => k.id === kidId);
      const program = master.programs.find((p) => p.id === programId);
      const result = await submitCollection({
        data: {
          customerId: customer.id,
          customerName: customer.name,
          kidName: kid?.name ?? "",
          programName: program?.name ?? "",
          kidId,
          programId,
          amount: amt,
          transactionDate,
          transferReference: reference.trim(),
          wallet,
          ...(sms.trim() ? { smsText: sms.trim() } : {}),
          ...(receiptPayload ? { receipt: receiptPayload } : {}),
        },
      });
      setDone(result.transactionId);
      if (result.notificationStatus === "failed") toast.warning("تم حفظ التحصيل، لكن تعذر إرسال تنبيه المراجعة.");
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "لم نتمكن من حفظ التحصيل");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label className={labelCls}>رسالة التأكيد (اختياري — للتعبئة التلقائية)</label>
        <textarea
          value={sms}
          onChange={(e) => {
            setSms(e.target.value);
            setExt(null);
          }}
          placeholder="الصق رسالة التحويل هنا ليملأ التطبيق الحقول…"
          rows={3}
          className={inputCls + " resize-none"}
        />
        <button
          type="button"
          onClick={readSms}
          disabled={reading || !sms.trim()}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-primary px-4 py-2.5 text-sm font-medium text-primary disabled:opacity-50"
        >
          {reading && <Loader2 className="h-4 w-4 animate-spin" />}
          قراءة الرسالة وتعبئة الحقول
        </button>
      </div>
      {ext && (
        <SmartReadResult
          ext={ext}
          customers={master.customers}
          selectedCustomerId={customer?.id}
          onPickCustomer={(c) => {
            setCustomer({ id: c.id, name: c.name });
            setKidId("");
          }}
        />
      )}
      <CustomerPicker
        customers={master.customers}
        value={customer}
        onChange={(c) => {
          setCustomer(c);
          setKidId("");
          setProgramId("");
        }}
      />

      <div>
        <label className={labelCls}>تاريخ العملية (اختياري — اليوم افتراضياً)</label>
        <input
          type="date"
          value={transactionDate}
          onChange={(e) => setTransactionDate(e.target.value)}
          className={inputCls}
        />
      </div>

      <div>
        <label className={labelCls}>الطفل</label>
        <select
          value={kidId}
          onChange={(e) => {
            setKidId(e.target.value);
            setProgramId("");
          }}
          disabled={!customer}
          className={inputCls + " disabled:opacity-50"}
        >
          <option value="">{customer ? "اختر الطفل…" : "اختر العميل أولاً"}</option>
          {kids.map((k) => (
            <option key={k.id} value={k.id}>
              {k.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={labelCls}>البرنامج / الدورة</label>
        <select
          value={programId}
          onChange={(e) => setProgramId(e.target.value)}
          disabled={!kidId}
          className={inputCls + " disabled:opacity-50"}
        >
          <option value="">{kidId ? "اختر الدورة…" : "اختر الطفل أولاً"}</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={labelCls}>المبلغ المحصل</label>
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
          className={inputCls}
        />
      </div>

      <WalletPicker value={wallet} onChange={setWallet} />

      <div>
        <label className={labelCls}>مرجع التحويل</label>
        <input
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          placeholder="مثال: رقم مرجعية التحويل البنكي"
          className={inputCls}
        />
      </div>

      <ReceiptTypeChoice type="collection" />
      <AutomaticReceipt file={receipt} onChange={setReceipt} onBusy={setScanningReceipt} onExtract={(r) => {
        setExt(r);
        if (r.amount != null) setAmount(String(r.amount));
        if (r.wallet) setWallet(r.wallet);
        if (r.transferReference) setReference(r.transferReference);
        const suggestions = customerSuggestions(master.customers, r);
        if (suggestions.length === 1 && !customer) {
          setCustomer({ id: suggestions[0]!.id, name: suggestions[0]!.name });
          setKidId("");
        }
      }} />

      <button
        onClick={submit}
        disabled={busy || scanningReceipt}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        حفظ التحصيل
      </button>
    </div>
  );
}

function Accountant2Form({ master }: { master: MasterData }) {
  const { receipt, setReceipt } = useReceiptDraft();
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [reference, setReference] = useState("");
  const [customer, setCustomer] = useState<{ id: string; name: string } | null>(null);
  const [kidId, setKidId] = useState("");
  const kids = useMemo(
    () => master.kids.filter((k) => k.customerId === customer?.id),
    [master, customer],
  );
  const [amount, setAmount] = useState("");
  const [splitting, setSplitting] = useState(false);
  const [shares, setShares] = useState<{ kidId: string; amount: string }[]>([]);
  const saveCollection = useServerFn(submitCollection);
  function resetSplit() { setSplitting(false); setShares([]); }
  function redistribute(total: string, rows = shares) {
    const amounts = equalShares(Number(total) || 0, rows.length);
    setShares(rows.map((row, i) => ({ ...row, amount: String(amounts[i] ?? 0) })));
  }
  const allocationError = splitting ? splitError(Number(amount), shares.map((s) => ({ kidId: s.kidId, amount: Number(s.amount) }))) : null;
  const [transactionDate, setTransactionDate] = useState(() => cairoDateString());
  const [sms, setSms] = useState("");
  const [wallet, setWallet] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<Extraction | null>(null);
  const mismatches = check
    ? findMismatches(check, { amount: Number(amount) || 0, wallet })
    : [];

  async function runCheck() {
    if (!sms.trim()) {
      toast.error("الصق نص رسالة التأكيد أولاً");
      return;
    }
    setChecking(true);
    try {
      const r = await analyzeSms({ data: { smsText: sms } });
      setCheck(r);
      if (!amount && r.amount != null) { setAmount(String(r.amount)); if (splitting) redistribute(String(r.amount)); }
      if (!wallet && r.wallet) setWallet(r.wallet);
      const sug = customerSuggestions(master.customers, r);
      if (sug.length === 1 && !customer) {
        setCustomer({ id: sug[0]!.id, name: sug[0]!.name });
        setKidId("");
          resetSplit();
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذر تحليل الرسالة");
    } finally {
      setChecking(false);
    }
  }

  if (done) {
    return (
      <SuccessBanner
        transactionId={done}
        onReset={() => {
          setCustomer(null);
          setKidId("");
          resetSplit();
          setAmount("");
          setTransactionDate(cairoDateString());
          setSms("");
          setWallet("");
          setCheck(null);
          setDone(null);
          setReceipt(null);
          setReference("");
        }}
      />
    );
  }

  async function submit() {
    if (!customer) {
      toast.error("اختر العميل من القائمة");
      return;
    }
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      toast.error("أدخل مبلغاً صحيحاً");
      return;
    }
    if (transactionDate && !isValidTransactionDate(transactionDate)) {
      toast.error("أدخل تاريخ عملية صحيحاً");
      return;
    }
    if (!wallet) {
      toast.error("اختر المحفظة");
      return;
    }
    if (!sms.trim() && !receipt) {
      toast.error("الصق نص رسالة التأكيد أو أرفق إيصال التحويل");
      return;
    }

    if (allocationError) { toast.error(allocationError); return; }
    setBusy(true);
    try {
      const attachment = receipt ? await receiptPayload(receipt) : null;
      const result = await saveCollection({
        data: {
          customerId: customer.id,
          customerName: customer.name,
          kidName: master.kids.find((k) => k.id === kidId)?.name ?? "",
          kidId: splitting ? "" : kidId,
          amount: amt,
          transactionDate,
          smsText: sms.trim(),
          wallet,
          ...(reference || check?.transferReference ? { transferReference: reference || check?.transferReference || "" } : {}),
          ...(splitting ? { allocations: shares.map((s) => ({ kidId: s.kidId, amount: Number(s.amount) })) } : {}),
          ...(attachment ? { receipt: attachment } : {}),
        },
      });
      setDone(result.transactionId);
      if (result.notificationStatus === "failed") toast.warning("تم حفظ التحصيل، لكن تعذر إرسال تنبيه المراجعة.");
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "لم نتمكن من حفظ التحصيل");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <CustomerPicker
        customers={master.customers}
        value={customer}
        onChange={(c) => {
          setCustomer(c);
          setKidId("");
          resetSplit();
        }}
      />

      {kids.length >= 2 && (
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={splitting} onChange={(e) => {
            setSplitting(e.target.checked);
            if (e.target.checked) redistribute(amount, [{ kidId: kidId || kids[0]?.id || "", amount: "" }, { kidId: kids.find((k) => k.id !== (kidId || kids[0]?.id))?.id || "", amount: "" }]);
            else setShares([]);
          }} />
          تقسيم المبلغ بين الأطفال
        </label>
      )}
      {!splitting && <div>
        <label className={labelCls}>اسم الطفل (اختياري)</label>
        <select
          value={kidId}
          onChange={(e) => setKidId(e.target.value)}
          disabled={!customer}
          className={inputCls + " disabled:opacity-50"}
        >
          <option value="">{customer ? "بدون تحديد طفل" : "اختر العميل أولاً"}</option>
          {kids.map((k) => (
            <option key={k.id} value={k.id}>
              {k.name}
            </option>
          ))}
        </select>
      </div>}

      <div>
        <label className={labelCls}>تاريخ العملية (اختياري — اليوم افتراضياً)</label>
        <input
          type="date"
          value={transactionDate}
          onChange={(e) => setTransactionDate(e.target.value)}
          className={inputCls}
        />
      </div>

      <div>
        <label className={labelCls}>المبلغ المحصل</label>
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => { setAmount(e.target.value); if (splitting) redistribute(e.target.value); }}
          placeholder="0.00"
          className={inputCls}
        />
      </div>

      {splitting && <div className="space-y-3 border-y border-border py-3">
        {shares.map((share, i) => (
          <div key={i} className="space-y-2">
            <div className="flex items-center justify-between">
              <label className={labelCls} htmlFor={`share-kid-${i}`}>الطفل {i + 1}</label>
              {shares.length > 2 && <Button type="button" variant="ghost" size="icon" title="حذف الطفل" aria-label={`حذف الطفل ${i + 1}`} onClick={() => redistribute(amount, shares.filter((_, index) => index !== i))}><Trash2 className="h-4 w-4" /></Button>}
            </div>
            <select id={`share-kid-${i}`} value={share.kidId} className={inputCls} onChange={(e) => setShares(shares.map((s, index) => index === i ? { ...s, kidId: e.target.value } : s))}>
              <option value="">اختر الطفل…</option>
              {kids.map((kid) => <option key={kid.id} value={kid.id} disabled={shares.some((s, index) => index !== i && s.kidId === kid.id)}>{kid.name}</option>)}
            </select>
            <label className={labelCls} htmlFor={`share-amount-${i}`}>حصة الطفل {i + 1} (ج.م)</label>
            <input id={`share-amount-${i}`} type="number" inputMode="decimal" min="0.01" step="0.01" value={share.amount} className={inputCls} onChange={(e) => setShares(shares.map((s, index) => index === i ? { ...s, amount: e.target.value } : s))} />
          </div>
        ))}
        <Button type="button" variant="outline" className="w-full" disabled={shares.length >= kids.length} onClick={() => redistribute(amount, [...shares, { kidId: kids.find((k) => !shares.some((s) => s.kidId === k.id))?.id || "", amount: "" }])}><Plus className="h-4 w-4" />إضافة طفل</Button>
        <p className="text-sm font-medium">مجموع الحصص: {shares.reduce((sum, s) => sum + (Number(s.amount) || 0), 0).toLocaleString("ar-EG")} ج.م</p>
        {allocationError && <p role="alert" className="text-xs text-destructive">{allocationError}</p>}
      </div>}

      <WalletPicker value={wallet} onChange={setWallet} />

      <div>
        <label className={labelCls}>رسالة تأكيد التحويل</label>
        <textarea
          value={sms}
          onChange={(e) => {
            setSms(e.target.value);
            setCheck(null);
          }}
          placeholder="الصق نص رسالة التأكيد كاملة هنا…"
          rows={5}
          className={inputCls + " resize-none"}
        />
      </div>

      <button
        type="button"
        onClick={runCheck}
        disabled={checking || !sms.trim()}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary px-4 py-2.5 text-sm font-medium text-primary disabled:opacity-50"
      >
        {checking && <Loader2 className="h-4 w-4 animate-spin" />}
        قراءة الرسالة وتعبئة الحقول
      </button>

      {check && (
        <SmartReadResult
          ext={check}
          customers={master.customers}
          selectedCustomerId={customer?.id}
          onPickCustomer={(c) => {
            setCustomer({ id: c.id, name: c.name });
            setKidId("");
          resetSplit();
          }}
          problems={mismatches.map((m) =>
            m.field === "amount"
              ? `المبلغ مختلف: الرسالة ${m.sms} والمُدخل ${m.entered}`
              : `المحفظة مختلفة: الرسالة ${WALLETS.find((w) => w.value === m.sms)?.label} والمُختار ${WALLETS.find((w) => w.value === m.entered)?.label}`,
          )}
        />
      )}

      <div>
        <label className={labelCls}>مرجع التحويل (اختياري)</label>
        <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="مرجع التحويل المقروء من الإيصال" className={inputCls} />
      </div>
      <ReceiptTypeChoice type="collection" />
      <AutomaticReceipt file={receipt} onChange={setReceipt} onBusy={setScanningReceipt} onExtract={(r) => {
        setCheck(r);
        if (r.amount != null) { setAmount(String(r.amount)); if (splitting) redistribute(String(r.amount)); }
        if (r.wallet) setWallet(r.wallet);
        if (r.transferReference) setReference(r.transferReference);
        const suggestions = customerSuggestions(master.customers, r);
        if (suggestions.length === 1 && !customer) {
          setCustomer({ id: suggestions[0]!.id, name: suggestions[0]!.name });
          setKidId(""); resetSplit();
        }
      }} />

      <button
        onClick={submit}
        disabled={busy || scanningReceipt}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        حفظ التحصيل
      </button>
    </div>
  );
}

const WALLETS = [
  { value: "instapay", label: "إنستاباي" },
  { value: "vodaphone", label: "فودافون كاش" },
  { value: "cash", label: "نقدي" },
];

function WalletPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className={labelCls}>المحفظة</label>
      <div className="grid grid-cols-3 gap-2">
        {WALLETS.map((w) => (
          <button
            key={w.value}
            type="button"
            onClick={() => onChange(w.value)}
            className={
              "rounded-xl border px-2 py-2.5 text-sm font-medium " +
              (value === w.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-background text-foreground")
            }
          >
            {w.label}
          </button>
        ))}
      </div>
    </div>
  );
}
