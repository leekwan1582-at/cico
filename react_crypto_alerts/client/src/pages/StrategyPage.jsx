/**
 * @file Single-Resource Trading Strategy CRUD Page (`wouter` `/strategy` & `/strategy/:id` routes)
 * @description Split-view Master-Detail Strategy Manager allowing traders to Create, Read,
 * Update (`PUT`/`PATCH`), Duplicate, Import/Export Gunbot JSON, Set Default, Delete with
 * safeguard confirmation, guard unsaved edits, and launch any strategy directly in `/backtest`.
 * @module pages/StrategyPage
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAtom, useSetAtom } from 'jotai';
import { Link, useLocation, useRoute } from 'wouter';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import Swal from 'sweetalert2';
import {
  savedStrategiesAtom,
  activeBacktestConfigAtom,
} from '../atoms/cryptoAlertsAtoms.js';
import {
  fetchStrategies,
  fetchStrategyById,
  createStrategy,
  updateStrategy,
  patchStrategy,
  deleteStrategy,
} from '../api/cryptoAlertsApi.js';
import {
  GQ_STRATEGIES_CATALOG,
  getStrategyMeta,
  buildDefaultParamsForStrategy,
  buildGunbotConfigExport,
} from '../utils/backtestCatalog.js';
import Navbar from '../components/common/Navbar.jsx';

const STRATEGY_GROUPS = Array.from(new Set(GQ_STRATEGIES_CATALOG.map((s) => s.group)));
const VALID_TIMEFRAMES = ['15m', '1h', '4h', '1d', '1w'];
const INTRADAY_TIMEFRAMES = new Set(['15m', '1h']);
const SWING_TIMEFRAMES = new Set(['4h', '1d', '1w']);

const strategyFormSchema = Yup.object({
  name: Yup.string()
    .trim()
    .min(3, 'Strategy name must be at least 3 characters')
    .max(100, 'Strategy name must be 100 characters or less')
    .required('Strategy name is required before saving'),
  strategy_code: Yup.string().required('Strategy code is required'),
  timeframe: Yup.string().oneOf(VALID_TIMEFRAMES).required(),
  is_default: Yup.boolean(),
});

/**
 * Filters and sorts saved strategies by search query, regime/default pill, and sort order.
 */
function filterAndSortStrategies(strategies, { searchQuery, activeFilter, sortBy }) {
  const q = searchQuery.trim().toLowerCase();

  const filtered = strategies.filter((st) => {
    if (activeFilter === 'default' && !st.is_default) return false;
    if (activeFilter === 'intraday' && !INTRADAY_TIMEFRAMES.has(st.timeframe)) return false;
    if (activeFilter === 'swing' && !SWING_TIMEFRAMES.has(st.timeframe)) return false;

    if (!q) return true;
    return (
      (st.name || '').toLowerCase().includes(q) ||
      (st.strategy_code || '').toLowerCase().includes(q)
    );
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === 'alpha') {
      return (a.name || '').localeCompare(b.name || '');
    }
    if (sortBy === 'code') {
      return (a.strategy_code || '').localeCompare(b.strategy_code || '');
    }
    const timeA = new Date(a.updated_at || a.created_at || 0).getTime();
    const timeB = new Date(b.updated_at || b.created_at || 0).getTime();
    if (timeB !== timeA) return timeB - timeA;
    return Number(b.id || 0) - Number(a.id || 0);
  });
}

/**
 * Parses either a direct StrategyPreset JSON or an exported Gunbot `pairs` config JSON.
 */
function parseImportedGunbotJson(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid JSON structure.');
  }

  let candidateCode = raw.strategy_code;
  let candidateTimeframe = raw.timeframe;
  let candidateParams = raw.params;
  let candidateName = raw.name;

  if (!candidateCode && raw.pairs && typeof raw.pairs === 'object') {
    const firstExchange = Object.values(raw.pairs)[0];
    const firstPairEntry = firstExchange && Object.entries(firstExchange)[0];
    if (firstPairEntry) {
      const [pairName, pairCfg] = firstPairEntry;
      candidateCode = String(pairCfg?.strategy || '').toUpperCase();
      const override = pairCfg?.override || {};
      candidateTimeframe = override.PERIOD || '1d';
      candidateName = raw.gunbotStrategyPath
        ? `${pairName} ${raw.gunbotStrategyPath}`.slice(0, 100)
        : `Imported ${pairName}`.slice(0, 100);

      const meta = GQ_STRATEGIES_CATALOG.find((s) => s.code === candidateCode);
      const allowedKeys = new Set((meta?.paramFields || []).map((pf) => pf.key));
      candidateParams = {};
      Object.entries(override).forEach(([k, v]) => {
        if (allowedKeys.has(k)) {
          candidateParams[k] = v;
        }
      });
    }
  }

  const matchedCatalog = GQ_STRATEGIES_CATALOG.find(
    (s) => s.code === String(candidateCode || '').toUpperCase()
  );
  const resolvedCode = matchedCatalog ? matchedCatalog.code : 'SPOT_GRID_ADVANCED';
  const resolvedTimeframe = VALID_TIMEFRAMES.includes(candidateTimeframe)
    ? candidateTimeframe
    : '1d';

  return {
    name: String(candidateName || `Imported ${resolvedCode}`).trim().slice(0, 100),
    strategy_code: resolvedCode,
    timeframe: resolvedTimeframe,
    is_default: false,
    params: {
      ...buildDefaultParamsForStrategy(resolvedCode),
      ...(candidateParams && typeof candidateParams === 'object' ? candidateParams : {}),
    },
  };
}

export default function StrategyPage() {
  const [savedStrategies, setSavedStrategies] = useAtom(savedStrategiesAtom);
  const setActiveBacktestConfig = useSetAtom(activeBacktestConfigAtom);
  const [, setLocation] = useLocation();
  const [matchWithId, routeParams] = useRoute('/strategy/:id');

  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [sortBy, setSortBy] = useState('recent');
  const [selectedStrategy, setSelectedStrategy] = useState(null);
  const [draftOverride, setDraftOverride] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);

  const fileInputRef = useRef(null);

  const loadStrategies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchStrategies();
      if (Array.isArray(res?.strategies)) {
        setSavedStrategies(res.strategies);
      }
    } catch {
      // Retain current atom state if offline
    } finally {
      setLoading(false);
    }
  }, [setSavedStrategies]);

  useEffect(() => {
    loadStrategies();
  }, [loadStrategies]);

  useEffect(() => {
    let cancelled = false;
    async function loadSingleFromRoute() {
      if (!matchWithId || !routeParams?.id) {
        setSelectedStrategy(null);
        return;
      }
      const routeId = Number(routeParams.id);
      const localMatch = savedStrategies.find((s) => Number(s.id) === routeId);
      if (localMatch) {
        setSelectedStrategy(localMatch);
        setDraftOverride(null);
        return;
      }
      try {
        const res = await fetchStrategyById(routeId);
        if (!cancelled && res?.strategy) {
          setSelectedStrategy(res.strategy);
          setDraftOverride(null);
        }
      } catch {
        // Ignore if not found
      }
    }
    loadSingleFromRoute();
    return () => {
      cancelled = true;
    };
  }, [matchWithId, routeParams?.id, savedStrategies]);

  const initialValues = selectedStrategy
    ? {
        name: selectedStrategy.name || '',
        strategy_code: selectedStrategy.strategy_code || 'SPOT_GRID_ADVANCED',
        timeframe: selectedStrategy.timeframe || '1d',
        is_default: Boolean(selectedStrategy.is_default),
        params: {
          ...buildDefaultParamsForStrategy(selectedStrategy.strategy_code),
          ...(selectedStrategy.params || {}),
        },
      }
    : draftOverride || {
        name: '',
        strategy_code: 'SPOT_GRID_ADVANCED',
        timeframe: '1d',
        is_default: false,
        params: buildDefaultParamsForStrategy('SPOT_GRID_ADVANCED'),
      };

  const persistStrategy = async (values, { forceCreate = false } = {}) => {
    setStatusMsg(null);
    const payload = {
      name: values.name.trim(),
      strategy_code: values.strategy_code,
      timeframe: values.timeframe,
      is_default: Boolean(values.is_default),
      params: values.params || {},
    };

    if (!forceCreate && selectedStrategy?.id) {
      const res = await updateStrategy(selectedStrategy.id, payload);
      const updated = res?.strategy || { ...selectedStrategy, ...payload };
      setSavedStrategies((prev) =>
        prev.map((s) => {
          if (Number(s.id) === Number(updated.id)) return updated;
          return updated.is_default ? { ...s, is_default: false } : s;
        })
      );
      setSelectedStrategy(updated);
      setDraftOverride(null);
      setStatusMsg({ type: 'success', text: `Updated strategy "${updated.name}".` });
      return updated;
    }

    const res = await createStrategy(payload);
    const created = res?.strategy || {
      id: Date.now(),
      ...payload,
      created_at: new Date().toISOString(),
    };
    setSavedStrategies((prev) => [
      created,
      ...prev.map((s) => (created.is_default ? { ...s, is_default: false } : s)),
    ]);
    setSelectedStrategy(created);
    setDraftOverride(null);
    setStatusMsg({ type: 'success', text: `Created strategy "${created.name}".` });
    return created;
  };

  const handleSubmit = async (values, { setSubmitting, resetForm }) => {
    try {
      const saved = await persistStrategy(values, { forceCreate: false });
      resetForm({
        values: {
          name: saved.name || values.name.trim(),
          strategy_code: saved.strategy_code || values.strategy_code,
          timeframe: saved.timeframe || values.timeframe,
          is_default: Boolean(saved.is_default),
          params: saved.params || values.params || {},
        },
      });
    } catch (err) {
      setStatusMsg({
        type: 'danger',
        text: err?.response?.data?.error || err.message || 'Failed to save strategy',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAsNewCopy = async (values, { setSubmitting, resetForm }) => {
    const trimmedName = values.name.trim();
    const copyName = trimmedName.endsWith('(Copy)')
      ? trimmedName.slice(0, 100)
      : `${trimmedName} (Copy)`.slice(0, 100);
    try {
      setSubmitting(true);
      const created = await persistStrategy(
        { ...values, name: copyName, is_default: false },
        { forceCreate: true }
      );
      resetForm({
        values: {
          name: created.name,
          strategy_code: created.strategy_code,
          timeframe: created.timeframe,
          is_default: Boolean(created.is_default),
          params: created.params || {},
        },
      });
      setLocation(`/strategy/${created.id}`);
    } catch (err) {
      setStatusMsg({
        type: 'danger',
        text: err?.response?.data?.error || err.message || 'Failed to save copy',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const guardUnsavedChanges = async (dirty, values, onProceed) => {
    if (!dirty || typeof Swal?.fire !== 'function') {
      onProceed();
      return;
    }

    const result = await Swal.fire({
      icon: 'warning',
      title: 'Unsaved Parameter Changes',
      text: `You have unsaved edits in "${values.name || 'this strategy'}". Switching now will discard your changes.`,
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: 'Save & Switch',
      denyButtonText: 'Discard Changes',
      cancelButtonText: 'Stay & Keep Editing',
    });

    if (result?.isConfirmed) {
      try {
        await persistStrategy(values, { forceCreate: !selectedStrategy?.id });
        onProceed();
      } catch (err) {
        setStatusMsg({
          type: 'danger',
          text: err?.response?.data?.error || err.message || 'Failed to save changes',
        });
      }
      return;
    }

    if (result?.isDenied) {
      onProceed();
    }
  };

  const handleSetDefault = async (strategy) => {
    try {
      await patchStrategy(strategy.id, { is_default: true });
      setSavedStrategies((prev) =>
        prev.map((s) => ({
          ...s,
          is_default: Number(s.id) === Number(strategy.id),
        }))
      );
      if (selectedStrategy && Number(selectedStrategy.id) === Number(strategy.id)) {
        setSelectedStrategy({ ...selectedStrategy, is_default: true });
      }
      setStatusMsg({ type: 'success', text: `"${strategy.name}" set as Default preset.` });
    } catch (err) {
      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          icon: 'error',
          title: 'Failed to Update Default',
          text: err?.response?.data?.error || err.message,
        });
      }
    }
  };

  const handleDelete = async (strategy) => {
    if (typeof Swal?.fire === 'function') {
      const defaultWarningHtml = strategy.is_default
        ? `<div class="alert alert-warning text-start small mt-3 mb-0 py-2">
             <strong>⚠️ Default Strategy Warning:</strong> This preset is currently marked as your <strong>★ Default</strong>. Deleting it will leave your account without a default fallback until you assign another preset.
           </div>`
        : '';
      const confirmation = await Swal.fire({
        icon: 'warning',
        title: 'Delete Strategy Preset?',
        html: `Are you sure you want to delete <strong>"${strategy.name}"</strong>? This preset and its parameters will be permanently removed.${defaultWarningHtml}`,
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        confirmButtonText: 'Delete Strategy',
        cancelButtonText: 'Cancel',
      });
      if (!confirmation?.isConfirmed) return;
    }

    try {
      await deleteStrategy(strategy.id);
      setSavedStrategies((prev) => prev.filter((s) => Number(s.id) !== Number(strategy.id)));
      if (selectedStrategy && Number(selectedStrategy.id) === Number(strategy.id)) {
        setSelectedStrategy(null);
        setDraftOverride(null);
        setLocation('/strategy');
      }
      setStatusMsg({ type: 'info', text: `Deleted strategy "${strategy.name}".` });
    } catch (err) {
      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          icon: 'error',
          title: 'Delete Failed',
          text: err?.response?.data?.error || err.message,
        });
      }
    }
  };

  const handleDuplicateIntoCreateMode = (sourceValues) => {
    const baseName = (sourceValues.name || 'Strategy').trim();
    const copyName = `${baseName} (Copy)`.slice(0, 100);
    setSelectedStrategy(null);
    setDraftOverride({
      name: copyName,
      strategy_code: sourceValues.strategy_code || 'SPOT_GRID_ADVANCED',
      timeframe: sourceValues.timeframe || '1d',
      is_default: false,
      params: {
        ...buildDefaultParamsForStrategy(sourceValues.strategy_code),
        ...(sourceValues.params || {}),
      },
    });
    setStatusMsg({
      type: 'info',
      text: `Cloned "${baseName}" into a new draft. Click Create Strategy to save.`,
    });
    setLocation('/strategy');
  };

  const handleImportJsonFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const importedDraft = parseImportedGunbotJson(parsed);
      setSelectedStrategy(null);
      setDraftOverride(importedDraft);
      setStatusMsg({
        type: 'info',
        text: `Imported "${importedDraft.name}" (${importedDraft.strategy_code}). Review and click Create Strategy to save.`,
      });
      setLocation('/strategy');
    } catch (err) {
      setStatusMsg({
        type: 'danger',
        text: `Import failed: ${err.message || 'Invalid Gunbot JSON file.'}`,
      });
    }
  };

  const handleTestInBacktest = (values) => {
    setActiveBacktestConfig((prev) => ({
      ...prev,
      strategy_code: values.strategy_code,
      timeframe: values.timeframe,
      params: values.params || buildDefaultParamsForStrategy(values.strategy_code),
    }));
    setLocation('/backtest');
  };

  const handleExportGunbotJson = (values) => {
    const jsonPayload = buildGunbotConfigExport(values, 'BTC/USDT');
    const blob = new Blob([JSON.stringify(jsonPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gunbot_${values.strategy_code.toLowerCase()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredStrategies = filterAndSortStrategies(savedStrategies, {
    searchQuery,
    activeFilter,
    sortBy,
  });

  return (
    <>
      <Navbar />
      <main className="container-fluid px-4 py-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
          <div>
            <h4 className="fw-bold mb-1">⚙️ Gunbot Quant — Strategy Manager</h4>
            <small className="text-secondary">
              Create, edit, set defaults, and manage individual Gunbot Quant strategy presets
            </small>
          </div>
          <div className="d-flex gap-2">
            <Link href="/backtest" className="btn btn-sm btn-outline-warning fw-semibold text-decoration-none">
              🧪 Open Backtest Lab
            </Link>
            <Link href="/" className="btn btn-sm btn-outline-secondary text-decoration-none">
              ← Back to Dashboard
            </Link>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="d-none"
          aria-label="Import Gunbot JSON file"
          onChange={handleImportJsonFile}
        />

        <Formik
          enableReinitialize
          initialValues={initialValues}
          validationSchema={strategyFormSchema}
          onSubmit={handleSubmit}
        >
          {({ values, dirty, isSubmitting, setFieldValue, resetForm, setSubmitting }) => {
            const meta = getStrategyMeta(values.strategy_code);
            const isEditMode = Boolean(selectedStrategy?.id);

            const statusBadge = !isEditMode
              ? { label: 'New Draft', cls: 'bg-primary-subtle text-primary border border-primary-subtle' }
              : dirty
                ? { label: 'Unsaved Changes', cls: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle' }
                : { label: 'Saved', cls: 'bg-success-subtle text-success border border-success-subtle' };

            return (
              <div className="row g-4 align-items-start">
                {/* Left Column: Saved Strategies List */}
                <section className="col-lg-5 col-md-5 col-sm-12">
                  <div className="card shadow-sm">
                    <div className="card-header bg-body-tertiary py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
                      <h6 className="fw-bold m-0">🗂️ Saved Strategies ({filteredStrategies.length})</h6>
                      <div className="d-flex align-items-center gap-2">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          title="Import Gunbot JSON preset"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          📥 Import JSON
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary fw-semibold"
                          onClick={() =>
                            guardUnsavedChanges(dirty, values, () => {
                              setSelectedStrategy(null);
                              setDraftOverride(null);
                              setStatusMsg(null);
                              setLocation('/strategy');
                            })
                          }
                        >
                          ➕ New Strategy
                        </button>
                      </div>
                    </div>

                    <div className="card-body p-3">
                      {/* Search Input with Clear Button */}
                      <div className="input-group input-group-sm mb-2">
                        <span className="input-group-text">🔍</span>
                        <input
                          type="search"
                          className="form-control"
                          placeholder="Search saved strategies by name or code..."
                          aria-label="Search saved strategies"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            aria-label="Clear search"
                            onClick={() => setSearchQuery('')}
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      {/* Filter Pills & Sort Controls */}
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-2 mb-3 border-bottom">
                        <div className="d-flex flex-wrap gap-1" role="group" aria-label="Filter strategies">
                          {[
                            { id: 'all', label: 'All' },
                            { id: 'default', label: '★ Default' },
                            { id: 'intraday', label: '15m–1h' },
                            { id: 'swing', label: '4h–1w' },
                          ].map((pill) => (
                            <button
                              key={pill.id}
                              type="button"
                              className={`btn btn-sm py-0 px-2 ${
                                activeFilter === pill.id
                                  ? 'btn-primary fw-semibold'
                                  : 'btn-outline-secondary'
                              }`}
                              onClick={() => setActiveFilter(pill.id)}
                            >
                              {pill.label}
                            </button>
                          ))}
                        </div>

                        <select
                          aria-label="Sort strategies"
                          className="form-select form-select-sm w-auto"
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value)}
                        >
                          <option value="recent">Sort: Recently Modified</option>
                          <option value="alpha">Sort: A → Z</option>
                          <option value="code">Sort: Strategy Code</option>
                        </select>
                      </div>

                      {loading ? (
                        <div className="text-center py-4 text-secondary small">
                          Loading saved strategies...
                        </div>
                      ) : filteredStrategies.length === 0 ? (
                        <div className="text-center py-4 text-secondary small">
                          No matching strategies. Adjust filters or create one on the right!
                        </div>
                      ) : (
                        <div
                          className="list-group list-group-flush"
                          style={{ maxHeight: '540px', overflowY: 'auto' }}
                        >
                          {filteredStrategies.map((st) => {
                            const isActive =
                              selectedStrategy && Number(selectedStrategy.id) === Number(st.id);
                            return (
                              <div
                                key={st.id}
                                className={`list-group-item px-2 py-2 ${
                                  isActive
                                    ? 'bg-primary-subtle border-start border-4 border-primary rounded'
                                    : ''
                                }`}
                              >
                                <div className="d-flex justify-content-between align-items-start gap-2">
                                  <div>
                                    <div className="fw-bold small">
                                      {st.name}{' '}
                                      {st.is_default && (
                                        <span className="badge bg-warning text-dark ms-1">
                                          ⭐ Default
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-secondary" style={{ fontSize: '0.72rem' }}>
                                      <code>{st.strategy_code}</code> • {st.timeframe}
                                    </div>
                                  </div>
                                  <div className="d-flex gap-1">
                                    {!st.is_default && (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-outline-warning py-0 px-2"
                                        onClick={() => handleSetDefault(st)}
                                        title="Set as Default Strategy"
                                      >
                                        ⭐
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-secondary py-0 px-2"
                                      title="Duplicate Strategy"
                                      onClick={() =>
                                        guardUnsavedChanges(dirty, values, () =>
                                          handleDuplicateIntoCreateMode(st)
                                        )
                                      }
                                    >
                                      📋
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-primary py-0 px-2"
                                      onClick={() =>
                                        guardUnsavedChanges(dirty, values, () => {
                                          setSelectedStrategy(st);
                                          setDraftOverride(null);
                                          setStatusMsg(null);
                                          setLocation(`/strategy/${st.id}`);
                                        })
                                      }
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-danger py-0 px-2"
                                      onClick={() => handleDelete(st)}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Right Column: Single-Strategy Formik + Yup Editor */}
                <section className="col-lg-7 col-md-7 col-sm-12">
                  <div className="card shadow-sm">
                    <div className="card-header bg-body-tertiary py-3 d-flex flex-wrap justify-content-between align-items-start gap-2">
                      <div>
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <h5 className="fw-bold m-0">
                            {isEditMode
                              ? `✏️ Edit Strategy #${selectedStrategy.id}`
                              : '➕ Create Single Strategy'}
                          </h5>
                          <span className={`badge rounded-pill ${statusBadge.cls}`}>
                            {statusBadge.label}
                          </span>
                        </div>
                        <small className="text-secondary">
                          Configure any of the 40 Gunbot Quant strategies across 15m–1w timeframes
                        </small>
                      </div>

                      <div className="d-flex align-items-center gap-2">
                        {isEditMode && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            title="Clone this strategy into a new preset"
                            onClick={() =>
                              guardUnsavedChanges(dirty, values, () =>
                                handleDuplicateIntoCreateMode(values)
                              )
                            }
                          >
                            📋 Duplicate
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          disabled={!dirty}
                          onClick={() => resetForm()}
                        >
                          ↺ Reset
                        </button>
                      </div>
                    </div>

                    <div className="card-body p-3">
                      {statusMsg && (
                        <div className={`alert alert-${statusMsg.type} py-2 small`} role="alert">
                          {statusMsg.text}
                        </div>
                      )}

                      <Form noValidate>
                        <div className="mb-3">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <label htmlFor="strat_name" className="form-label small fw-semibold m-0">
                              Strategy Name <span className="text-danger">*</span>
                            </label>
                            <small className="text-secondary font-monospace">
                              {(values.name || '').length} / 100
                            </small>
                          </div>
                          <Field
                            id="strat_name"
                            name="name"
                            type="text"
                            maxLength={100}
                            className="form-control form-control-sm"
                            placeholder="e.g. BTC SuperTrend 1D Conservative"
                          />
                          <ErrorMessage
                            name="name"
                            component="div"
                            className="text-danger small mt-1"
                          />
                        </div>

                        <div className="row g-2 mb-3">
                          <div className="col-md-8">
                            <label htmlFor="strat_code" className="form-label small fw-semibold">
                              Gunbot Quant Strategy Code
                            </label>
                            <Field
                              as="select"
                              id="strat_code"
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
                                  {GQ_STRATEGIES_CATALOG.filter((s) => s.group === groupName).map(
                                    (st) => (
                                      <option key={st.code} value={st.code}>
                                        {st.pdfRef} {st.name}
                                      </option>
                                    )
                                  )}
                                </optgroup>
                              ))}
                            </Field>
                          </div>
                          <div className="col-md-4">
                            <label htmlFor="strat_tf" className="form-label small fw-semibold">
                              Timeframe
                            </label>
                            <Field
                              as="select"
                              id="strat_tf"
                              name="timeframe"
                              className="form-select form-select-sm font-monospace"
                            >
                              <option value="15m">15m</option>
                              <option value="1h">1h</option>
                              <option value="4h">4h</option>
                              <option value="1d">1d</option>
                              <option value="1w">1w</option>
                            </Field>
                          </div>
                        </div>

                        <div className="p-2 mb-3 rounded bg-body-tertiary border small text-secondary">
                          {meta.description}
                        </div>

                        {/* Dynamic Strategy Parameters */}
                        {meta.paramFields?.length > 0 && (
                          <div className="p-3 mb-3 rounded bg-body-tertiary border">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <div className="small fw-bold text-secondary">
                                🎛️ Strategy Parameters ({meta.pdfRef})
                              </div>
                              <span className="small text-secondary font-monospace">
                                Auto-validated
                              </span>
                            </div>
                            <div className="row g-2">
                              {meta.paramFields.map((pf) => (
                                <div
                                  key={pf.key}
                                  className={pf.type === 'text' ? 'col-12' : 'col-6'}
                                >
                                  <label
                                    htmlFor={`strat_param_${pf.key}`}
                                    className="form-label small mb-1"
                                  >
                                    {pf.label}
                                  </label>
                                  {pf.type === 'select' ? (
                                    <Field
                                      as="select"
                                      id={`strat_param_${pf.key}`}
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
                                      id={`strat_param_${pf.key}`}
                                      name={`params.${pf.key}`}
                                      type="text"
                                      className="form-control form-control-sm font-monospace"
                                    />
                                  ) : (
                                    <Field
                                      id={`strat_param_${pf.key}`}
                                      name={`params.${pf.key}`}
                                      type="number"
                                      min={pf.min}
                                      max={pf.max}
                                      step={pf.step}
                                      className="form-control form-control-sm font-monospace"
                                    />
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                          <div className="form-check form-switch m-0">
                            <Field
                              id="strat_is_default"
                              name="is_default"
                              type="checkbox"
                              className="form-check-input"
                            />
                            <label htmlFor="strat_is_default" className="form-check-label small fw-semibold">
                              ⭐ Set as Default Strategy Preset
                            </label>
                          </div>
                          <small className="text-secondary">
                            Applied automatically to new pairs
                          </small>
                        </div>

                        {/* Adaptive CRUD Action Footer */}
                        <div className="pt-3 border-top d-flex flex-wrap justify-content-between align-items-center gap-2">
                          <div className="d-flex flex-wrap gap-2">
                            <button
                              type="submit"
                              className="btn btn-primary btn-sm fw-semibold"
                              disabled={isSubmitting || (isEditMode && !dirty)}
                            >
                              {isSubmitting
                                ? 'Saving...'
                                : isEditMode
                                  ? '💾 Update Strategy'
                                  : '➕ Create Strategy'}
                            </button>

                            {isEditMode && (
                              <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm fw-semibold"
                                disabled={isSubmitting}
                                onClick={() =>
                                  handleSaveAsNewCopy(values, { setSubmitting, resetForm })
                                }
                              >
                                Save as New Copy
                              </button>
                            )}

                            <button
                              type="button"
                              className="btn btn-outline-warning btn-sm fw-semibold"
                              onClick={() => handleTestInBacktest(values)}
                            >
                              🧪 Test in Backtest Lab
                            </button>

                            <button
                              type="button"
                              className="btn btn-outline-info btn-sm fw-semibold"
                              onClick={() => handleExportGunbotJson(values)}
                            >
                              📥 Export Gunbot JSON
                            </button>
                          </div>

                          <div>
                            {isEditMode ? (
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm fw-semibold"
                                onClick={() => handleDelete(selectedStrategy)}
                              >
                                🗑️ Delete Preset
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-link btn-sm text-secondary text-decoration-none"
                                onClick={() => {
                                  setDraftOverride(null);
                                  resetForm();
                                }}
                              >
                                Clear Form
                              </button>
                            )}
                          </div>
                        </div>
                      </Form>
                    </div>
                  </div>
                </section>
              </div>
            );
          }}
        </Formik>
      </main>
    </>
  );
}
