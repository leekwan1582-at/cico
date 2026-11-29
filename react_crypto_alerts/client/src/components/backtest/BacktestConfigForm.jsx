/**
 * @file Gunbot Quant Strategy & Simulation Configuration Form (`Formik` + `Yup`)
 * @description Provides Market & Timeframe Scope, Capital/Sizing/Fee controls,
 * `<optgroup>` Strategy Selector matching `Gunbot_Quant.pdf`, dynamic strategy parameter inputs,
 * and Global Risk Controls (`take_profit_pct`, `stop_loss_pct`, `trailing_stop_pct`).
 * @module components/backtest/BacktestConfigForm
 */

import { useAtom, useAtomValue } from 'jotai';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import PropTypes from 'prop-types';
import {
  assetsAtom,
  exchangesAtom,
  activeBacktestConfigAtom,
} from '../../atoms/cryptoAlertsAtoms.js';
import {
  GQ_STRATEGIES_CATALOG,
  getStrategyMeta,
  buildDefaultParamsForStrategy,
} from '../../utils/backtestCatalog.js';

const backtestConfigSchema = Yup.object({
  scope: Yup.string().oneOf(['SINGLE_PAIR', 'WATCHLIST_BATCH']).required(),
  asset_id: Yup.number().when('scope', {
    is: 'SINGLE_PAIR',
    then: (schema) => schema.integer().positive('Select an asset').required('Asset is required'),
    otherwise: (schema) => schema.optional(),
  }),
  exchange_id: Yup.number().integer().positive().required('Exchange is required'),
  timeframe: Yup.string().oneOf(['15m', '1h', '4h', '1d', '1w']).required(),
  lookback_candles: Yup.number().integer().min(30).max(500).required(),
  initial_capital: Yup.number()
    .typeError('Initial capital must be a number')
    .min(100, 'Minimum initial capital is $100')
    .max(1000000, 'Maximum initial capital is $1,000,000')
    .required('Initial capital is required'),
  position_size_pct: Yup.number()
    .typeError('Position size must be a percentage')
    .min(5, 'Minimum position size is 5%')
    .max(100, 'Maximum position size is 100%')
    .required('Position size is required'),
  fee_pct: Yup.number().min(0).max(1.0).required(),
  slippage_pct: Yup.number().min(0).max(0.5).required(),
  strategy_code: Yup.string().required('Strategy is required'),
  take_profit_pct: Yup.number().min(0.5, 'Min 0.5%').max(200, 'Max 200%').required(),
  stop_loss_pct: Yup.number().min(0.5, 'Min 0.5%').max(50, 'Max 50%').required(),
  trailing_stop_pct: Yup.number().min(0).max(30).required(),
});

const STRATEGY_GROUPS = Array.from(new Set(GQ_STRATEGIES_CATALOG.map((s) => s.group)));

export default function BacktestConfigForm({ onRunSimulation, onSavePreset, running = false }) {
  const assets = useAtomValue(assetsAtom);
  const exchanges = useAtomValue(exchangesAtom);
  const [activeConfig, setActiveConfig] = useAtom(activeBacktestConfigAtom);

  const initialValues = {
    ...activeConfig,
    asset_id: activeConfig.asset_id || assets[0]?.id || 1,
    exchange_id: activeConfig.exchange_id || exchanges[0]?.id || 1,
  };

  return (
    <div className="card shadow-sm">
      <div className="card-header bg-body-tertiary py-3 border-bottom">
        <h6 className="card-title fw-bold m-0 text-body">⚙️ Strategy &amp; Simulation Config</h6>
        <small className="text-secondary">
          Configure market scope, Gunbot Quant strategy &amp; risk limits
        </small>
      </div>
      <div className="card-body p-3">
        <Formik
          enableReinitialize
          initialValues={initialValues}
          validationSchema={backtestConfigSchema}
          onSubmit={async (values) => {
            setActiveConfig(values);
            if (typeof onRunSimulation === 'function') {
              await onRunSimulation(values);
            }
          }}
        >
          {({ values, setFieldValue }) => {
            const strategyMeta = getStrategyMeta(values.strategy_code);

            return (
              <Form noValidate>
                {/* 1. Market & Timeframe Scope */}
                <div className="mb-3">
                  <label htmlFor="bt_scope" className="form-label small fw-semibold mb-1">
                    Execution Scope
                  </label>
                  <Field
                    as="select"
                    id="bt_scope"
                    name="scope"
                    className="form-select form-select-sm"
                  >
                    <option value="SINGLE_PAIR">Single Pair (Deep Dive)</option>
                    <option value="WATCHLIST_BATCH">Batch Entire Watchlist</option>
                  </Field>
                </div>

                {values.scope === 'SINGLE_PAIR' && (
                  <div className="mb-3">
                    <label htmlFor="bt_asset_id" className="form-label small fw-semibold mb-1">
                      Crypto Asset
                    </label>
                    <Field
                      as="select"
                      id="bt_asset_id"
                      name="asset_id"
                      className="form-select form-select-sm"
                    >
                      {assets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.symbol} — {a.name}
                        </option>
                      ))}
                    </Field>
                    <ErrorMessage
                      name="asset_id"
                      component="div"
                      className="text-danger small mt-1"
                    />
                  </div>
                )}

                <div className="row g-2 mb-3">
                  <div className="col-4">
                    <label htmlFor="bt_exchange_id" className="form-label small fw-semibold mb-1">
                      Exchange
                    </label>
                    <Field
                      as="select"
                      id="bt_exchange_id"
                      name="exchange_id"
                      className="form-select form-select-sm"
                    >
                      {exchanges.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.display_name}
                        </option>
                      ))}
                    </Field>
                  </div>
                  <div className="col-4">
                    <label htmlFor="bt_timeframe" className="form-label small fw-semibold mb-1">
                      Timeframe
                    </label>
                    <Field
                      as="select"
                      id="bt_timeframe"
                      name="timeframe"
                      className="form-select form-select-sm"
                    >
                      <option value="15m">15m</option>
                      <option value="1h">1h</option>
                      <option value="4h">4h</option>
                      <option value="1d">1d</option>
                      <option value="1w">1w</option>
                    </Field>
                  </div>
                  <div className="col-4">
                    <label htmlFor="bt_lookback" className="form-label small fw-semibold mb-1">
                      Candles
                    </label>
                    <Field
                      as="select"
                      id="bt_lookback"
                      name="lookback_candles"
                      className="form-select form-select-sm"
                    >
                      <option value={30}>30</option>
                      <option value={90}>90</option>
                      <option value={180}>180</option>
                      <option value={250}>250</option>
                    </Field>
                  </div>
                </div>

                {/* 2. Capital, Sizing & Fee Model */}
                <div className="p-2 mb-3 rounded bg-body-tertiary border">
                  <div className="small fw-bold text-secondary mb-2">
                    💰 Capital, Sizing &amp; Fees
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label htmlFor="bt_capital" className="form-label small mb-1">
                        Initial Capital ($)
                      </label>
                      <Field
                        id="bt_capital"
                        name="initial_capital"
                        type="number"
                        step="100"
                        className="form-control form-control-sm"
                      />
                      <ErrorMessage
                        name="initial_capital"
                        component="div"
                        className="text-danger small mt-1"
                      />
                    </div>
                    <div className="col-6">
                      <label htmlFor="bt_pos_size" className="form-label small mb-1">
                        Position Size (%)
                      </label>
                      <Field
                        id="bt_pos_size"
                        name="position_size_pct"
                        type="number"
                        step="5"
                        className="form-control form-control-sm"
                      />
                      <ErrorMessage
                        name="position_size_pct"
                        component="div"
                        className="text-danger small mt-1"
                      />
                    </div>
                    <div className="col-6">
                      <label htmlFor="bt_fee" className="form-label small mb-1">
                        Fee (%)
                      </label>
                      <Field
                        id="bt_fee"
                        name="fee_pct"
                        type="number"
                        step="0.01"
                        className="form-control form-control-sm"
                      />
                    </div>
                    <div className="col-6">
                      <label htmlFor="bt_slippage" className="form-label small mb-1">
                        Slippage (%)
                      </label>
                      <Field
                        id="bt_slippage"
                        name="slippage_pct"
                        type="number"
                        step="0.01"
                        className="form-control form-control-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Gunbot Quant Strategy Selector & Dynamic Parameters */}
                <div className="mb-3">
                  <label htmlFor="bt_strategy_code" className="form-label small fw-semibold mb-1">
                    Gunbot Quant Strategy
                  </label>
                  <Field
                    as="select"
                    id="bt_strategy_code"
                    name="strategy_code"
                    className="form-select form-select-sm"
                    onChange={(e) => {
                      const nextCode = e.target.value;
                      setFieldValue('strategy_code', nextCode);
                      setFieldValue('params', buildDefaultParamsForStrategy(nextCode));
                    }}
                  >
                    {STRATEGY_GROUPS.map((groupName) => (
                      <optgroup key={groupName} label={groupName}>
                        {GQ_STRATEGIES_CATALOG.filter((s) => s.group === groupName).map((st) => (
                          <option key={st.code} value={st.code}>
                            {st.pdfRef} {st.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </Field>
                  <small className="text-secondary d-block mt-1" style={{ fontSize: '0.73rem' }}>
                    {strategyMeta.description}
                  </small>
                </div>

                {/* Dynamic Strategy Parameters */}
                {strategyMeta.paramFields?.length > 0 && (
                  <div className="p-2 mb-3 rounded bg-body-tertiary border">
                    <div className="small fw-bold text-secondary mb-2">
                      🎛️ Strategy Parameters ({strategyMeta.pdfRef})
                    </div>
                    <div className="row g-2">
                      {strategyMeta.paramFields.map((pf) => (
                        <div key={pf.key} className={pf.type === 'text' ? 'col-12' : 'col-6'}>
                          <label htmlFor={`param_${pf.key}`} className="form-label small mb-1">
                            {pf.label}
                          </label>
                          {pf.type === 'select' ? (
                            <Field
                              as="select"
                              id={`param_${pf.key}`}
                              name={`params.${pf.key}`}
                              className="form-select form-select-sm"
                            >
                              {pf.options.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </Field>
                          ) : pf.type === 'text' ? (
                            <Field
                              id={`param_${pf.key}`}
                              name={`params.${pf.key}`}
                              type="text"
                              className="form-control form-control-sm font-monospace"
                            />
                          ) : (
                            <Field
                              id={`param_${pf.key}`}
                              name={`params.${pf.key}`}
                              type="number"
                              min={pf.min}
                              max={pf.max}
                              step={pf.step}
                              className="form-control form-control-sm"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. Global Risk Controls */}
                <div className="p-2 mb-3 rounded bg-body-tertiary border">
                  <div className="small fw-bold text-secondary mb-2">🛡️ Global Risk Controls</div>
                  <div className="row g-2">
                    <div className="col-4">
                      <label htmlFor="bt_tp" className="form-label small mb-1">
                        Take Profit %
                      </label>
                      <Field
                        id="bt_tp"
                        name="take_profit_pct"
                        type="number"
                        step="0.5"
                        className="form-control form-control-sm"
                      />
                    </div>
                    <div className="col-4">
                      <label htmlFor="bt_sl" className="form-label small mb-1">
                        Stop Loss %
                      </label>
                      <Field
                        id="bt_sl"
                        name="stop_loss_pct"
                        type="number"
                        step="0.5"
                        className="form-control form-control-sm"
                      />
                    </div>
                    <div className="col-4">
                      <label htmlFor="bt_tsl" className="form-label small mb-1">
                        Trailing %
                      </label>
                      <Field
                        id="bt_tsl"
                        name="trailing_stop_pct"
                        type="number"
                        step="0.5"
                        className="form-control form-control-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="d-flex gap-2">
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm flex-grow-1 fw-semibold"
                    disabled={running}
                  >
                    {running ? '⏳ Simulating...' : '▶️ Run Simulation'}
                  </button>
                  {typeof onSavePreset === 'function' && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => onSavePreset(values)}
                      title="Save Strategy Preset"
                    >
                      💾 Save
                    </button>
                  )}
                </div>
              </Form>
            );
          }}
        </Formik>
      </div>
    </div>
  );
}

BacktestConfigForm.propTypes = {
  onRunSimulation: PropTypes.func.isRequired,
  onSavePreset: PropTypes.func,
  running: PropTypes.bool,
};
