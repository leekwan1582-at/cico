/**
 * @file Trader Registration Page (`wouter` `/register` route)
 * @description Formik + Yup registration form creating a new trader account via `POST /api/auth/register`
 * with automatic default watchlist seeding (`BTC/USDT`, `ETH/USDT`, `SOL/USDT`).
 * @module pages/RegisterPage
 */

import { useSetAtom } from 'jotai';
import { Link, useLocation } from 'wouter';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { currentUserAtom } from '../atoms/cryptoAlertsAtoms.js';
import { registerUser } from '../api/cryptoAlertsApi.js';

const registerSchema = Yup.object({
  username: Yup.string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(50, 'Username must be 50 characters or less')
    .required('Username is required'),
  email: Yup.string()
    .trim()
    .email('Please enter a valid email address')
    .required('Email is required'),
  password: Yup.string()
    .min(6, 'Password must be at least 6 characters')
    .required('Password is required'),
});

export default function RegisterPage() {
  const setCurrentUser = useSetAtom(currentUserAtom);
  const [, setLocation] = useLocation();

  const handleSubmit = async (values, { setSubmitting, setStatus }) => {
    setStatus(null);
    try {
      const response = await registerUser({
        username: values.username.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
      setCurrentUser(response.user);
      setLocation('/');
    } catch (err) {
      setStatus(
        err?.response?.data?.error || err.message || 'Registration failed. Please try again.'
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
                <span>Create Trader Account</span>
              </div>
              <small className="text-secondary">
                Pre-seeded with BTC/USDT, ETH/USDT &amp; SOL/USDT
              </small>
            </div>

            <div className="card-body p-4">
              <Formik
                initialValues={{ username: '', email: '', password: '' }}
                validationSchema={registerSchema}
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
                        Trader Username
                      </label>
                      <Field
                        type="text"
                        name="username"
                        id="username"
                        className="form-control"
                        placeholder="e.g. satoshi_sg"
                        autoComplete="username"
                      />
                      <ErrorMessage
                        name="username"
                        component="div"
                        className="text-danger small mt-1"
                      />
                    </div>

                    <div className="mb-3">
                      <label htmlFor="email" className="form-label small fw-semibold">
                        Email Address
                      </label>
                      <Field
                        type="email"
                        name="email"
                        id="email"
                        className="form-control"
                        placeholder="trader@example.com"
                        autoComplete="email"
                      />
                      <ErrorMessage
                        name="email"
                        component="div"
                        className="text-danger small mt-1"
                      />
                    </div>

                    <div className="mb-4">
                      <label htmlFor="password" className="form-label small fw-semibold">
                        Password (min. 6 characters)
                      </label>
                      <Field
                        type="password"
                        name="password"
                        id="password"
                        className="form-control"
                        placeholder="••••••••"
                        autoComplete="new-password"
                      />
                      <ErrorMessage
                        name="password"
                        component="div"
                        className="text-danger small mt-1"
                      />
                    </div>

                    <button
                      type="submit"
                      className="btn btn-warning w-100 fw-semibold text-dark"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? 'Creating Account...' : '🚀 Register & Open Dashboard'}
                    </button>
                  </Form>
                )}
              </Formik>
            </div>

            <div className="card-footer bg-body-tertiary text-center py-3 small">
              <span className="text-secondary me-1">Already have an account?</span>
              <Link href="/login" className="fw-semibold text-decoration-none">
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
