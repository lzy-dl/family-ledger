import type {
  AssetType,
  AuthStatus,
  ExpenseBreakdown,
  ExpenseInput,
  ExpenseRecord,
  ExpenseType,
  HomeSummary,
  IncomeInput,
  IncomeRecord,
  Institution,
  LoginResult,
  Member,
  MemberInput,
  OpeningBalance,
  OpeningBalanceInput,
} from '../types';
import { UNAUTHORIZED_EVENT, clearToken, loadToken } from './auth';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = loadToken();
  const headers = new Headers(init.headers ?? {});
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiError('无法连接后端服务，请确认 8080 端口已启动', 0);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (response.status === 401 && path !== '/auth/login') {
    clearToken();
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }

  if (!response.ok) {
    const message =
      (body as { message?: string } | null)?.message ?? `请求失败（${response.status}）`;
    throw new ApiError(message, response.status);
  }

  return body as T;
}

function withBody(method: string, body?: unknown): RequestInit {
  return {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

export const api = {
  authStatus: () => request<AuthStatus>('/auth/status'),
  login: (username: string, password: string) =>
    request<LoginResult>('/auth/login', withBody('POST', { username, password })),
  setup: (username: string, newPassword: string) =>
    request<AuthStatus>('/auth/setup', withBody('POST', { username, newPassword })),
  resetPassword: (originalPassword: string, newPassword: string) =>
    request<AuthStatus>(
      '/auth/password/reset',
      withBody('POST', { originalPassword, newPassword }),
    ),

  summary: (month?: string) =>
    request<HomeSummary>(`/home/summary${month ? `?month=${encodeURIComponent(month)}` : ''}`),
  expenseBreakdown: (period: string, date?: string) =>
    request<ExpenseBreakdown>(
      `/home/expense-breakdown?period=${encodeURIComponent(period)}${date ? `&date=${encodeURIComponent(date)}` : ''}`,
    ),

  members: () => request<Member[]>('/members'),
  createMember: (input: MemberInput) => request<Member>('/members', withBody('POST', input)),
  updateMember: (id: string, input: MemberInput) =>
    request<Member>(`/members/${encodeURIComponent(id)}`, withBody('PUT', input)),
  deleteMember: (id: string) =>
    request<void>(`/members/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  assetTypes: () => request<AssetType[]>('/asset-types'),
  createAssetType: (name: string) =>
    request<AssetType>('/asset-types', withBody('POST', { name })),
  deleteAssetType: (id: string) =>
    request<void>(`/asset-types/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  institutions: () => request<Institution[]>('/institutions'),
  createInstitution: (name: string) =>
    request<Institution>('/institutions', withBody('POST', { name })),
  deleteInstitution: (id: string) =>
    request<void>(`/institutions/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  expenseTypes: () => request<ExpenseType[]>('/expense-types'),
  createExpenseType: (name: string) =>
    request<ExpenseType>('/expense-types', withBody('POST', { name })),
  deleteExpenseType: (id: string) =>
    request<void>(`/expense-types/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  incomes: (memberId: string, month?: string) => {
    const params = new URLSearchParams({ memberId });
    if (month) {
      params.set('month', month);
    }
    return request<IncomeRecord[]>(`/incomes?${params.toString()}`);
  },
  createIncome: (input: IncomeInput) => request<IncomeRecord>('/incomes', withBody('POST', input)),
  updateIncome: (id: string, input: IncomeInput) =>
    request<IncomeRecord>(`/incomes/${encodeURIComponent(id)}`, withBody('PUT', input)),
  deleteIncome: (id: string) =>
    request<void>(`/incomes/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  expenses: (memberId: string, month?: string) => {
    const params = new URLSearchParams({ memberId });
    if (month) {
      params.set('month', month);
    }
    return request<ExpenseRecord[]>(`/expenses?${params.toString()}`);
  },
  createExpense: (input: ExpenseInput) =>
    request<ExpenseRecord>('/expenses', withBody('POST', input)),
  updateExpense: (id: string, input: ExpenseInput) =>
    request<ExpenseRecord>(`/expenses/${encodeURIComponent(id)}`, withBody('PUT', input)),
  deleteExpense: (id: string) =>
    request<void>(`/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  openingBalances: (memberId?: string) =>
    request<OpeningBalance[]>(
      `/opening-balances${memberId ? `?memberId=${encodeURIComponent(memberId)}` : ''}`,
    ),
  saveOpeningBalance: (input: OpeningBalanceInput) =>
    request<OpeningBalance>('/opening-balances', withBody('PUT', input)),

  /** 仅本机可用：停止后端服务。 */
  exitApp: () => request<{ status: string }>('/system/exit', { method: 'POST' }),
};
