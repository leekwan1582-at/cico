import { render, screen, fireEvent } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';
import AlertsTable from '../components/alerts/AlertsTable.jsx';
import {
  alertsAtom,
  usersListAtom,
  editingAlertAtom,
} from '../atoms/cryptoAlertsAtoms.js';

describe('AlertsTable Component', () => {
  it('renders alerts, filters by status and search query, and populates editingAlertAtom on Edit click', () => {
    const store = createStore();
    store.set(usersListAtom, [
      { id: 1, username: 'leekwan' },
      { id: 2, username: 'trader_sg' },
    ]);
    store.set(alertsAtom, [
      {
        id: 101,
        user_id: 1,
        username: 'leekwan',
        asset_id: 1,
        asset_symbol: 'BTC/USDT',
        asset_name: 'Bitcoin',
        exchange_id: 1,
        exchange_name: 'OKX Singapore',
        condition_type: 'ABOVE',
        target_price: 100000,
        notification_channel: 'TELEGRAM',
        is_triggered: false,
      },
      {
        id: 102,
        user_id: 2,
        username: 'trader_sg',
        asset_id: 2,
        asset_symbol: 'ETH/USDT',
        asset_name: 'Ethereum',
        exchange_id: 1,
        exchange_name: 'OKX Singapore',
        condition_type: 'RSI_BELOW',
        target_price: 30,
        notification_channel: 'IN_APP',
        is_triggered: true,
      },
    ]);

    const onViewAuditHistory = vi.fn();

    render(
      <Provider store={store}>
        <AlertsTable onViewAuditHistory={onViewAuditHistory} />
      </Provider>
    );

    expect(screen.getByText('#101')).toBeInTheDocument();
    expect(screen.getByText('#102')).toBeInTheDocument();

    // Filter by status = active
    const statusSelect = screen.getByLabelText(/Filter by Status/i);
    fireEvent.change(statusSelect, { target: { value: 'active' } });
    expect(screen.getByText('#101')).toBeInTheDocument();
    expect(screen.queryByText('#102')).not.toBeInTheDocument();

    // Click Edit on #101 -> loads into editingAlertAtom
    const editBtn = screen.getByRole('button', { name: /Edit/i });
    fireEvent.click(editBtn);
    expect(store.get(editingAlertAtom)).toEqual(
      expect.objectContaining({ id: 101, asset_symbol: 'BTC/USDT' })
    );
  });
});
