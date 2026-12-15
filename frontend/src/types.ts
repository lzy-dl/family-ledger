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

export interface Institution {
  id: string;
  name: string;
  order: number;
}

export interface IncomeRecord {
  id: string;
  memberId: string;
  institutionId?: string | null;
  assetTypeId: string;
  amount: number;
  date: string;
  note: string;
}

export interface ExpenseRecord {
  id: string;
  memberId: string;
  institutionId?: string | null;
  expenseTypeId: string;
  assetTypeId: string;
  amount: number;
  date: string;
  note: string;
}

export interface OpeningBalance {
  memberId: string;
  institutionId?: string | null;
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

export interface ExpenseBreakdown {
  period: string;
  label: string;
  start: string;
  end: string;
  total: number;
  categories: ExpenseCategoryAmount[];
}

export interface InstitutionAssetSummary {
  institutionId: string | null;
  name: string;
  total: number;
  assets: AssetCard[];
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
  institutions: InstitutionAssetSummary[];
  memberCount: number;
}

export interface MemberInput {
  name: string;
  role: string;
}

export interface IncomeInput {
  memberId: string;
  institutionId?: string | null;
  assetTypeId: string;
  amount: number;
  date: string;
  note: string;
}

export interface ExpenseInput {
  memberId: string;
  institutionId?: string | null;
  expenseTypeId: string;
  assetTypeId: string;
  amount: number;
  date: string;
  note: string;
}

export interface OpeningBalanceInput {
  memberId: string;
  institutionId?: string | null;
  assetTypeId: string;
  amount: number;
}

export interface AuthStatus {
  initialized: boolean;
  mustSetCredentials: boolean;
  authenticated: boolean;
}

export interface LoginResult {
  token: string;
  mustSetCredentials: boolean;
}
