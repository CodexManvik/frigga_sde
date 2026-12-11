import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ReadinessBar from '../components/ReadinessBar.jsx';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import ConnectDialog from '../components/ConnectDialog.jsx';
import { ToastProvider } from '../components/Toasts.jsx';
import * as api from '../api.js';

describe('ReadinessBar', () => {
  it('draws one labelled segment per rule from the API results', () => {
    render(
      <ReadinessBar
        results={[
          { id: 'has-repo', description: 'Has a repository link', status: 'fail' },
          { id: 'tier1-runbook', description: 'Tier 1 services have a runbook', status: 'na' },
          { id: 'has-description', description: 'Has a description', status: 'pass' },
        ]}
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText('Has a repository link: fails')).toBeTruthy();
    expect(screen.getByText('Tier 1 services have a runbook: does not apply')).toBeTruthy();
    expect(screen.getByText('Has a description: passes')).toBeTruthy();
  });
});

describe('ErrorBoundary', () => {
  it('shows a reload screen instead of a blank page when a child throws', () => {
    const Broken = () => {
      throw new Error('boom');
    };
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert').textContent).toContain('Something on this page broke');
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeTruthy();
  });
});

describe('ConnectDialog', () => {
  const names = new Map([
    ['ledger', 'Ledger DB'],
    ['checkout', 'Checkout'],
    ['payments', 'Payments API'],
  ]);
  const renderDialog = (props) =>
    render(
      <ToastProvider>
        <ConnectDialog pending={{ from: 'ledger', to: 'checkout' }} namesBySlug={names} onClose={() => {}} {...props} />
      </ToastProvider>,
    );

  it('draws the loop and disables saving when the server refuses a cycle', async () => {
    const err = Object.assign(new Error('cycle'), {
      code: 'CYCLE_DETECTED',
      details: [{ cycle: ['ledger', 'checkout', 'payments', 'ledger'] }],
    });
    vi.spyOn(api, 'addDependency').mockRejectedValueOnce(err);
    const onAdded = vi.fn();
    renderDialog({ onAdded });

    fireEvent.click(screen.getByRole('button', { name: 'Add dependency' }));

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('would create a loop'));
    expect(screen.getByRole('group', { name: /Cycle: ledger then checkout then payments then ledger/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add dependency' }).disabled).toBe(true);
    expect(onAdded).not.toHaveBeenCalled();
  });

  it('sends the chosen type and criticality, then reports success', async () => {
    const add = vi.spyOn(api, 'addDependency').mockResolvedValueOnce({});
    const onAdded = vi.fn();
    renderDialog({ onAdded });

    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'async' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Add dependency' }));

    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(add).toHaveBeenCalledWith({ from: 'ledger', to: 'checkout', type: 'async', critical: false });
  });
});
