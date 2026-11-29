/**
 * @file User Profile & Password Management Page (`wouter` `/profile` route)
 * @description Formik + Yup form allowing authenticated traders to update their username, email,
 * and password via `PUT /api/profile`.
 * @module pages/ProfilePage
 */

import { useState, useEffect } from 'react';
import { useAtom } from 'jotai';
import { Link } from 'wouter';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { currentUserAtom } from '../atoms/cryptoAlertsAtoms.js';
import { fetchUserProfile, updateUserProfile } from '../api/cryptoAlertsApi.js';
import Navbar from '../components/common/Navbar.jsx';

const profileSchema = Yup.object({
  username: Yup.string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .required('Username is required'),
  email: Yup.string()
    .trim()
    .email('Please enter a valid email address')
    .required('Email is required'),
  current_password: Yup.string(),
  new_password: Yup.string()
    .min(6, 'New password must be at least 6 characters')
    .test(
      'require-current-if-new',
      'Current password is required below when setting a new password',
      function checkCurrentPassword(val) {
        if (!val) return true;
        return Boolean(this.parent.current_password);
      }
    ),
});

export default function ProfilePage() {
  const [currentUser, setCurrentUser] = useAtom(currentUserAtom);
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isCancelled = false;

    async function loadProfile() {
      setLoading(true);
      try {
        const res = await fetchUserProfile();
        if (!isCancelled && res.user) {
          setProfileData(res.user);
        }
      } catch {
        // Fallback to currentUserAtom
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    loadProfile();
    return () => {
      isCancelled = true;
    };
  }, []);

  const userSource = profileData || currentUser || { username: '', email: '' };

  const handleSubmit = async (values, { setSubmitting, setStatus, resetForm }) => {
    setStatus(null);
    try {
      const payload = {
        username: values.username.trim(),
        email: values.email.trim().toLowerCase(),
      };
      if (values.new_password) {
        payload.current_password = values.current_password;
        payload.new_password = values.new_password;
      }

      const res = await updateUserProfile(payload);
      if (res.user) {
        setCurrentUser((prev) => ({ ...prev, ...res.user }));
        setProfileData((prev) => ({ ...prev, ...res.user }));
      }
      resetForm({
        values: {
          username: res.user?.username || payload.username,
          email: res.user?.email || payload.email,
          current_password: '',
          new_password: '',
        },
      });
      setStatus({ type: 'success', text: res.message || 'Profile updated successfully!' });
    } catch (err) {
      setStatus({
        type: 'danger',
        text: err?.response?.data?.error || err.message || 'Failed to update profile',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="container py-4">
        <div className="row justify-content-center">
          <div className="col-md-7 col-lg-6">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h4 className="fw-bold m-0">👤 Trader Account Profile</h4>
              <Link href="/" className="btn btn-sm btn-outline-secondary text-decoration-none">
                ← Back to Dashboard
              </Link>
            </div>

            <div className="card shadow-sm">
              <div className="card-body p-4">
                {loading ? (
                  <div className="text-center py-4 text-secondary small">
                    Loading account profile...
                  </div>
                ) : (
                  <Formik
                    enableReinitialize
                    initialValues={{
                      username: userSource.username || '',
                      email: userSource.email || '',
                      current_password: '',
                      new_password: '',
                    }}
                    validationSchema={profileSchema}
                    onSubmit={handleSubmit}
                  >
                    {({ isSubmitting, status }) => (
                      <Form noValidate>
                        {status && (
                          <div
                            className={`alert alert-${status.type || 'info'} py-2 small`}
                            role="alert"
                          >
                            {status.text}
                          </div>
                        )}

                        <div className="mb-3">
                          <label htmlFor="username" className="form-label small fw-semibold">
                            Username
                          </label>
                          <Field
                            type="text"
                            name="username"
                            id="username"
                            className="form-control"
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
                          />
                          <ErrorMessage
                            name="email"
                            component="div"
                            className="text-danger small mt-1"
                          />
                        </div>

                        <hr className="my-4" />
                        <h6 className="fw-bold mb-3">🔒 Change Password (Optional)</h6>

                        <div className="mb-3">
                          <label
                            htmlFor="current_password"
                            className="form-label small fw-semibold"
                          >
                            Current Password
                          </label>
                          <Field
                            type="password"
                            name="current_password"
                            id="current_password"
                            className="form-control"
                            placeholder="Required only if changing password"
                          />
                          <ErrorMessage
                            name="current_password"
                            component="div"
                            className="text-danger small mt-1"
                          />
                        </div>

                        <div className="mb-4">
                          <label htmlFor="new_password" className="form-label small fw-semibold">
                            New Password (min. 6 characters)
                          </label>
                          <Field
                            type="password"
                            name="new_password"
                            id="new_password"
                            className="form-control"
                            placeholder="Leave blank to keep existing password"
                          />
                          <ErrorMessage
                            name="new_password"
                            component="div"
                            className="text-danger small mt-1"
                          />
                        </div>

                        <button
                          type="submit"
                          className="btn btn-primary fw-semibold w-100"
                          disabled={isSubmitting}
                        >
                          {isSubmitting ? 'Saving...' : '💾 Save Profile Changes'}
                        </button>
                      </Form>
                    )}
                  </Formik>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
