import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import AlertForm from '../components/alerts/AlertForm.jsx';
import {
  currentUserAtom,
  assetsAtom,
  exchangesAtom,
  editingAlertAtom,
} from '../atoms/cryptoAlertsAtoms.js';
import * as api from '../api/cryptoAlertsApi.js';

vi.mock('../api/cryptoAlertsApi.js', async () => {
  const actual = await vi.importActual('../api/cryptoAlertsApi.js');
  return {
    ...actual,
    createAlert: vi.fn(),
    updateAlert: vi.fn(),
  };
});

describe('AlertForm Component (Formik + Yup Validation)', () => {
  let store;

  beforeEach(() => {
    vi.clearAllMocks();
    store = createStore();
    store.set(currentUserAtom, { id: 1, username: 'leekwan', role: 'ADMIN' });
    store.set(assetsAtom, [
      { id: 1, symbol: 'BTC/USDT', name: 'Bitcoin', last_d1_close: 95000 },
      { id: 2, symbol: 'ETH/USDT', name: 'Ethereum', last_d1_close: 3200 },
    ]);
    store.set(exchangesAtom, [{ id: 1, display_name: 'OKX Singapore', ccxt_id: 'okx' }]);
    store.set(editingAlertAtom, null);
  });

  it('validates RSI (14) bounds (1-99) and blocks out-of-range submissions', async () => {
    render(
      <Provider store={store}>
        <AlertForm />
      </Provider>
    );

    const conditionSelect = screen.getByLabelText(/Condition Trigger/i);
    fireEvent.change(conditionSelect, { target: { value: 'RSI_ABOVE' } });

    const targetInput = screen.getByLabelText(/RSI \(14\) Threshold/i);
    fireEvent.change(targetInput, { target: { value: '120' } });

    const submitBtn = screen.getByRole('button', { name: /Save Alert/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/RSI threshold must be between 1 and 99/i)).toBeInTheDocument();
    });
    expect(api.createAlert).not.toHaveBeenCalled();
  });

  it('pre-fills 200W SMA Generational Value Buy alert from editingAlertAtom and submits createAlert', async () => {
    api.createAlert.mockResolvedValue({ success: true, alertId: 77 });
    store.set(editingAlertAtom, {
      isPrefill: true,
      asset_id: 1,
      exchange_id: 1,
      condition_type: 'BELOW',
      target_price: 68174.68,
      prefillLabel: '200W SMA Macro Floor ($68,174.68)',
    });

    const onAlertSaved = vi.fn();

    render(
      <Provider store={store}>
        <AlertForm onAlertSaved={onAlertSaved} />
      </Provider>
    );

    expect(screen.getByText(/200W SMA Value Buy Alert/i)).toBeInTheDocument();
    const targetInput = screen.getByLabelText(/Target Price/i);
    expect(targetInput).toHaveValue(68174.68);

    const submitBtn = screen.getByRole('button', { name: /Save Alert/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(api.createAlert).toHaveBeenCalledWith(
        expect.objectContaining({
          asset_id: 1,
          exchange_id: 1,
          condition_type: 'BELOW',
          condition_metric: 'PRICE',
          target_price: 68174.68,
        })
      );
    });
    expect(onAlertSaved).toHaveBeenCalled();
  });
});
