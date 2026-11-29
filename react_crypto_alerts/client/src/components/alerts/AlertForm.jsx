/**
 * @file Formik + Yup Price & Technical Indicator Alert Form & SweetAlert2 Modal Component
 * @description Supports creating and editing alerts across Static Price (`ABOVE`, `BELOW`),
 * 24h Percentage Return (`PCT_CHANGE_24H_ABOVE`, `PCT_CHANGE_24H_BELOW`),
 * Trailing Stop (`TRAILING_STOP`), and Technical Indicators (`RSI_ABOVE`, `RSI_BELOW`,
 * `SMA_GOLDEN_CROSS`, `SMA_DEATH_CROSS`, `VOLUME_SPIKE`), plus 1-click 200W SMA Buy prefill.
 * Renders as a SweetAlert2-styled popup dialog when `modal` is true and `editingAlertAtom` is active,
 * or inline when rendered directly in unit tests.
 * @module components/alerts/AlertForm
 */

import { useEffect } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import PropTypes from 'prop-types';
import Swal from 'sweetalert2';
import {
  currentUserAtom,
  assetsAtom,
  exchangesAtom,
  editingAlertAtom,
} from '../../atoms/cryptoAlertsAtoms.js';
import { createAlert, updateAlert } from '../../api/cryptoAlertsApi.js';

function resolveConditionMeta(conditionType = 'ABOVE') {
  const upper = String(conditionType).toUpperCase();
  if (upper.startsWith('PCT_CHANGE_24H')) {
    return {
      metric: 'PCT_CHANGE_24H',
      label: '24h Return Threshold (%)',
      prefix: '%',
      placeholder: 'e.g. 5.0',
      help: 'Alert triggers when 24h rolling percentage change meets this threshold (0.1% - 500%).',
      min: 0.1,
      max: 500,
      isCrossover: false,
    };
  }
  if (upper === 'TRAILING_STOP') {
    return {
      metric: 'TRAILING_STOP',
      label: 'Trailing Drawdown from Peak (%)',
      prefix: '%',
      placeholder: 'e.g. 8.0',
      help: 'Alert triggers when price drops by X% from the highest peak recorded since creation (0.1% - 90%).',
      min: 0.1,
      max: 90,
      isCrossover: false,
    };
  }
  if (upper.startsWith('RSI_')) {
    return {
      metric: 'RSI_14',
      label: 'RSI (14) Threshold (1 - 99)',
      prefix: 'RSI',
      placeholder: upper === 'RSI_ABOVE' ? '70' : '30',
      help: 'Alert triggers when 14-period Wilder RSI crosses your overbought (70) or oversold (30) level (1 - 99).',
      min: 1,
      max: 99,
      isCrossover: false,
    };
  }
  if (upper.startsWith('SMA_')) {
    return {
      metric: 'SMA_CROSS',
      label: 'SMA 50 / 200 Crossover Event',
      prefix: 'SMA',
      placeholder: '1',
      help: 'Triggers automatically when the 50-period SMA crosses the 200-period SMA.',
      min: 0,
      max: 1000000,
      isCrossover: true,
    };
  }
  if (upper === 'VOLUME_SPIKE') {
    return {
      metric: 'VOLUME_SPIKE',
      label: 'Volume Multiplier vs 20-Day Avg (1.1x - 50x)',
      prefix: '×',
      placeholder: 'e.g. 2.5',
      help: 'Alert triggers when daily volume exceeds N times the 20-day moving average volume (1.1x - 50.0x).',
      min: 1.1,
      max: 50,
      isCrossover: false,
    };
  }
  return {
    metric: 'PRICE',
    label: 'Target Price ($ USD)',
    prefix: '$',
    placeholder: 'e.g. 95000.00',
    help: 'Alert will trigger when market close meets or crosses this USD price target (> $0).',
    min: 0.0001,
    max: 100000000,
    isCrossover: false,
  };
}

const alertValidationSchema = Yup.object({
  asset_id: Yup.number()
    .typeError('Please select a crypto asset')
    .integer()
    .positive('Please select a crypto asset')
    .required('Crypto asset is required'),
  exchange_id: Yup.number()
    .typeError('Please select an exchange')
    .integer()
    .positive('Please select an exchange')
    .required('Exchange is required'),
  condition_type: Yup.string()
    .oneOf([
      'ABOVE',
      'BELOW',
      'PCT_CHANGE_24H_ABOVE',
      'PCT_CHANGE_24H_BELOW',
      'TRAILING_STOP',
      'RSI_ABOVE',
      'RSI_BELOW',
      'SMA_GOLDEN_CROSS',
      'SMA_DEATH_CROSS',
      'VOLUME_SPIKE',
    ])
    .required('Condition trigger is required'),
  target_price: Yup.number()
    .transform((value, originalValue) =>
      originalValue === '' || originalValue === null ? undefined : value
    )
    .when('condition_type', ([conditionType], schema) => {
      const meta = resolveConditionMeta(conditionType);
      if (meta.isCrossover) {
        return schema.optional().default(1);
      }
      if (meta.metric === 'RSI_14') {
        return schema
          .typeError('RSI threshold must be a number between 1 and 99')
          .required('RSI threshold is required')
          .min(1, 'RSI threshold must be between 1 and 99')
          .max(99, 'RSI threshold must be between 1 and 99');
      }
      if (meta.metric === 'TRAILING_STOP') {
        return schema
          .typeError('Trailing drawdown must be a percentage between 0.1% and 90%')
          .required('Trailing drawdown % is required')
          .min(0.1, 'Trailing stop drawdown must be at least 0.1%')
          .max(90, 'Trailing stop drawdown cannot exceed 90%');
      }
      if (meta.metric === 'VOLUME_SPIKE') {
        return schema
          .typeError('Volume spike multiplier must be between 1.1x and 50.0x')
          .required('Volume spike multiplier is required')
          .min(1.1, 'Volume multiplier must be at least 1.1x')
          .max(50, 'Volume multiplier cannot exceed 50.0x');
      }
      return schema
        .typeError('Target price must be a positive number')
        .required('Target threshold is required')
        .positive('Target price must be greater than 0');
    }),
  notification_channel: Yup.string()
    .oneOf(['IN_APP', 'TELEGRAM', 'DISCORD', 'EMAIL'])
    .required('Notification channel is required'),
  recipient_target: Yup.string().max(255, 'Recipient target must be 255 characters or less'),
});

export default function AlertForm({ onAlertSaved, modal = false }) {
  const currentUser = useAtomValue(currentUserAtom);
  const assets = useAtomValue(assetsAtom);
  const exchanges = useAtomValue(exchangesAtom);
  const [editingAlert, setEditingAlert] = useAtom(editingAlertAtom);

  const isOpen = !modal || Boolean(editingAlert);

  useEffect(() => {
    if (!modal || !isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setEditingAlert(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modal, isOpen, setEditingAlert]);

  if (!isOpen) {
    return null;
  }

  const isEditingExisting = Boolean(editingAlert && editingAlert.id && !editingAlert.isPrefill);
  const isPrefill = Boolean(editingAlert && editingAlert.isPrefill);

  const defaultAssetId = editingAlert?.asset_id || assets[0]?.id || 1;
  const defaultExchangeId = editingAlert?.exchange_id || exchanges[0]?.id || 1;

  const initialValues = {
    asset_id: defaultAssetId,
    exchange_id: defaultExchangeId,
    condition_type: editingAlert?.condition_type || 'ABOVE',
    target_price:
      editingAlert?.target_price !== undefined && editingAlert?.target_price !== null
        ? Number(editingAlert.target_price)
        : '',
    notification_channel: editingAlert?.notification_channel || 'IN_APP',
    recipient_target:
      editingAlert?.recipient_target && !String(editingAlert.recipient_target).includes('*')
        ? editingAlert.recipient_target
        : '',
  };

  const handleSubmit = async (values, { setSubmitting, resetForm, setStatus }) => {
    setStatus(null);
    try {
      const meta = resolveConditionMeta(values.condition_type);
      const payload = {
        asset_id: Number(values.asset_id),
        exchange_id: Number(values.exchange_id),
        condition_type: values.condition_type,
        condition_metric: meta.metric,
        target_price: meta.isCrossover ? 1 : Number(values.target_price),
        notification_channel: values.notification_channel,
        recipient_target: values.recipient_target ? values.recipient_target.trim() : '',
      };

      if (isEditingExisting) {
        await updateAlert(editingAlert.id, payload);
      } else {
        await createAlert(payload);
      }

      setEditingAlert(null);
      resetForm();

      if (typeof onAlertSaved === 'function') {
        await onAlertSaved();
      }

      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: isEditingExisting
            ? `Alert #${editingAlert.id} updated & re-armed`
            : 'Price alert created',
          showConfirmButton: false,
          timer: 2800,
        });
      }
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        (typeof err?.response?.data === 'string' ? err.response.data : null) ||
        err.message ||
        'Failed to save alert';
      setStatus(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const formCardContent = (
    <div
      className={`card ${modal ? 'border-0 shadow-lg swal2-show' : 'shadow-sm'}`}
      id="alertFormCard"
      style={
        modal
          ? {
              borderRadius: '0.75rem',
              overflow: 'hidden',
            }
          : undefined
      }
    >
      <div className="card-header bg-body-tertiary py-3 border-bottom">
        <div className="d-flex justify-content-between align-items-center">
          <h5 className="card-title fw-bold m-0 text-body">
            {isEditingExisting
              ? '✏️ Edit Price Alert'
              : isPrefill
                ? '💎 200W SMA Value Buy Alert'
                : '➕ Create Price Alert'}
          </h5>
          {(modal || isEditingExisting || isPrefill) && (
            <button
              type="button"
              className={modal ? 'btn-close' : 'btn btn-sm btn-outline-secondary py-0 px-2'}
              aria-label="Close"
              onClick={() => setEditingAlert(null)}
            >
              {!modal && 'Clear'}
            </button>
          )}
        </div>
        <small className="text-secondary">
          {isEditingExisting
            ? `Update threshold and conditions for alert #${editingAlert.id}`
            : isPrefill
              ? editingAlert.prefillLabel || 'Pre-filled from 200-Week SMA Generational Value floor'
              : 'Configure target price or technical indicator trigger'}
        </small>
      </div>

      <div className="card-body p-3 text-start">
        <Formik
          enableReinitialize
          initialValues={initialValues}
          validationSchema={alertValidationSchema}
          onSubmit={handleSubmit}
        >
          {({ values, isSubmitting, status, setFieldValue }) => {
            const meta = resolveConditionMeta(values.condition_type);

            return (
              <Form noValidate>
                {status && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {status}
                  </div>
                )}

                {/* Active Trader Badge */}
                <div className="mb-3">
                  <label className="form-label fw-semibold small text-secondary">
                    Active Trader
                  </label>
                  <div className="p-2 border rounded bg-body-tertiary d-flex align-items-center gap-2">
                    <span>👤</span>
                    <strong>{currentUser ? currentUser.username : 'Default Trader'}</strong>
                    <span className="badge bg-success-subtle text-success border border-success-subtle ms-auto">
                      Authenticated
                    </span>
                  </div>
                </div>

                {/* Crypto Asset Dropdown */}
                <div className="mb-3">
                  <label htmlFor="asset_id" className="form-label fw-semibold small">
                    Crypto Asset
                  </label>
                  <Field
                    as="select"
                    name="asset_id"
                    id="asset_id"
                    className="form-select form-select-sm"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.symbol} — {a.name} ($
                        {Number(a.last_d1_close).toLocaleString('en-US')})
                      </option>
                    ))}
                  </Field>
                  <ErrorMessage
                    name="asset_id"
                    component="div"
                    className="text-danger small mt-1"
                  />
                </div>

                {/* Exchange Dropdown */}
                <div className="mb-3">
                  <label htmlFor="exchange_id" className="form-label fw-semibold small">
                    Price Feed Exchange
                  </label>
                  <Field
                    as="select"
                    name="exchange_id"
                    id="exchange_id"
                    className="form-select form-select-sm"
                  >
                    {exchanges.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.display_name}
                      </option>
                    ))}
                  </Field>
                  <ErrorMessage
                    name="exchange_id"
                    component="div"
                    className="text-danger small mt-1"
                  />
                </div>

                {/* Trigger Condition Selection */}
                <div className="mb-3">
                  <label htmlFor="condition_type" className="form-label fw-semibold small d-block">
                    Condition Trigger
                  </label>
                  <Field
                    as="select"
                    name="condition_type"
                    id="condition_type"
                    className="form-select form-select-sm"
                    onChange={(e) => {
                      const nextCond = e.target.value;
                      setFieldValue('condition_type', nextCond);
                      const nextMeta = resolveConditionMeta(nextCond);
                      if (nextMeta.isCrossover) {
                        setFieldValue('target_price', 1);
                      } else if (nextCond === 'RSI_ABOVE' && !values.target_price) {
                        setFieldValue('target_price', 70);
                      } else if (nextCond === 'RSI_BELOW' && !values.target_price) {
                        setFieldValue('target_price', 30);
                      }
                    }}
                  >
                    <optgroup label="Static Price Target">
                      <option value="ABOVE">📈 Price ABOVE (&gt;= $)</option>
                      <option value="BELOW">📉 Price BELOW (&lt;= $)</option>
                    </optgroup>
                    <optgroup label="24h Percentage Return">
                      <option value="PCT_CHANGE_24H_ABOVE">🚀 24h Surge &gt;= (+X%)</option>
                      <option value="PCT_CHANGE_24H_BELOW">🩸 24h Drop &lt;= (-X%)</option>
                    </optgroup>
                    <optgroup label="Risk Management & Trailing Stops">
                      <option value="TRAILING_STOP">🛡️ Trailing Stop (X% drop from peak)</option>
                    </optgroup>
                    <optgroup label="Technical Indicators">
                      <option value="RSI_ABOVE">⚡ RSI (14) Overbought (&gt;= X)</option>
                      <option value="RSI_BELOW">⚡ RSI (14) Oversold (&lt;= X)</option>
                      <option value="SMA_GOLDEN_CROSS">✨ SMA 50/200 Golden Cross (Bullish)</option>
                      <option value="SMA_DEATH_CROSS">💀 SMA 50/200 Death Cross (Bearish)</option>
                      <option value="VOLUME_SPIKE">📊 Volume Spike (&gt;= N× 20d avg)</option>
                    </optgroup>
                  </Field>
                  <ErrorMessage
                    name="condition_type"
                    component="div"
                    className="text-danger small mt-1"
                  />
                </div>

                {/* Target Price / Threshold Input */}
                {!meta.isCrossover ? (
                  <div className="mb-3">
                    <label htmlFor="target_price" className="form-label fw-semibold small">
                      {meta.label}
                    </label>
                    <div className="input-group input-group-sm">
                      <span className="input-group-text">{meta.prefix}</span>
                      <Field
                        type="number"
                        step="any"
                        name="target_price"
                        id="target_price"
                        className="form-control"
                        placeholder={meta.placeholder}
                      />
                    </div>
                    <ErrorMessage
                      name="target_price"
                      component="div"
                      className="text-danger small mt-1"
                    />
                    <small className="text-secondary d-block mt-1" style={{ fontSize: '0.72rem' }}>
                      {meta.help}
                    </small>
                  </div>
                ) : (
                  <div className="mb-3 p-2 rounded bg-info-subtle text-info border border-info-subtle small">
                    <strong>✨ Automatic SMA 50/200 Crossover:</strong> {meta.help}
                  </div>
                )}

                {/* Notification Channel & Target */}
                <div className="mb-4 p-2 rounded bg-body-tertiary border">
                  <label
                    htmlFor="notification_channel"
                    className="form-label fw-semibold small mb-1 d-flex align-items-center justify-content-between"
                  >
                    <span>🔔 Alert Dispatch Channel</span>
                    <span
                      className="badge bg-primary-subtle text-primary border border-primary-subtle"
                      style={{ fontSize: '10px' }}
                    >
                      Instant Webhook
                    </span>
                  </label>
                  <div className="row g-2">
                    <div className="col-sm-5">
                      <Field
                        as="select"
                        name="notification_channel"
                        id="notification_channel"
                        className="form-select form-select-sm"
                      >
                        <option value="IN_APP">📱 In-App (Dashboard)</option>
                        <option value="TELEGRAM">✈️ Telegram</option>
                        <option value="DISCORD">💬 Discord Webhook</option>
                        <option value="EMAIL">✉️ Email</option>
                      </Field>
                    </div>
                    <div className="col-sm-7">
                      <Field
                        type="text"
                        name="recipient_target"
                        id="recipient_target"
                        className="form-control form-control-sm"
                        placeholder="e.g. @chat_id, webhook URL or email"
                      />
                    </div>
                  </div>
                  <ErrorMessage
                    name="recipient_target"
                    component="div"
                    className="text-danger small mt-1"
                  />
                </div>

                {/* Submit / Cancel Buttons */}
                <div className="d-flex gap-2">
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm flex-grow-1 fw-semibold"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? 'Saving...'
                      : isEditingExisting
                        ? '💾 Update Alert'
                        : '➕ Save Alert'}
                  </button>
                  {(modal || isEditingExisting || isPrefill) && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => setEditingAlert(null)}
                    >
                      Cancel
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

  if (!modal) {
    return formCardContent;
  }

  return (
    <div
      className="swal2-container swal2-center swal2-backdrop-show"
      role="dialog"
      aria-modal="true"
      aria-label="Create or Edit Price Alert Popup"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1060,
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        overflowY: 'auto',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setEditingAlert(null);
        }
      }}
    >
      <div style={{ width: '100%', maxWidth: '520px' }}>{formCardContent}</div>
    </div>
  );
}

AlertForm.propTypes = {
  onAlertSaved: PropTypes.func,
  modal: PropTypes.bool,
};
