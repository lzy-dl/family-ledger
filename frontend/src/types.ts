export interface Member {
  id: string;
  name: string;
  role: string;
}

export interface AssetType {
  id: string;
  name: string;
  builtIn: boolean;
  order: number;
}

export interface ExpenseType {
  id: string;
  name: string;
  builtIn: boolean;
  order: number;
}

export interface IncomeRecord {
  id: string;
  memberId: string;
  assetTypeId: string;
  amount: number;
  date: string;
  note: string;
}

export interface ExpenseRecord {
  id: string;
  memberId: string;
  expenseTypeId: string;
  assetTypeId: string;
  amount: number;
  date: string;
  note: string;
}

export interface OpeningBalance {
  memberId: string;
  assetTypeId: string;
  amount: number;
}

export interface AssetCard {
  assetTypeId: string;
  name: string;
  amount: number;
}

export interface ExpenseCategoryAmount {
  expenseTypeId: string;
  name: string;
  amount: number;
}

export interface HomeSummary {
  month: string;
  monthStart: string;
  monthEnd: string;
  totalAssets: number;
  assetCards: AssetCard[];
  monthlyIncome: number;
  monthlyExpense: number;
  net: number;
  expenseByType: ExpenseCategoryAmount[];
  memberCount: number;
}

export interface MemberInput {
  name: string;
  role: string;
}

export interface IncomeInput {
  memberId: string;
  assetTypeId: string;
  amount: number;
  date: string;
  note: string;
}

export interface ExpenseInput {
  memberId: string;
  expenseTypeId: string;
  assetTypeId: string;
  amount: number;
  date: string;
  note: string;
}

export interface OpeningBalanceInput {
  memberId: string;
  assetTypeId: string;
  amount: number;
}
