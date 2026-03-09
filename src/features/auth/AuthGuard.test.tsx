import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthGuard } from './AuthGuard';

// Mock firebase services to avoid real connections
vi.mock('@/services/firebase', () => ({
  auth: {},
  db: {},
}));

vi.mock('firebase/auth', () => ({
  signOut: vi.fn().mockResolvedValue(undefined),
}));

// Mock useAuth — we control the state in each test
const mockUseAuth = vi.fn();
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}));

// Capture Navigate destination
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    Navigate: ({ to }: { to: string }) => <div data-testid="navigate" data-to={to} />,
    Outlet: () => <div data-testid="outlet">protected content</div>,
  };
});

function renderAuthGuard() {
  return render(
    <MemoryRouter>
      <AuthGuard />
    </MemoryRouter>,
  );
}

describe('AuthGuard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders a loading spinner while auth state is being resolved', () => {
    mockUseAuth.mockReturnValue({ status: 'loading', user: null });
    renderAuthGuard();
    expect(screen.getByLabelText('Checking authentication…')).toBeInTheDocument();
  });

  it('redirects to /login when user is unauthenticated', () => {
    mockUseAuth.mockReturnValue({ status: 'unauthenticated', user: null });
    renderAuthGuard();
    const nav = screen.getByTestId('navigate');
    expect(nav).toHaveAttribute('data-to', '/login');
  });

  it('shows access denied message when user is unauthorized', () => {
    mockUseAuth.mockReturnValue({
      status: 'unauthorized',
      user: { email: 'notadmin@example.com' } as never,
    });
    renderAuthGuard();
    expect(screen.getByText('Access Denied')).toBeInTheDocument();
    expect(screen.getByText('notadmin@example.com')).toBeInTheDocument();
  });

  it('shows sign out button when unauthorized', () => {
    mockUseAuth.mockReturnValue({
      status: 'unauthorized',
      user: { email: 'notadmin@example.com' } as never,
    });
    renderAuthGuard();
    expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument();
  });

  it('renders protected outlet when user is authorized', () => {
    mockUseAuth.mockReturnValue({
      status: 'authorized',
      user: { email: 'admin@example.com' } as never,
    });
    renderAuthGuard();
    expect(screen.getByTestId('outlet')).toBeInTheDocument();
    expect(screen.getByText('protected content')).toBeInTheDocument();
  });
});
