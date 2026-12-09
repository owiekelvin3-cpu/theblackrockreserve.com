import { prisma } from "@/lib/prisma";
import { getSignedTransactionAmount } from "@/lib/transaction-amount";
import { loadCounterpartiesForTransactions } from "@/lib/transaction-counterparty";
import { getProfitAvailability, getActivePendingProfitWithdrawal } from "@/lib/user-balances";
import { ensureCheckingAndSavingsAccounts, getHighYieldSavingsApy } from "@/lib/savings-service";

import { currencyFlag } from "@/lib/currency-flags";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export { currencyFlag };

/** Ensure checking + savings accounts exist (legacy signups, admin users, etc.) */
export async function ensureUserBankAccounts(userId: string) {
  const { accounts } = await ensureCheckingAndSavingsAccounts(userId);
  return accounts;
}

export async function getAccounts(userId: string) {
  const accounts = await ensureUserBankAccounts(userId);

  return accounts.map((a) => ({
    id: a.id,
    name: a.name,
    number: `•••• ${a.id.slice(-4)}`,
    balance: Number(a.balance),
    currency: a.currency,
    type: a.type,
  }));
}

export async function getInvestments(userId: string) {
  const investments = await prisma.investment.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });

  return investments.map((i) => ({
    id: i.id,
    symbol: i.symbol,
    name: i.name,
    shares: Number(i.shares),
    avgPrice: Number(i.avgPrice),
    value: Number(i.shares) * Number(i.avgPrice),
  }));
}

export async function getTransactions(userId: string, type?: string, limit = 20) {
  return prisma.transaction.findMany({
    where: {
      userId,
      ...(type ? { type: type as "DEPOSIT" | "WITHDRAWAL" | "TRANSFER" | "PAYMENT" | "INVESTMENT" | "PROFIT_CREDIT" | "PROFIT_DEBIT" } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      account: true,
      counterparty: { select: { id: true, name: true, verificationBadge: true } },
    },
  });
}

import { getPublicDepositSettings } from "@/lib/platform-settings";

export async function getDashboardOverview(userId: string) {
  const { accrueInvestmentProfitsForUser } = await import("@/lib/investment-accrual");
  await accrueInvestmentProfitsForUser(userId).catch((error) =>
    console.error("Dashboard profit accrual error:", error)
  );

  const now = new Date();
  const yearStart = new Date(now.getFullYear(), 0, 1);

  const [accounts, investments, recentTransactions, yearTransactions, depositSettings, profitAvailability, pendingProfitWithdrawal, apyAnnualPercent] =
    await Promise.all([
      getAccounts(userId),
      getInvestments(userId),
      getTransactions(userId, undefined, 10),
      prisma.transaction.findMany({
        where: { userId, createdAt: { gte: yearStart } },
        orderBy: { createdAt: "desc" },
        take: 400,
        select: { type: true, amount: true, description: true, createdAt: true },
      }),
      getPublicDepositSettings(),
      getProfitAvailability(userId),
      getActivePendingProfitWithdrawal(userId),
      getHighYieldSavingsApy(),
    ]);
  const investedBalance = investments.reduce((sum, i) => sum + i.value, 0);
  const checkingRow = accounts.find((a) => a.type === "checking");
  const savingsRow = accounts.find((a) => a.type === "savings");
  const checkingBalance = checkingRow?.balance ?? 0;
  const savingsBalance = savingsRow?.balance ?? 0;
  const savings = {
    checking: {
      id: checkingRow?.id ?? "",
      name: checkingRow?.name ?? "Primary Checking",
      accountNumber: null,
      currency: checkingRow?.currency ?? "USD",
      balance: checkingBalance,
      flag: currencyFlag(checkingRow?.currency ?? "USD"),
    },
    savings: {
      id: savingsRow?.id ?? "",
      name: savingsRow?.name ?? "High-Yield Savings",
      accountNumber: null,
      currency: savingsRow?.currency ?? "USD",
      balance: savingsBalance,
      flag: currencyFlag(savingsRow?.currency ?? "USD"),
    },
    availableToSave: checkingBalance,
    savingsBalance,
    apyAnnualPercent,
    projectedAnnualYield: Math.round(savingsBalance * (apyAnnualPercent / 100) * 100) / 100,
  };
  const { profitBalance, availableProfitBalance, lockedProfitBalance } = profitAvailability;
  const totalBalance = checkingBalance;

  const currentMonthIndex = now.getMonth();
  const cashFlowData = MONTHS.slice(0, currentMonthIndex + 1).map((month, index) => {
    const monthTx = yearTransactions.filter((t) => {
      const d = new Date(t.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === index;
    });
    const monthTotal = monthTx.reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0);
    const inflow = monthTx.reduce((sum, t) => {
      const signed = getSignedTransactionAmount(t.type, t.amount, t.description);
      return signed > 0 ? sum + signed : sum;
    }, 0);
    const outflow = monthTx.reduce((sum, t) => {
      const signed = getSignedTransactionAmount(t.type, t.amount, t.description);
      return signed < 0 ? sum + Math.abs(signed) : sum;
    }, 0);
    const tooltipDate = new Date(now.getFullYear(), index, 23).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    return { month, value: monthTotal, inflow, outflow, tooltipDate };
  });

  const counterpartyMap = await loadCounterpartiesForTransactions(
    recentTransactions.map((t) => ({
      id: t.id,
      type: t.type,
      description: t.description,
      counterpartyUserId: t.counterpartyUserId ?? null,
      counterparty: t.counterparty ?? null,
    }))
  );

  const activities = recentTransactions.map((t) => {
    const counterparty = counterpartyMap.get(t.id);
    return {
      id: t.id,
      name: t.description,
      orderId: `#${t.id.slice(-8).toUpperCase()}`,
      date: new Date(t.createdAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      time: new Date(t.createdAt).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }),
      price: getSignedTransactionAmount(t.type, t.amount, t.description),
      status: t.status.charAt(0) + t.status.slice(1).toLowerCase(),
      type: t.type,
      counterpartyName: counterparty?.name ?? null,
      counterpartyVerificationBadge: counterparty?.verificationBadge ?? null,
      counterpartyRelation: counterparty?.relation ?? null,
    };
  });

  return {
    totalBalance,
    investedBalance,
    profitBalance,
    availableProfitBalance,
    lockedProfitBalance,
    pendingProfitWithdrawal,
    /** @deprecated use investedBalance */
    savingsBalance: investedBalance,
    /** @deprecated use profitBalance */
    investmentValue: profitBalance,
    savings,
    cashFlowData,
    activities,
    accountCount: accounts.length,
    investmentCount: investments.length,
    bitcoinWalletAddress: depositSettings.bitcoinWalletAddress,
    depositsEnabled: !!depositSettings.bitcoinWalletAddress,
  };
}

export async function getAnalytics(userId: string) {
  const [transactions, investments, accounts] = await Promise.all([
    getTransactions(userId, undefined, 100),
    getInvestments(userId),
    getAccounts(userId),
  ]);

  const spendingByType: Record<string, number> = {};
  for (const t of transactions) {
    const signed = getSignedTransactionAmount(t.type, t.amount, t.description);
    if (signed >= 0) continue;
    if (t.type === "WITHDRAWAL" || t.type === "PAYMENT" || t.type === "TRANSFER") {
      const key = t.type.charAt(0) + t.type.slice(1).toLowerCase();
      spendingByType[key] = (spendingByType[key] ?? 0) + Math.abs(signed);
    }
  }

  const monthlySpending = Object.entries(spendingByType).map(([category, amount]) => ({
    category,
    amount,
  }));

  const investmentTotal = investments.reduce((s, i) => s + i.value, 0);
  const cashTotal = accounts.reduce((s, a) => s + a.balance, 0);
  const total = investmentTotal + cashTotal;

  const allocation =
    total === 0
      ? []
      : [
          ...(investmentTotal > 0
            ? [{ name: "Investments", value: Math.round((investmentTotal / total) * 100), color: "#FF5F05" }]
            : []),
          ...(cashTotal > 0
            ? [{ name: "Cash", value: Math.round((cashTotal / total) * 100), color: "#71717A" }]
            : []),
        ];

  return { monthlySpending, allocation };
}
