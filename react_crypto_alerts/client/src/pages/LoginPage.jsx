/**
 * @file Trader Sign In Page (`wouter` `/login` route)
 * @description Formik + Yup login form authenticating against `POST /api/auth/login`,
 * setting `currentUserAtom`, and redirecting to `/`.
 * @module pages/LoginPage
 */

import { useSetAtom } from 'jotai';
import { Link, useLocation } from 'wouter';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { currentUserAtom } from '../atoms/cryptoAlertsAtoms.js';
import { loginUser } from '../api/cryptoAlertsApi.js';

const loginSchema = Yup.object({
  username: Yup.string().trim().required('Username or email is required'),
  password: Yup.string().required('Password is required'),
});

export default function LoginPage() {
  const setCurrentUser = useSetAtom(currentUserAtom);
  const [, setLocation] = useLocation();

  const handleSubmit = async (values, { setSubmitting, setStatus }) => {
    setStatus(null);
    try {
      const response = await loginUser({
        username: values.username.trim(),
        password: values.password,
      });
      setCurrentUser(response.user);
      setLocation('/');
    } catch (err) {
      setStatus(
        err?.response?.data?.error || err.message || 'Invalid username or password.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-5 col-lg-4">
          <div className="card shadow-sm border-0">
            <div className="card-header bg-dark text-white text-center py-3">
              <div className="fw-bold fs-5 d-flex align-items-center justify-content-center gap-2">
                <span className="badge bg-warning text-dark">D1</span>
                <span>CryptoAlert SG</span>
              </div>
              <small className="text-secondary">
                Sign in to access Daily Alerts &amp; 200W SMA Intelligence
              </small>
            </div>

            <div className="card-body p-4">
              <Formik
                initialValues={{ username: '', password: '' }}
                validationSchema={loginSchema}
                onSubmit={handleSubmit}
              >
                {({ isSubmitting, status }) => (
                  <Form noValidate>
                    {status && (
                      <div className="alert alert-danger py-2 small" role="alert">
                        {status}
                      </div>
                    )}

                    <div className="mb-3">
                      <label htmlFor="username" className="form-label small fw-semibold">
                        Username or Email
                      </label>
                      <Field
                        type="text"
                        name="username"
                        id="username"
                        className="form-control"
                        placeholder="e.g. leekwan or trader_sg"
                        autoComplete="username"
                      />
                      <ErrorMessage
                        name="username"
                        component="div"
                        className="text-danger small mt-1"
                      />
                    </div>

                    <div className="mb-4">
                      <label htmlFor="password" className="form-label small fw-semibold">
                        Password
                      </label>
                      <Field
                        type="password"
                        name="password"
                        id="password"
                        className="form-control"
                        placeholder="••••••••"
                        autoComplete="current-password"
                      />
                      <ErrorMessage
                        name="password"
                        component="div"
                        className="text-danger small mt-1"
                      />
                    </div>

                    <button
                      type="submit"
                      className="btn btn-primary w-100 fw-semibold"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? 'Signing In...' : '🔐 Sign In'}
                    </button>
                  </Form>
                )}
              </Formik>
            </div>

            <div className="card-footer bg-body-tertiary text-center py-3 small">
              <span className="text-secondary me-1">New to CryptoAlert SG?</span>
              <Link href="/register" className="fw-semibold text-decoration-none">
                Create Trader Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
