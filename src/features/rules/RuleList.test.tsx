import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import { RuleList } from './RuleList';

// ── Firebase mocks ──────────────────────────────────────────────────────────
vi.mock('@/services/firebase', () => ({ auth: {}, db: {} }));
vi.mock('firebase/firestore', () => {
  class MockTimestamp {
    constructor(public seconds: number, public nanoseconds: number) {}
    static fromDate(d: Date) { return new MockTimestamp(Math.floor(d.getTime() / 1000), 0); }
    toDate() { return new Date(this.seconds * 1000); }
    static now() { return MockTimestamp.fromDate(new Date()); }
  }
  return { Timestamp: MockTimestamp, doc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), getDoc: vi.fn() };
});

// ── Service mocks ───────────────────────────────────────────────────────────
const mockGetRules = vi.fn();
const mockDeleteRule = vi.fn();
const mockSetRuleEnabled = vi.fn();

vi.mock('@/services/firestore/rules', () => ({
  getRules: (...args: unknown[]) => mockGetRules(...args),
  deleteRule: (...args: unknown[]) => mockDeleteRule(...args),
  setRuleEnabled: (...args: unknown[]) => mockSetRuleEnabled(...args),
}));
vi.mock('@/services/firestore/templates', () => ({ getEmailTemplates: vi.fn().mockResolvedValue([]) }));
vi.mock('@/services/firestore/staff', () => ({ getStaff: vi.fn().mockResolvedValue([]) }));
vi.mock('@/services/firestore/tasks', () => ({ getGroupTasks: vi.fn().mockResolvedValue([]) }));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
  Toaster: () => null,
}));

// ── Helpers ─────────────────────────────────────────────────────────────────
function makeTs(iso: string) {
  return Timestamp.fromDate(new Date(iso));
}

function getMockRule(overrides = {}): import('@/types/rule').Rule {
  return {
    id: 'rule-1',
    name: 'Welcome Email',
    trigger: 'staff',
    targetId: 'all',
    dateField: 'contactEffectiveDate',
    offset: 0,
    unit: 'day',
    templateId: 'tmpl-1',
    isEnabled: true,
    createdAt: makeTs('2025-01-01'),
    updatedAt: makeTs('2025-01-01'),
    ...overrides,
  };
}

function renderRuleList() {
  return render(
    <MemoryRouter>
      <RuleList />
    </MemoryRouter>,
  );
}

// ── Tests ────────────────────────────────────────────────────────────────────
describe('RuleList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders a list of rules after loading', async () => {
    mockGetRules.mockResolvedValue([getMockRule()]);
    renderRuleList();
    await waitFor(() => expect(screen.getByText('Welcome Email')).toBeInTheDocument());
  });

  it('shows empty state when there are no rules', async () => {
    mockGetRules.mockResolvedValue([]);
    renderRuleList();
    await waitFor(() => expect(screen.getByText(/no rules yet/i)).toBeInTheDocument());
  });

  it('filters rules by search term', async () => {
    mockGetRules.mockResolvedValue([
      getMockRule({ id: 'rule-1', name: 'Welcome Email' }),
      getMockRule({ id: 'rule-2', name: 'Birthday Reminder' }),
    ]);
    renderRuleList();
    await waitFor(() => screen.getByText('Welcome Email'));

    const searchInput = screen.getByRole('searchbox');
    fireEvent.change(searchInput, { target: { value: 'birthday' } });

    expect(screen.queryByText('Welcome Email')).not.toBeInTheDocument();
    expect(screen.getByText('Birthday Reminder')).toBeInTheDocument();
  });

  it('opens confirm modal when delete button is clicked', async () => {
    mockGetRules.mockResolvedValue([getMockRule()]);
    renderRuleList();
    await waitFor(() => screen.getByText('Welcome Email'));

    fireEvent.click(screen.getByRole('button', { name: /delete rule Welcome Email/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('calls setRuleEnabled when toggle button is clicked', async () => {
    mockGetRules.mockResolvedValue([getMockRule({ isEnabled: true })]);
    mockSetRuleEnabled.mockResolvedValue(undefined);
    renderRuleList();
    await waitFor(() => screen.getByText('Welcome Email'));

    fireEvent.click(screen.getByRole('button', { name: /disable rule Welcome Email/i }));
    await waitFor(() => expect(mockSetRuleEnabled).toHaveBeenCalledWith('rule-1', false));
  });

  it('shows error banner on fetch failure', async () => {
    mockGetRules.mockRejectedValue(new Error('Network error'));
    renderRuleList();
    await waitFor(() => expect(screen.getByText('Network error')).toBeInTheDocument());
  });
});
