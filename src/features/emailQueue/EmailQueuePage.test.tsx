import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import { EmailQueuePage } from './EmailQueuePage';

// ── Firebase mocks ──────────────────────────────────────────────────────────
vi.mock('@/services/firebase', () => ({ auth: {}, db: {} }));
vi.mock('firebase/firestore', () => {
  class MockTimestamp {
    constructor(public seconds: number, public nanoseconds: number) {}
    static fromDate(d: Date) { return new MockTimestamp(Math.floor(d.getTime() / 1000), 0); }
    toDate() { return new Date(this.seconds * 1000); }
    static now() { return MockTimestamp.fromDate(new Date()); }
  }
  return {
    Timestamp: MockTimestamp,
    doc: vi.fn(), collection: vi.fn(), getDoc: vi.fn(), getDocs: vi.fn(), query: vi.fn(),
    orderBy: vi.fn(), onSnapshot: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(),
    where: vi.fn(), writeBatch: vi.fn(),
  };
});

// ── Service mocks ───────────────────────────────────────────────────────────
const mockSubscribeEmailQueue = vi.fn();
const mockCancelQueueEntry = vi.fn();
const mockRetryQueueEntry = vi.fn();
const mockCancelAllQueueEntries = vi.fn();

vi.mock('@/services/firestore/emailQueue', () => ({
  subscribeEmailQueue: (...args: unknown[]) => mockSubscribeEmailQueue(...args),
  cancelQueueEntry: (...args: unknown[]) => mockCancelQueueEntry(...args),
  upsertQueueEntry: vi.fn().mockResolvedValue(undefined),
  retryQueueEntry: (...args: unknown[]) => mockRetryQueueEntry(...args),
  cancelAllQueueEntries: (...args: unknown[]) => mockCancelAllQueueEntries(...args),
}));
vi.mock('@/services/firestore/rules', () => ({ getRules: vi.fn().mockResolvedValue([]) }));
vi.mock('@/services/firestore/staff', () => ({ getStaff: vi.fn().mockResolvedValue([]) }));
vi.mock('@/services/firestore/tasks', () => ({ getGroupTasks: vi.fn().mockResolvedValue([]) }));
vi.mock('@/services/firestore/templates', () => ({ getEmailTemplates: vi.fn().mockResolvedValue([]) }));
vi.mock('@/utils/ruleEngine', () => ({ evaluateRules: vi.fn().mockReturnValue([]) }));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
  Toaster: () => null,
}));

// ── Helpers ─────────────────────────────────────────────────────────────────
function makeTs(iso: string) {
  return Timestamp.fromDate(new Date(iso));
}

function getMockEntry(overrides = {}): import('@/types/emailQueue').EmailQueueEntry {
  return {
    id: 'entry-1',
    to: 'staff@example.com',
    subject: 'Test Email',
    content: '<p>Hello</p>',
    ruleId: 'rule-1',
    templateId: 'tmpl-1',
    status: 'pending',
    scheduledFor: makeTs('2025-06-01'),
    updatedAt: makeTs('2025-01-01'),
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <EmailQueuePage />
    </MemoryRouter>,
  );
}

// ── Tests ────────────────────────────────────────────────────────────────────
describe('EmailQueuePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: subscribe immediately emits empty array, returns a no-op unsubscribe
    mockSubscribeEmailQueue.mockImplementation((onData: (data: unknown[]) => void) => {
      onData([]);
      return () => undefined;
    });
  });

  it('shows empty state when queue is empty', () => {
    renderPage();
    expect(screen.getByText(/no emails in this status/i)).toBeInTheDocument();
  });

  it('renders queue entries from subscription', () => {
    mockSubscribeEmailQueue.mockImplementation((onData: (data: unknown[]) => void) => {
      onData([getMockEntry()]);
      return () => undefined;
    });
    renderPage();
    expect(screen.getByText('staff@example.com')).toBeInTheDocument();
    expect(screen.getByText('Test Email')).toBeInTheDocument();
  });

  it('shows Cancel button for pending entries', () => {
    mockSubscribeEmailQueue.mockImplementation((onData: (data: unknown[]) => void) => {
      onData([getMockEntry({ status: 'pending' })]);
      return () => undefined;
    });
    renderPage();
    expect(screen.getByRole('button', { name: /cancel email to staff@example.com/i })).toBeInTheDocument();
  });

  it('shows Retry button for failed entries', () => {
    mockSubscribeEmailQueue.mockImplementation((onData: (data: unknown[]) => void) => {
      onData([getMockEntry({ id: 'entry-2', status: 'failed' })]);
      return () => undefined;
    });
    renderPage();
    expect(screen.getByRole('button', { name: /retry email to staff@example.com/i })).toBeInTheDocument();
  });

  it('calls retryQueueEntry when Retry is clicked', async () => {
    mockRetryQueueEntry.mockResolvedValue(undefined);
    mockSubscribeEmailQueue.mockImplementation((onData: (data: unknown[]) => void) => {
      onData([getMockEntry({ status: 'failed' })]);
      return () => undefined;
    });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /retry email to staff@example.com/i }));
    await waitFor(() => expect(mockRetryQueueEntry).toHaveBeenCalledWith('entry-1'));
  });

  it('filters entries by status tab', () => {
    mockSubscribeEmailQueue.mockImplementation((onData: (data: unknown[]) => void) => {
      onData([
        getMockEntry({ id: 'e-1', status: 'pending' }),
        getMockEntry({ id: 'e-2', to: 'other@example.com', subject: 'Sent Email', status: 'sent' }),
      ]);
      return () => undefined;
    });
    renderPage();

    // Default tab shows all
    expect(screen.getByText('staff@example.com')).toBeInTheDocument();
    expect(screen.getByText('other@example.com')).toBeInTheDocument();

    // Switch to Sent tab
    fireEvent.click(screen.getByRole('tab', { name: /Sent/ }));
    expect(screen.queryByText('staff@example.com')).not.toBeInTheDocument();
    expect(screen.getByText('other@example.com')).toBeInTheDocument();
  });

  it('shows error banner when subscription emits an error', () => {
    mockSubscribeEmailQueue.mockImplementation((_onData: unknown, onError: (e: Error) => void) => {
      onError(new Error('Firestore connection lost'));
      return () => undefined;
    });
    renderPage();
    expect(screen.getByText('Firestore connection lost')).toBeInTheDocument();
  });
});
