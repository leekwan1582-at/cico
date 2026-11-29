/**
 * @file Real-Time Server-Sent Events (SSE) Live Sync Hook
 * @description Subscribes to `GET /api/stream` via native `EventSource` when `liveSyncEnabledAtom` is `true`.
 * Automatically patches `assetsAtom`, `alertsAtom`, `lastSourceAtom`, and `priceFlashMapAtom`,
 * persists the Live Sync On/Off preference in `localStorage`, and fires SweetAlert2 toast notifications
 * on `alert_trigger` / `alert_triggered` events.
 * @module hooks/useRealtimeStream
 */

import { useEffect, useCallback, useRef } from 'react';
import { useAtom, useSetAtom } from 'jotai';
import Swal from 'sweetalert2';
import {
  assetsAtom,
  alertsAtom,
  lastSourceAtom,
  liveSyncEnabledAtom,
  sseStatusAtom,
  priceFlashMapAtom,
} from '../atoms/cryptoAlertsAtoms.js';

/**
 * Custom hook managing the `/api/stream` SSE lifecycle.
 *
 * @param {object} [options]
 * @param {boolean} [options.enabled=true] - Whether the user is authenticated and dashboard is active.
 * @param {Function} [options.onAlertTriggered] - Optional callback when an alert triggers.
 * @returns {{
 *   liveSyncEnabled: boolean,
 *   sseStatus: string,
 *   toggleLiveSync: () => void,
 * }}
 */
export default function useRealtimeStream({ enabled = true, onAlertTriggered } = {}) {
  const [liveSyncEnabled, setLiveSyncEnabled] = useAtom(liveSyncEnabledAtom);
  const [sseStatus, setSseStatus] = useAtom(sseStatusAtom);
  const setAssets = useSetAtom(assetsAtom);
  const setAlerts = useSetAtom(alertsAtom);
  const setLastSource = useSetAtom(lastSourceAtom);
  const setPriceFlashMap = useSetAtom(priceFlashMapAtom);
  const flashTimerRef = useRef(null);

  const toggleLiveSync = useCallback(() => {
    setLiveSyncEnabled((prev) => {
      const nextVal = !prev;
      try {
        localStorage.setItem('crypto_alerts_live_sync', String(nextVal));
      } catch {
        // Ignore storage errors
      }
      return nextVal;
    });
  }, [setLiveSyncEnabled]);

  useEffect(() => {
    if (!enabled) {
      setSseStatus('disconnected');
      return undefined;
    }

    if (!liveSyncEnabled) {
      setSseStatus('paused');
      return undefined;
    }

    if (typeof EventSource === 'undefined') {
      setSseStatus('disconnected');
      return undefined;
    }

    setSseStatus('connecting');
    const streamUrl = `${import.meta.env.VITE_API_BASE_URL || '/api'}/stream`;
    const es = new EventSource(streamUrl, { withCredentials: true });

    const handleConnected = () => {
      setSseStatus('connected');
    };

    const handlePriceUpdate = (event) => {
      try {
        const payload = JSON.parse(event.data);
        const updatedList = payload.assets || [];
        if (!Array.isArray(updatedList) || updatedList.length === 0) return;

        if (updatedList[0]?.source) {
          setLastSource(updatedList[0].source);
        }

        const flashes = {};

        setAssets((prevAssets) =>
          prevAssets.map((existing) => {
            const match = updatedList.find(
              (u) =>
                (u.id !== undefined && Number(u.id) === Number(existing.id)) ||
                (u.symbol && u.symbol.toUpperCase() === existing.symbol.toUpperCase())
            );
            if (!match) return existing;

            const oldPrice = parseFloat(existing.last_d1_close) || 0;
            const newPrice =
              match.price !== undefined
                ? parseFloat(match.price)
                : parseFloat(match.last_d1_close);

            if (Number.isNaN(newPrice) || newPrice <= 0) return existing;

            if (newPrice > oldPrice) {
              flashes[existing.symbol] = 'up';
            } else if (newPrice < oldPrice) {
              flashes[existing.symbol] = 'down';
            }

            const newChangePct =
              match.change_24h_pct !== undefined
                ? parseFloat(match.change_24h_pct)
                : existing.change_24h_pct;

            const holdingQty =
              existing.holding_qty !== null && existing.holding_qty !== undefined
                ? parseFloat(existing.holding_qty)
                : null;
            const avgCost =
              existing.avg_cost !== null && existing.avg_cost !== undefined
                ? parseFloat(existing.avg_cost)
                : null;

            let positionValue = existing.position_value;
            let unrealisedPl = existing.unrealised_pl;
            let unrealisedPlPct = existing.unrealised_pl_pct;

            if (holdingQty !== null && holdingQty > 0) {
              positionValue = holdingQty * newPrice;
              if (avgCost !== null && avgCost > 0) {
                const costBasis = holdingQty * avgCost;
                unrealisedPl = positionValue - costBasis;
                unrealisedPlPct = ((positionValue - costBasis) / costBasis) * 100;
              }
            }

            return {
              ...existing,
              last_d1_close: newPrice,
              change_24h_pct: newChangePct,
              last_updated: payload.timestamp || new Date().toISOString(),
              position_value: positionValue,
              unrealised_pl: unrealisedPl,
              unrealised_pl_pct: unrealisedPlPct,
            };
          })
        );

        // Also update current prices embedded on alerts rows
        setAlerts((prevAlerts) =>
          prevAlerts.map((alt) => {
            const match = updatedList.find(
              (u) =>
                (u.id !== undefined && Number(u.id) === Number(alt.asset_id)) ||
                (u.symbol && u.symbol.toUpperCase() === (alt.asset_symbol || '').toUpperCase())
            );
            if (!match) return alt;
            const newPrice =
              match.price !== undefined
                ? parseFloat(match.price)
                : parseFloat(match.last_d1_close);
            if (Number.isNaN(newPrice) || newPrice <= 0) return alt;
            return {
              ...alt,
              last_d1_close: newPrice,
              change_24h_pct:
                match.change_24h_pct !== undefined
                  ? parseFloat(match.change_24h_pct)
                  : alt.change_24h_pct,
            };
          })
        );

        if (Object.keys(flashes).length > 0) {
          setPriceFlashMap(flashes);
          if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
          flashTimerRef.current = setTimeout(() => {
            setPriceFlashMap({});
          }, 1300);
        }
      } catch {
        // Ignore malformed SSE packet
      }
    };

    const handleAlertTrigger = (event) => {
      try {
        const payload = JSON.parse(event.data);
        const triggeredList = payload.alerts || [];
        if (!Array.isArray(triggeredList) || triggeredList.length === 0) return;

        const triggeredIds = new Set(triggeredList.map((a) => Number(a.id)));

        setAlerts((prevAlerts) =>
          prevAlerts.map((alt) =>
            triggeredIds.has(Number(alt.id))
              ? {
                  ...alt,
                  is_triggered: true,
                  triggered_at: payload.timestamp || new Date().toISOString(),
                }
              : alt
          )
        );

        const first = triggeredList[0];
        const titleText =
          triggeredList.length === 1
            ? `Alert Triggered: ${first.asset_symbol || 'Asset'} (${first.condition_type})`
            : `${triggeredList.length} Price Alerts Triggered!`;

        if (typeof Swal?.fire === 'function') {
          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'warning',
            title: titleText,
            showConfirmButton: false,
            timer: 4500,
            timerProgressBar: true,
          });
        }

        if (typeof onAlertTriggered === 'function') {
          onAlertTriggered(triggeredList);
        }
      } catch {
        // Ignore malformed SSE packet
      }
    };

    es.onopen = handleConnected;
    es.addEventListener('connected', handleConnected);
    es.addEventListener('price_update', handlePriceUpdate);
    es.addEventListener('alert_trigger', handleAlertTrigger);
    es.addEventListener('alert_triggered', handleAlertTrigger);

    es.onerror = () => {
      if (es.readyState === EventSource.CONNECTING) {
        setSseStatus('connecting');
      } else {
        setSseStatus('disconnected');
      }
    };

    return () => {
      if (flashTimerRef.current) {
        clearTimeout(flashTimerRef.current);
      }
      es.close();
    };
  }, [
    enabled,
    liveSyncEnabled,
    setAssets,
    setAlerts,
    setLastSource,
    setSseStatus,
    setPriceFlashMap,
    onAlertTriggered,
  ]);

  return {
    liveSyncEnabled,
    sseStatus,
    toggleLiveSync,
  };
}
