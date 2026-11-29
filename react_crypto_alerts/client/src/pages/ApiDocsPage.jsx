/**
 * @file Interactive OpenAPI 3.0 REST API Explorer Page (`wouter` `/api-docs` route)
 * @description Loads `GET /api/openapi.json` and displays the interactive endpoint catalog,
 * authentication requirements (JWT Cookie & `cpat_...` Personal Access Token), and sample cURL usage.
 * @module pages/ApiDocsPage
 */

import { useState, useEffect } from 'react';
import { Link } from 'wouter';
import { fetchOpenApiSpec } from '../api/cryptoAlertsApi.js';
import Navbar from '../components/common/Navbar.jsx';

export default function ApiDocsPage() {
  const [spec, setSpec] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadSpec() {
      setLoading(true);
      try {
        const data = await fetchOpenApiSpec();
        if (!isCancelled) {
          setSpec(data);
        }
      } catch (err) {
        if (!isCancelled) {
          setErrorMsg(err?.response?.data?.error || err.message || 'Failed to load OpenAPI spec');
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    loadSpec();
    return () => {
      isCancelled = true;
    };
  }, []);

  const pathsEntries = Object.entries(spec?.paths || {});

  return (
    <>
      <Navbar />
      <main className="container py-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
          <div>
            <h3 className="fw-bold mb-1">
              📖 {spec?.info?.title || 'CryptoAlert SG REST API Documentation'}
            </h3>
            <small className="text-secondary">
              OpenAPI {spec?.openapi || '3.0.3'} • Version {spec?.info?.version || '1.0.0'}
            </small>
          </div>
          <div className="d-flex gap-2">
            <a
              href="/api/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm btn-outline-primary"
            >
              📥 Raw openapi.json
            </a>
            <Link href="/" className="btn btn-sm btn-outline-secondary text-decoration-none">
              ← Back to Dashboard
            </Link>
          </div>
        </div>

        {/* Authentication Quick Guide */}
        <div className="card shadow-sm mb-4">
          <div className="card-header bg-body-tertiary fw-bold">
            🔑 Dual Authentication: Session JWT Cookie or Personal Access Token (PAT)
          </div>
          <div className="card-body small">
            <p className="mb-2">
              All protected endpoints accept either an HttpOnly <code>jwt_token</code> session
              cookie or an <code>Authorization: Bearer cpat_...</code> header generated from the{' '}
              <strong>API Tokens</strong> modal:
            </p>
            <pre className="p-2 bg-dark text-warning rounded mb-0">
              {`curl -H "Authorization: Bearer cpat_your_secret_token" \\
  http://localhost:3000/api/alerts.json`}
            </pre>
          </div>
        </div>

        {loading && (
          <div className="text-center py-4 text-secondary small">
            Loading OpenAPI specification...
          </div>
        )}

        {errorMsg && !loading && (
          <div className="alert alert-danger">{errorMsg}</div>
        )}

        {!loading && pathsEntries.length > 0 && (
          <div className="card shadow-sm">
            <div className="card-header bg-body-tertiary fw-bold">
              REST API Endpoints ({pathsEntries.length} Paths)
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th>Method</th>
                    <th>Path</th>
                    <th>Summary &amp; Description</th>
                    <th>Tags</th>
                  </tr>
                </thead>
                <tbody>
                  {pathsEntries.flatMap(([pathKey, methodsObj]) =>
                    Object.entries(methodsObj).map(([method, op]) => {
                      const upperMethod = method.toUpperCase();
                      let badgeColor = 'bg-primary';
                      if (upperMethod === 'POST') badgeColor = 'bg-success';
                      else if (upperMethod === 'PUT') badgeColor = 'bg-warning text-dark';
                      else if (upperMethod === 'DELETE') badgeColor = 'bg-danger';

                      return (
                        <tr key={`${method}:${pathKey}`}>
                          <td>
                            <span className={`badge ${badgeColor}`}>{upperMethod}</span>
                          </td>
                          <td>
                            <code>{pathKey}</code>
                          </td>
                          <td>
                            <strong className="d-block">{op.summary}</strong>
                            {op.description && (
                              <span className="text-secondary">{op.description}</span>
                            )}
                          </td>
                          <td>
                            {(op.tags || []).map((tag) => (
                              <span
                                key={tag}
                                className="badge bg-secondary-subtle text-secondary border me-1"
                              >
                                {tag}
                              </span>
                            ))}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
