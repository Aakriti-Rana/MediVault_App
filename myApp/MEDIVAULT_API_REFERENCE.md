# MediVault HMS — API Reference

> **Version:** 1.0.0 · **Last Updated:** February 2026 · **Backend:** Node.js / Express / MongoDB Atlas
>
> Base URL (Production): `https://medivault-backend-0xjf.onrender.com/api/v1`

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Authentication & Authorization](#2-authentication--authorization)
3. [Global Conventions](#3-global-conventions)
4. [Complete Endpoint Reference](#4-complete-endpoint-reference)
   - [4.1 Auth](#41-auth)
   - [4.2 Patients](#42-patients)
   - [4.3 Staff](#43-staff)
   - [4.4 Departments](#44-departments)
   - [4.5 Appointments](#45-appointments)
   - [4.6 Encounters](#46-encounters)
   - [4.7 Vitals](#47-vitals)
   - [4.8 Diagnoses](#48-diagnoses)
   - [4.9 Prescriptions](#49-prescriptions)
   - [4.10 Lab](#410-lab)
   - [4.11 Billing](#411-billing)
   - [4.12 Notifications](#412-notifications)
   - [4.13 Stats](#413-stats)
   - [4.14 Admin](#414-admin)
5. [Data Models Reference](#5-data-models-reference)
6. [Role-Based Access Control Matrix](#6-role-based-access-control-matrix)
7. [Frontend Integration Flows](#7-frontend-integration-flows)
8. [Error Handling Guide](#8-error-handling-guide)
9. [Removed / Deprecated Routes](#9-removed--deprecated-routes)
10. [Development Notes](#10-development-notes)

---

## 1. Introduction

MediVault is a **Hospital Management System (HMS) backend API** designed for a hospital chain. It exposes a pure JSON REST API — there are no HTML pages, no server-side rendering, and no file-serving beyond signed S3 URLs.

This document is the **sole reference** for frontend developers integrating against the MediVault backend. It covers every endpoint, every request/response shape, all business rules, and the exact sequence of API calls required to implement each user-facing flow.

### Who This Document Is For

| Audience | Frontend Platform | Relevant Roles |
|----------|-------------------|---------------|
| Mobile developers | React Native (iOS + Android) | `patient`, `doctor` |
| Web developers | React (desktop browser) | `reception`, `lab`, `hospital_admin` |
| Both | All platforms | Shared auth, shared reads |

### Which Frontend Uses Which Sections

| Section | React Native Mobile | React Web App |
|---------|--------------------:|-------------:|
| Auth (register, login, refresh) | ✅ | ✅ |
| Patients | ✅ (own profile) | ✅ (all patients) |
| Staff | ✅ (doctors list) | ✅ (all staff) |
| Departments | ✅ | ✅ |
| Appointments | ✅ (mine) | ✅ (all, manage) |
| Encounters | ✅ (view own) | ✅ (create, manage) |
| Vitals | ✅ (patient self-record if chart enabled) | ✅ (staff record) |
| Diagnoses | ✅ (view own) | ✅ (create, view) |
| Prescriptions | ✅ (view, PDF) | ✅ (create, manage) |
| Lab | ✅ (view results) | ✅ (full workflow) |
| Billing | ✅ (view own) | ✅ (create, payments) |
| Notifications | ✅ (device reg, schedule) | ❌ |
| Stats | ❌ | ✅ |
| Admin | ❌ | ✅ (admin panel only) |

### Base URL

```
Production: https://medivault-backend-0xjf.onrender.com/api/v1
Local Dev:  http://localhost:5000/api/v1
```

All routes use the `/api/v1` prefix. API versioning is path-based.

> **Note:** Visiting the root URL (`/`) returns a 404 JSON response. This is intentional — the API has no homepage. Use Bruno, Postman, or your app to interact with it.

---

## 2. Authentication & Authorization

### 2.1 Token System

MediVault uses a **dual-token JWT system**:

| Token | Expiry | Purpose |
|-------|--------|---------|
| `access_token` | 15 minutes | Sent with every authenticated request |
| `refresh_token` | 30 days | Used only to obtain a new access token |
| `otp_token` | 10 minutes | Short-lived, only used to set or reset MPIN |

**Sending the access token:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

Every protected endpoint expects this header. If missing or expired, the server returns `401 Unauthorized`.

**Token storage recommendations:**
- React Native: Store tokens in `expo-secure-store` (not AsyncStorage — tokens are sensitive)
- React Web: Store `access_token` in memory (JS variable), `refresh_token` in an httpOnly cookie or `sessionStorage`

### 2.2 MPIN System

MediVault uses **MPIN** (Mobile PIN) instead of a traditional password. It is a **4–6 digit numeric PIN** chosen by the user after OTP verification.

- Patients set their MPIN during the registration flow
- Staff MPINs are set by the hospital admin and distributed out-of-band (or staff resets via forgot-mpin flow)
- MPIN is **never returned** in any API response (`mpin_hash` is always stripped)

### 2.3 OTP Flow

OTPs are used to verify phone/email ownership during registration and MPIN reset:

1. Call `POST /auth/register` → server generates a 6-digit OTP
2. **In development:** OTP is **logged to the server console** (no real email/SMS is sent)
3. Call `POST /auth/verify-otp` with the OTP → receive a short-lived `otp_token`
4. Call `POST /auth/set-mpin` with the `otp_token` → receive `access_token` + `refresh_token`

> ⚠️ In production, OTPs will be sent via real email/SMS. In development, always check the server terminal output for the OTP.

OTP limits: maximum **3 attempts** per OTP, **5 OTP requests** per 15-minute window.

### 2.4 HMS Webhook Authentication

The endpoint `POST /api/v1/appointments/ingest` is **not called by any frontend**. It is a server-to-server endpoint called by the external Hospital Management System (HMS).

Authentication uses a shared secret header:
```http
X-HMS-Webhook-Secret: <shared_secret_from_env>
```

Frontend developers can **ignore this endpoint entirely**.

### 2.5 Roles

Every authenticated user has exactly one role. The role is embedded in the JWT payload and enforced server-side.

| Role | Platform | Description |
|------|----------|-------------|
| `patient` | Mobile app | A registered patient |
| `doctor` | Mobile app | A staff member who creates encounters, prescriptions, diagnoses |
| `reception` | Web app | Front-desk staff: manages appointments, check-in, billing |
| `lab` | Web app | Lab technicians: manages lab orders, results |
| `hospital_admin` | Web app | Hospital administrator: manages staff, drugs, settings |
| `nurse` | Web app / shared | Clinical support staff |
| `other` | Web app / shared | Non-clinical staff |

### 2.6 Token Refresh Flow

Access tokens expire in 15 minutes. Implement an Axios interceptor (or equivalent) to auto-refresh:

```javascript
// axios interceptor example
axiosInstance.interceptors.response.use(
  response => response,
  async error => {
    if (error.response?.status === 401 && !error.config._retry) {
      error.config._retry = true;
      const refreshToken = await SecureStore.getItemAsync('refresh_token');
      const { data } = await axios.post('/auth/refresh', { refresh_token: refreshToken });
      await SecureStore.setItemAsync('access_token', data.data.access_token);
      error.config.headers.Authorization = `Bearer ${data.data.access_token}`;
      return axiosInstance(error.config);
    }
    return Promise.reject(error);
  }
);
```

If the refresh token is also expired (30-day expiry), the user must log in again.

### 2.7 Logout

Call `POST /auth/logout` with both tokens. The server **blacklists** both tokens in Redis so they cannot be reused even before expiry. Always call logout before clearing local storage.

---

## 3. Global Conventions

### 3.1 Request Format

All requests must include:
```http
Content-Type: application/json
Authorization: Bearer <access_token>    (for protected endpoints)
```

Request bodies must be valid JSON. Form data and multipart are not used.

### 3.2 Response Envelope

All responses are wrapped in a consistent envelope:

**Success:**
```json
{
  "success": true,
  "message": "Appointment fetched successfully",
  "data": { ... }
}
```

**Success with pagination:**
```json
{
  "success": true,
  "message": "Patients fetched successfully",
  "data": [ ... ],
  "meta": {
    "total": 142,
    "page": 1,
    "limit": 20,
    "totalPages": 8
  }
}
```

**Error:**
```json
{
  "success": false,
  "message": "Appointment not found",
  "error": {
    "code": "NOT_FOUND",
    "details": null
  }
}
```

Always check `response.data.success` before accessing `response.data.data`.

### 3.3 HTTP Status Codes

| Code | Meaning | When Used |
|------|---------|-----------|
| `200 OK` | Success | GET, PATCH, DELETE requests succeeded |
| `201 Created` | Resource created | POST requests that create a new document |
| `400 Bad Request` | Validation failed | Missing/invalid request fields |
| `401 Unauthorized` | Token invalid/expired | JWT missing, malformed, or expired |
| `403 Forbidden` | Wrong role | Valid token but insufficient permissions |
| `404 Not Found` | Resource not found | Document does not exist |
| `409 Conflict` | Duplicate/conflict | E.g., duplicate HMS appointment ref |
| `422 Unprocessable` | Business rule violation | E.g., encounter requires CONFIRMED appointment |
| `429 Too Many Requests` | Rate limit hit | See rate limiting section |
| `500 Internal Server Error` | Server error | Unexpected failure — report to backend team |

### 3.4 Pagination

Endpoints returning lists support pagination via query parameters:

| Param | Type | Default | Max | Description |
|-------|------|---------|-----|-------------|
| `page` | integer | `1` | — | Page number (1-indexed) |
| `limit` | integer | `20` | `100` | Items per page |

Paginated responses include a `meta` object:
```json
"meta": {
  "total": 87,
  "page": 2,
  "limit": 20,
  "totalPages": 5
}
```

### 3.5 Date & Time Format

All dates and timestamps use **ISO 8601** format in UTC:
```
2025-03-15T09:30:00.000Z
```

When sending dates in request bodies, always use this format. The API will reject malformed dates.

### 3.6 ID Formats

MediVault uses two ID systems:

| System | Format | Example | Used For |
|--------|--------|---------|----------|
| MongoDB ObjectId | 24-char hex string | `"64f3c2a1b5d2e8f1a9c34561"` | All `_id` fields |
| Auto-increment integer | Plain integer | `1042` | Legacy IDs: `patient_id`, `staff_id`, `encounter_id`, etc. |

When an endpoint requires an `:id` path parameter, it typically accepts the **MongoDB `_id`** (ObjectId string), not the auto-increment integer unless specified. Check the endpoint documentation.

### 3.7 Fields Never Returned

The following fields are **always stripped** from API responses by Mongoose transforms:

| Field | Model(s) | Reason |
|-------|----------|--------|
| `mpin_hash` | Patient, Staff | Security — hashed MPIN |
| `fcm_tokens` | Patient | Privacy — device tokens |
| `__v` | All models | Mongoose internal version key |
| `password` | N/A | Not used — MPIN system only |

Do not attempt to read or store these fields — they will never appear in responses.

### 3.8 Soft Deletes

MediVault does **not hard-delete** most resources. Instead:

| Resource | Soft Delete Mechanism |
|----------|----------------------|
| Drug | `is_available: false` — set by `DELETE /admin/drugs/:id` |
| Staff | `status: 'inactive'` — set by `PATCH /admin/staff/:id/deactivate` |
| Patient | `status: 'inactive'` |

Soft-deleted records remain in the database for auditing but are excluded from normal list queries.

### 3.9 Rate Limiting

| Limit Type | Window | Max Requests |
|-----------|--------|-------------|
| General API | 15 minutes | 100 requests per IP |
| OTP endpoints | 15 minutes | 5 requests per IP |

When rate limit is exceeded, the server returns `429 Too Many Requests`. The response includes a `Retry-After` header indicating when the window resets.

---

## 4. Complete Endpoint Reference

---

### 4.1 Auth

---

#### `POST /api/v1/auth/register`

**Purpose:** Initiate patient self-registration. Creates a pending patient record and sends a 6-digit OTP to the provided email or phone for identity verification.

**Frontend:** Mobile (Patient)

**Auth:** Public — no token required

**When to call:** When a new user taps "Sign Up" on the registration screen and submits their details.

**Request Body:**
```json
{
  "first_name": "Priya",
  "last_name": "Sharma",
  "email": "priya.sharma@gmail.com",
  "phone": "9876543210",
  "dob": "1992-07-14",
  "gender": "female",
  "blood_group": "B+",
  "city": "Mumbai",
  "state": "Maharashtra",
  "pincode": "400001"
}
```

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| `first_name` | string |  | Min 1 char |
| `last_name` | string |  | Min 1 char |
| `email` | string |  (or phone) | Valid email format |
| `phone` | string |  (or email) | 10-digit mobile number |
| `dob` | string |  | ISO date, must be in past |
| `gender` | string |  | `"male"`, `"female"`, `"other"` |
| `blood_group` | string |  | `"A+"`, `"A-"`, `"B+"`, `"B-"`, `"AB+"`, `"AB-"`, `"O+"`, `"O-"` |
| `city` | string |  | — |
| `state` | string |  | — |
| `pincode` | string |  | — |

At least one of `email` or `phone` must be provided.

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "OTP sent successfully. Please verify to continue.",
  "data": {
    "patient_id": 1042,
    "email": "priya.sharma@gmail.com"
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `400` | Missing required fields or invalid format | `{"success":false,"message":"Validation failed","error":{"code":"VALIDATION_ERROR","details":[...]}}` |
| `409` | Email or phone already registered | `{"success":false,"message":"An account with this email already exists"}` |
| `429` | Too many OTP requests | `{"success":false,"message":"Too many requests. Try again later."}` |

**Integration Notes:**
- After success, navigate to the OTP verification screen
- The OTP is **logged to the server console** in development — check the terminal
- In production, the OTP is emailed/SMS'd to the user
- Next call: `POST /auth/verify-otp`

---

#### `POST /api/v1/auth/verify-otp`

**Purpose:** Verify the OTP sent during registration or MPIN reset. Returns a short-lived `otp_token` used exclusively to set or reset the MPIN.

**Frontend:** Mobile (Patient) — also used for Web staff MPIN reset

**Auth:** Public — no token required

**When to call:** When the user submits the 6-digit OTP on the verification screen.

**Request Body:**
```json
{
  "email": "priya.sharma@gmail.com",
  "otp": "483920"
}
```

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| `email` | string |  (or phone) | Must match the identifier used at registration |
| `phone` | string |  (or email) | — |
| `otp` | string |  | 6-digit numeric string |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "OTP verified successfully.",
  "data": {
    "otp_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2NGYzYzJhMWI1ZDJlOGYxYTljMzQ1NjEiLCJ0eXBlIjoib3RwIiwiaWF0IjoxNzA5Mzg1NjAwLCJleHAiOjE3MDkzODYyMDB9.xxx"
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `400` | Invalid OTP | `{"success":false,"message":"Invalid OTP"}` |
| `400` | OTP expired (>10 min) | `{"success":false,"message":"OTP has expired. Please request a new one."}` |
| `400` | Too many failed attempts (>3) | `{"success":false,"message":"Too many failed attempts. Please request a new OTP."}` |

**Integration Notes:**
- Store the `otp_token` temporarily (in component state or navigation params — NOT SecureStore)
- This token is valid for **10 minutes only** and can only be used to call `POST /auth/set-mpin` or `POST /auth/reset-mpin`
- Next call: `POST /auth/set-mpin`

---

#### `POST /api/v1/auth/set-mpin`

**Purpose:** Set a new MPIN for a patient after successful OTP verification. Completes the registration flow and returns a full JWT pair, making the patient fully authenticated.

**Frontend:** Mobile (Patient)

**Auth:** OTP token (from `verify-otp`) — sent as `Authorization: Bearer <otp_token>`

**When to call:** After OTP verification, when the user enters and confirms their new 4–6 digit MPIN.

**Request Headers:**
```json
{
  "Authorization": "Bearer <otp_token>",
  "Content-Type": "application/json"
}
```

**Request Body:**
```json
{
  "mpin": "2847",
  "confirm_mpin": "2847"
}
```

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| `mpin` | string |  | 4–6 digits, numeric only |
| `confirm_mpin` | string |  | Must match `mpin` |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "MPIN set successfully. Welcome to MediVault!",
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expires_in": 900,
    "user": {
      "_id": "64f3c2a1b5d2e8f1a9c34561",
      "patient_id": 1042,
      "first_name": "Priya",
      "last_name": "Sharma",
      "email": "priya.sharma@gmail.com",
      "role": "patient"
    }
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `400` | MPIN < 4 digits or non-numeric | `{"success":false,"message":"MPIN must be 4-6 digits"}` |
| `400` | MPINs do not match | `{"success":false,"message":"MPINs do not match"}` |
| `401` | OTP token expired or invalid | `{"success":false,"message":"Invalid or expired token"}` |

**Integration Notes:**
- Store `access_token` in `SecureStore` and `refresh_token` in `SecureStore`
- Store `user` object in app state (Redux/Context)
- Navigate to the app home screen after this call
- `expires_in` is in seconds (900 = 15 minutes)

---

#### `POST /api/v1/auth/login`

**Purpose:** Authenticate any user (patient or staff) using their credentials and MPIN. Returns JWT access and refresh tokens.

**Frontend:** Both (Mobile for patient/doctor, Web for reception/lab/admin)

**Auth:** Public — no token required

**When to call:** When any user taps "Login" / "Sign In" and submits their credentials.

**Request Body:**
```json
{
  "email": "dr.arjun.mehta@medivault.app",
  "mpin": "1947"
}
```

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| `email` | string |  (or phone) | — |
| `phone` | string |  (or email) | — |
| `mpin` | string |  | 4–6 digit numeric string |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expires_in": 900,
    "user": {
      "_id": "64f3c2a1b5d2e8f1a9c34570",
      "staff_id": 15,
      "name": "Dr. Arjun Mehta",
      "email": "dr.arjun.mehta@medivault.app",
      "role": "doctor",
      "department_id": "64f3c2a1b5d2e8f1a9c34580"
    }
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `400` | Missing email/phone or MPIN | `{"success":false,"message":"Validation failed"}` |
| `401` | Incorrect MPIN | `{"success":false,"message":"Invalid credentials"}` |
| `404` | User not found | `{"success":false,"message":"No account found with this email"}` |
| `403` | Account deactivated | `{"success":false,"message":"Your account has been deactivated"}` |

**Integration Notes:**
- For Web (staff): navigate based on `user.role` — `"reception"`  reception dashboard, `"doctor"`  doctor dashboard, etc.
- For Mobile: the `user` object differs between patient and staff: patients have `patient_id`, `first_name`, `last_name`; staff have `staff_id`, `name`, `role`

---

#### `POST /api/v1/auth/refresh`

**Purpose:** Exchange a valid refresh token for a new access token. Use this to silently re-authenticate when the access token expires.

**Frontend:** Both (implement in Axios interceptor)

**Auth:** Refresh token in request body — no Authorization header needed

**When to call:** Automatically when any request returns `401` due to expired access token (typically via an Axios interceptor).

**Request Body:**
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Token refreshed successfully.",
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expires_in": 900
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `401` | Refresh token expired (>30 days) | `{"success":false,"message":"Refresh token expired. Please log in again."}` |
| `401` | Refresh token blacklisted (after logout) | `{"success":false,"message":"Token has been revoked"}` |
| `400` | Missing refresh_token | `{"success":false,"message":"Refresh token is required"}` |

**Integration Notes:**
- Only the `access_token` is refreshed — the `refresh_token` itself does NOT change on refresh
- If this call also returns `401`, the session is fully expired — redirect to login screen
- See Section 2.6 for the full Axios interceptor implementation

---

#### `POST /api/v1/auth/forgot-mpin`

**Purpose:** Initiate the MPIN reset flow by sending a new OTP to the user's email or phone. This endpoint always returns `200 OK` regardless of whether the account exists (to prevent user enumeration).

**Frontend:** Both

**Auth:** Public

**When to call:** When the user taps "Forgot MPIN" and enters their email or phone.

**Request Body:**
```json
{
  "email": "priya.sharma@gmail.com"
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "If an account with this email exists, an OTP has been sent."
}
```

**Integration Notes:**
- This endpoint **always returns 200** — you cannot tell from the response whether the email exists
- OTP is logged to console in dev
- After this call, navigate to the OTP verification screen
- Next calls: `POST /auth/verify-otp`  `POST /auth/reset-mpin`

---

#### `POST /api/v1/auth/reset-mpin`

**Purpose:** Set a new MPIN after completing the forgot-MPIN OTP verification flow.

**Frontend:** Both

**Auth:** OTP token (from `verify-otp`) — sent as `Authorization: Bearer <otp_token>`

**When to call:** After verifying OTP from "Forgot MPIN" flow, when user submits new MPIN.

**Request Headers:**
```json
{
  "Authorization": "Bearer <otp_token>",
  "Content-Type": "application/json"
}
```

**Request Body:**
```json
{
  "mpin": "5931",
  "confirm_mpin": "5931"
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "MPIN reset successfully. Please log in with your new MPIN."
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `400` | MPINs don't match | `{"success":false,"message":"MPINs do not match"}` |
| `401` | OTP token expired/invalid | `{"success":false,"message":"Invalid or expired token"}` |

**Integration Notes:**
- After success, navigate to the login screen — the user must log in with the new MPIN
- This does NOT return tokens — a separate login call is required

---

#### `POST /api/v1/auth/logout`

**Purpose:** Invalidate the current access and refresh tokens by blacklisting them in Redis. The user cannot use these tokens again even if they haven't expired.

**Frontend:** Both

**Auth:** JWT required

**When to call:** When the user taps "Logout" / "Sign Out".

**Request Body:**
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Logged out successfully."
}
```

**Integration Notes:**
- Always call this before clearing local token storage
- After calling logout: clear SecureStore/sessionStorage, clear app state, navigate to login screen
- If this call fails (e.g., network error), still clear local tokens and navigate to login — the user is effectively logged out on the device

---

### 4.2 Patients

---

#### `GET /api/v1/patients/me`

**Purpose:** Fetch the currently authenticated patient's own profile, including personal details, contact info, and allergens.

**Frontend:** Mobile (Patient)

**Auth:** JWT required

**Role(s) Required:** `patient`

**When to call:** On the Profile screen load, or to populate user info across the app.

**Request Headers:**
```json
{
  "Authorization": "Bearer <access_token>"
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Profile fetched successfully.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34561",
    "patient_id": 1042,
    "hospital_mrn": "MRN-20250315-01042",
    "first_name": "Priya",
    "last_name": "Sharma",
    "dob": "1992-07-14T00:00:00.000Z",
    "gender": "female",
    "blood_group": "B+",
    "phone": "9876543210",
    "email": "priya.sharma@gmail.com",
    "address": "Flat 4B, Sea View Apartments",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400001",
    "emergency_contact_name": "Rajesh Sharma",
    "emergency_contact_phone": "9812345670",
    "national_id": "AADHAAR-9876-5432-1098",
    "allergens": ["Penicillin", "Sulfa drugs"],
    "status": "active",
    "createdAt": "2025-03-15T09:30:00.000Z",
    "updatedAt": "2025-03-20T14:22:00.000Z"
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `401` | Token missing or expired | `{"success":false,"message":"Unauthorized"}` |
| `404` | Patient record not found | `{"success":false,"message":"Patient not found"}` |

**Integration Notes:**
- `hospital_mrn` is the display MRN shown on appointment slips and medical records
- `allergens` is an array of strings — display these prominently anywhere drugs are shown
- `mpin_hash`, `fcm_tokens`, `__v` are never present in the response
- Related: `PATCH /patients/me` to update profile

---

#### `PATCH /api/v1/patients/me`

**Purpose:** Update the authenticated patient's own profile. Patients can update personal and contact details.

**Frontend:** Mobile (Patient)

**Auth:** JWT required

**Role(s) Required:** `patient`

**When to call:** When the patient saves changes on the Edit Profile screen.

**Request Body:** (all fields optional — only send what changed)
```json
{
  "first_name": "Priya",
  "last_name": "Sharma-Kapoor",
  "address": "Flat 7C, Bandra West",
  "city": "Mumbai",
  "state": "Maharashtra",
  "pincode": "400050",
  "emergency_contact_name": "Suresh Kapoor",
  "emergency_contact_phone": "9911223344",
  "allergens": ["Penicillin", "Sulfa drugs", "Aspirin"]
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `first_name` | string |  | — |
| `last_name` | string |  | — |
| `address` | string |  | — |
| `city` | string |  | — |
| `state` | string |  | — |
| `pincode` | string |  | — |
| `emergency_contact_name` | string |  | — |
| `emergency_contact_phone` | string |  | — |
| `allergens` | string[] |  | Replaces the entire allergens array |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Profile updated successfully.",
  "data": { ... }
}
```

**Integration Notes:**
- `allergens` is a **replace** operation, not append — send the full updated array
- Patients cannot change `email`, `phone`, `dob`, `gender`, `blood_group` via this endpoint — those require admin action
- After a successful update, refresh your local user state with the returned `data`

---

#### `GET /api/v1/patients`

**Purpose:** Retrieve a paginated list of all patients in the hospital, with optional search filtering.

**Frontend:** Web (Reception, Admin)

**Auth:** JWT required

**Role(s) Required:** `reception`, `hospital_admin`

**When to call:** On the Patients List page, on search, or when reception needs to find a patient record.

**Query Parameters:**

| Param | Type | Required | Description | Example |
|-------|------|----------|-------------|---------|
| `page` | integer |  | Page number (default: 1) | `?page=2` |
| `limit` | integer |  | Items per page (default: 20) | `?limit=50` |
| `search` | string |  | Search by name, MRN, phone, or email | `?search=priya` |
| `status` | string |  | Filter by `active` or `inactive` | `?status=active` |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Patients fetched successfully.",
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34561",
      "patient_id": 1042,
      "hospital_mrn": "MRN-20250315-01042",
      "first_name": "Priya",
      "last_name": "Sharma",
      "phone": "9876543210",
      "email": "priya.sharma@gmail.com",
      "gender": "female",
      "dob": "1992-07-14T00:00:00.000Z",
      "status": "active",
      "createdAt": "2025-03-15T09:30:00.000Z"
    }
  ],
  "meta": {
    "total": 142,
    "page": 1,
    "limit": 20,
    "totalPages": 8
  }
}
```

**Integration Notes:**
- Use `search` for the search bar — it matches across name, MRN, phone, email
- Patients with `status: "inactive"` are deactivated accounts — show them in a separate tab or with a badge

---

#### `GET /api/v1/patients/:id`

**Purpose:** Retrieve a single patient's complete profile by their MongoDB `_id`.

**Frontend:** Web (Reception, Doctor, Admin), Mobile (Doctor viewing patient)

**Auth:** JWT required

**Role(s) Required:** `doctor`, `reception`, `hospital_admin`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the patient |

**When to call:** When a doctor taps a patient name on their appointments list, or when reception opens a patient record.

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Patient fetched successfully.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34561",
    "patient_id": 1042,
    "hospital_mrn": "MRN-20250315-01042",
    "first_name": "Priya",
    "last_name": "Sharma",
    "dob": "1992-07-14T00:00:00.000Z",
    "gender": "female",
    "blood_group": "B+",
    "phone": "9876543210",
    "email": "priya.sharma@gmail.com",
    "address": "Flat 4B, Sea View Apartments",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400001",
    "emergency_contact_name": "Rajesh Sharma",
    "emergency_contact_phone": "9812345670",
    "allergens": ["Penicillin"],
    "status": "active",
    "createdAt": "2025-03-15T09:30:00.000Z"
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `404` | Patient _id not found | `{"success":false,"message":"Patient not found"}` |
| `403` | Patient trying to view another patient | `{"success":false,"message":"Forbidden"}` |

---

### 4.3 Staff

---

#### `GET /api/v1/staff/me`

**Purpose:** Fetch the authenticated staff member's own profile, including role, department, and professional details.

**Frontend:** Web (all staff roles)

**Auth:** JWT required

**Role(s) Required:** Any staff role (`doctor`, `reception`, `lab`, `hospital_admin`, `nurse`, `other`)

**When to call:** On the staff dashboard load or profile page.

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Staff profile fetched.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34570",
    "staff_id": 15,
    "name": "Dr. Arjun Mehta",
    "role": "doctor",
    "department_id": {
      "_id": "64f3c2a1b5d2e8f1a9c34580",
      "name": "Cardiology"
    },
    "phone": "9988776655",
    "email": "dr.arjun.mehta@medivault.app",
    "license_no": "MCI-2019-12345",
    "qualification": "MBBS, MD (Cardiology)",
    "joining_date": "2021-06-01T00:00:00.000Z",
    "digital_signature_url": "https://medivault-files.s3.ap-south-1.amazonaws.com/signatures/staff_15.png",
    "status": "active",
    "createdAt": "2021-06-01T08:00:00.000Z"
  }
}
```

**Integration Notes:**
- `department_id` is populated (returns the department object, not just the ID)
- `digital_signature_url` is used on prescription PDFs — may be null if not set
- Related: `GET /staff/doctors` for the list view

---

#### `GET /api/v1/staff/doctors`

**Purpose:** Retrieve a list of all active doctors across all departments.

**Frontend:** Both (Mobile: patient/doctor selects a doctor; Web: reception assigns doctors)

**Auth:** JWT required

**Role(s) Required:** Any authenticated user

**When to call:** When showing a doctor selection dropdown, or listing available doctors.

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `department_id` | string |  | Filter doctors by department ObjectId |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Doctors fetched successfully.",
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34570",
      "staff_id": 15,
      "name": "Dr. Arjun Mehta",
      "role": "doctor",
      "department_id": {
        "_id": "64f3c2a1b5d2e8f1a9c34580",
        "name": "Cardiology"
      },
      "qualification": "MBBS, MD (Cardiology)",
      "status": "active"
    }
  ]
}
```

---

#### `GET /api/v1/staff/doctors/:id`

**Purpose:** Retrieve a single doctor's public profile by their MongoDB `_id`.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** Any authenticated user

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the staff (doctor) member |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34570",
    "staff_id": 15,
    "name": "Dr. Arjun Mehta",
    "role": "doctor",
    "department_id": { "_id": "...", "name": "Cardiology" },
    "phone": "9988776655",
    "email": "dr.arjun.mehta@medivault.app",
    "license_no": "MCI-2019-12345",
    "qualification": "MBBS, MD (Cardiology)",
    "joining_date": "2021-06-01T00:00:00.000Z",
    "status": "active"
  }
}
```

---

#### `GET /api/v1/staff/departments/:deptId/doctors`

**Purpose:** Retrieve all active doctors within a specific department.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** Any authenticated user

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `deptId` | string (ObjectId) | MongoDB `_id` of the department |

**When to call:** When displaying department-specific doctor lists on appointment or referral screens.

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34570",
      "name": "Dr. Arjun Mehta",
      "qualification": "MBBS, MD (Cardiology)",
      "status": "active"
    }
  ]
}
```

---

#### `GET /api/v1/staff`

**Purpose:** Retrieve a paginated list of all staff members. Used by reception and admin for staff management views.

**Frontend:** Web (Reception, Admin)

**Auth:** JWT required

**Role(s) Required:** `reception`, `hospital_admin`

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `page` | integer |  | Default: 1 |
| `limit` | integer |  | Default: 20 |
| `role` | string |  | Filter by role enum value |
| `department_id` | string |  | Filter by department ObjectId |
| `status` | string |  | `active` or `inactive` |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34570",
      "staff_id": 15,
      "name": "Dr. Arjun Mehta",
      "role": "doctor",
      "department_id": { "_id": "...", "name": "Cardiology" },
      "phone": "9988776655",
      "email": "dr.arjun.mehta@medivault.app",
      "status": "active"
    }
  ],
  "meta": { "total": 38, "page": 1, "limit": 20, "totalPages": 2 }
}
```

---

### 4.4 Departments

---

#### `GET /api/v1/departments`

**Purpose:** Retrieve a list of all departments in the hospital.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** Any authenticated user

**When to call:** When populating department dropdowns for filters, appointment forms, or the directory screen.

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34580",
      "department_id": 3,
      "name": "Cardiology",
      "location": "Block B, Floor 2",
      "head_staff_id": {
        "_id": "64f3c2a1b5d2e8f1a9c34570",
        "name": "Dr. Arjun Mehta"
      },
      "createdAt": "2024-01-10T00:00:00.000Z"
    }
  ]
}
```

**Integration Notes:**
- `head_staff_id` is populated with staff name â€” may be `null` if no head is assigned
- Related: `POST /admin/departments` to create new departments (admin only)

---

#### `GET /api/v1/departments/:id`

**Purpose:** Retrieve a single department's details.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** Any authenticated user

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the department |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34580",
    "department_id": 3,
    "name": "Cardiology",
    "location": "Block B, Floor 2",
    "head_staff_id": { "_id": "64f3c2a1b5d2e8f1a9c34570", "name": "Dr. Arjun Mehta", "role": "doctor" }
  }
}
```

---

### 4.5 Appointments

> **Important:** MediVault does NOT allow patients or staff to book appointments via the API. Appointments are pushed from an external HMS system via webhook. The frontend only reads and manages appointment status.

---

#### `POST /api/v1/appointments/ingest`

> âš ï¸ **This endpoint is NOT called by the frontend.** It is called exclusively by the external Hospital Management System (HMS). Document is included for reference only.

**Purpose:** Receive appointment data from the external HMS via a server-to-server webhook. Creates or updates an appointment record idempotently using `hms_appointment_ref`.

**Auth:** `X-HMS-Webhook-Secret` header (shared secret, NOT JWT)

**Request Headers:**
```http
X-HMS-Webhook-Secret: <configured_secret>
Content-Type: application/json
```

**Request Body:**
```json
{
  "hms_appointment_ref": "HMS-APT-20250315-00892",
  "patient_id": "64f3c2a1b5d2e8f1a9c34561",
  "doctor_id": "64f3c2a1b5d2e8f1a9c34570",
  "scheduled_datetime": "2025-03-20T10:00:00.000Z",
  "time_slot": "10:00-10:15",
  "status": "CONFIRMED",
  "reason": "Chest pain follow-up"
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Appointment ingested successfully.",
  "data": { "_id": "64f3c2a1b5d2e8f1a9c34590", "hms_appointment_ref": "HMS-APT-20250315-00892", "status": "CONFIRMED" }
}
```

---

#### `GET /api/v1/appointments/mine`

**Purpose:** Retrieve the authenticated patient's own upcoming and past appointments.

**Frontend:** Mobile (Patient)

**Auth:** JWT required

**Role(s) Required:** `patient`

**When to call:** On the Appointments tab of the patient home screen.

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `page` | integer | âŒ | Default: 1 |
| `limit` | integer | âŒ | Default: 20 |
| `status` | string | âŒ | `SCHEDULED`, `CONFIRMED`, `COMPLETED`, `CANCELLED` |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34590",
      "appointment_id": 892,
      "doctor_id": { "_id": "64f3c2a1b5d2e8f1a9c34570", "name": "Dr. Arjun Mehta", "qualification": "MBBS, MD (Cardiology)" },
      "scheduled_datetime": "2025-03-20T10:00:00.000Z",
      "time_slot": "10:00-10:15",
      "status": "CONFIRMED",
      "reason": "Chest pain follow-up",
      "hms_appointment_ref": "HMS-APT-20250315-00892"
    }
  ],
  "meta": { "total": 12, "page": 1, "limit": 20, "totalPages": 1 }
}
```

**Integration Notes:**
- Filter by `status=CONFIRMED` to show upcoming appointments on the home screen
- Filter by `status=COMPLETED` for appointment history

---

#### `GET /api/v1/appointments/doctor/:doctorId`

**Purpose:** Retrieve all appointments assigned to a specific doctor.

**Frontend:** Web (Reception), Mobile (Doctor â€” their own schedule)

**Auth:** JWT required

**Role(s) Required:** `doctor` (own only), `reception`, `hospital_admin`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `doctorId` | string (ObjectId) | MongoDB `_id` of the doctor staff member |

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `date` | string | âŒ | Filter by date in `YYYY-MM-DD` format |
| `status` | string | âŒ | Filter by appointment status |
| `page` | integer | âŒ | Default: 1 |

**When to call:** Doctor opens their Today's Schedule on mobile. Reception manages a doctor's appointments.

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34590",
      "patient_id": { "_id": "64f3c2a1b5d2e8f1a9c34561", "first_name": "Priya", "last_name": "Sharma", "hospital_mrn": "MRN-20250315-01042" },
      "scheduled_datetime": "2025-03-20T10:00:00.000Z",
      "time_slot": "10:00-10:15",
      "status": "CONFIRMED",
      "reason": "Chest pain follow-up"
    }
  ]
}
```

---

#### `GET /api/v1/appointments`

**Purpose:** Retrieve all appointments across all doctors. Used by reception for the daily appointment board.

**Frontend:** Web (Reception, Admin)

**Auth:** JWT required

**Role(s) Required:** `reception`, `hospital_admin`

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `date` | string | âŒ | `YYYY-MM-DD` â€” filter by appointment date |
| `doctor_id` | string | âŒ | ObjectId â€” filter by doctor |
| `status` | string | âŒ | Appointment status filter |
| `page` | integer | âŒ | Default: 1 |
| `limit` | integer | âŒ | Default: 20 |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [ { "...": "appointment objects with populated patient_id and doctor_id" } ],
  "meta": { "total": 47, "page": 1, "limit": 20, "totalPages": 3 }
}
```

---

#### `GET /api/v1/appointments/:id`

**Purpose:** Retrieve a single appointment's full details.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** Any authenticated user (patients can only view own)

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the appointment |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34590",
    "appointment_id": 892,
    "patient_id": { "_id": "64f3c2a1b5d2e8f1a9c34561", "first_name": "Priya", "last_name": "Sharma" },
    "doctor_id": { "_id": "64f3c2a1b5d2e8f1a9c34570", "name": "Dr. Arjun Mehta" },
    "scheduled_datetime": "2025-03-20T10:00:00.000Z",
    "time_slot": "10:00-10:15",
    "status": "CONFIRMED",
    "reason": "Chest pain follow-up",
    "hms_appointment_ref": "HMS-APT-20250315-00892",
    "last_synced_at": "2025-03-15T08:00:00.000Z",
    "createdAt": "2025-03-15T09:30:00.000Z"
  }
}
```

---

#### `PATCH /api/v1/appointments/:id/status`

**Purpose:** Update the status of an appointment. Reception uses this to confirm patient check-in, or mark cancellations.

**Frontend:** Web (Reception)

**Auth:** JWT required

**Role(s) Required:** `reception`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the appointment |

**Request Body:**
```json
{
  "status": "CONFIRMED",
  "notes": "Patient arrived at 10:05 AM"
}
```

| Field | Type | Required | Values |
|-------|------|----------|--------|
| `status` | string | âœ… | `"SCHEDULED"`, `"CONFIRMED"`, `"COMPLETED"`, `"CANCELLED"`, `"NO_SHOW"` |
| `notes` | string | âŒ | Optional notes |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Appointment status updated.",
  "data": { "_id": "64f3c2a1b5d2e8f1a9c34590", "status": "CONFIRMED" }
}
```

**Integration Notes:**
- Setting status to `CONFIRMED` is the **critical check-in step** â€” a doctor cannot open an encounter without a CONFIRMED appointment
- This is the core reception workflow action

---

#### `PATCH /api/v1/appointments/:id/reschedule`

**Purpose:** Update the scheduled date/time of an appointment.

**Frontend:** Web (Reception)

**Auth:** JWT required

**Role(s) Required:** `reception`

**Request Body:**
```json
{
  "scheduled_datetime": "2025-03-22T11:00:00.000Z",
  "time_slot": "11:00-11:15",
  "reason": "Patient requested reschedule"
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Appointment rescheduled.",
  "data": { "_id": "64f3c2a1b5d2e8f1a9c34590", "scheduled_datetime": "2025-03-22T11:00:00.000Z", "status": "SCHEDULED" }
}
```

**Integration Notes:**
- Rescheduling resets the status to `SCHEDULED` automatically

---

### 4.6 Encounters

---

#### `POST /api/v1/encounters`

**Purpose:** Create a new clinical encounter (visit record) for a patient. An encounter is the root record for a complete visit â€” OPD, IPD, or Emergency.

**Frontend:** Web (Doctor)

**Auth:** JWT required

**Role(s) Required:** `doctor`

**When to call:** When a doctor taps "Start Consultation" on a confirmed appointment.

**Request Body:**
```json
{
  "patient_id": "64f3c2a1b5d2e8f1a9c34561",
  "appointment_id": "64f3c2a1b5d2e8f1a9c34590",
  "encounter_type": "OPD",
  "department_id": "64f3c2a1b5d2e8f1a9c34580",
  "reason_for_visit": "Recurring chest pain and shortness of breath",
  "chart_monitoring_enabled": false
}
```

| Field | Type | Required | Values / Notes |
|-------|------|----------|----------------|
| `patient_id` | string (ObjectId) | âœ… | Patient's `_id` |
| `appointment_id` | string (ObjectId) | âœ… | Must be a `CONFIRMED` appointment |
| `encounter_type` | string | âœ… | `"OPD"`, `"IPD"`, `"EMERGENCY"` |
| `department_id` | string (ObjectId) | âœ… | Doctor's department |
| `reason_for_visit` | string | âœ… | Free text |
| `bed_id` | string (ObjectId) | âŒ | Required for IPD â€” bed will be set to OCCUPIED |
| `chart_monitoring_enabled` | boolean | âŒ | Allows patient to self-record vitals (default: `false`) |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "Encounter created successfully.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34600",
    "encounter_id": 204,
    "patient_id": "64f3c2a1b5d2e8f1a9c34561",
    "appointment_id": "64f3c2a1b5d2e8f1a9c34590",
    "encounter_type": "OPD",
    "primary_doctor_id": "64f3c2a1b5d2e8f1a9c34570",
    "department_id": "64f3c2a1b5d2e8f1a9c34580",
    "status": "ACTIVE",
    "reason_for_visit": "Recurring chest pain and shortness of breath",
    "chart_monitoring_enabled": false,
    "admit_datetime": "2025-03-20T10:07:00.000Z",
    "createdAt": "2025-03-20T10:07:00.000Z"
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `422` | Appointment not CONFIRMED | `{"success":false,"message":"Cannot create encounter: appointment must be CONFIRMED"}` |
| `404` | Patient or appointment not found | `{"success":false,"message":"Appointment not found"}` |

**Integration Notes:**
- Save the encounter `_id` â€” it is required for all clinical actions (vitals, diagnoses, prescriptions)
- `primary_doctor_id` is automatically set to the authenticated doctor
- Next calls: `POST /vitals`, `POST /diagnoses`, `POST /prescriptions`

---

#### `GET /api/v1/encounters/mine`

**Purpose:** Retrieve the patient's own encounter history.

**Frontend:** Mobile (Patient)

**Auth:** JWT required

**Role(s) Required:** `patient`

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `page` | integer | âŒ | Default: 1 |
| `status` | string | âŒ | `ACTIVE` or `DISCHARGED` |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34600",
      "encounter_id": 204,
      "encounter_type": "OPD",
      "primary_doctor_id": { "_id": "...", "name": "Dr. Arjun Mehta" },
      "department_id": { "_id": "...", "name": "Cardiology" },
      "status": "DISCHARGED",
      "reason_for_visit": "Recurring chest pain",
      "admit_datetime": "2025-03-20T10:07:00.000Z",
      "discharge_datetime": "2025-03-20T11:30:00.000Z"
    }
  ]
}
```

---

#### `GET /api/v1/encounters/patient/:patientId`

**Purpose:** Retrieve all encounters for a specific patient. Used by doctors to review patient history.

**Frontend:** Web (Doctor)

**Auth:** JWT required

**Role(s) Required:** `doctor`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `patientId` | string (ObjectId) | Patient's MongoDB `_id` |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [ { "...": "encounter objects" } ],
  "meta": { "total": 8, "page": 1, "limit": 20, "totalPages": 1 }
}
```

---

#### `GET /api/v1/encounters/:id`

**Purpose:** Retrieve a single encounter's complete details.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** `doctor`, `patient` (own only)

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the encounter |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34600",
    "encounter_id": 204,
    "patient_id": { "_id": "...", "first_name": "Priya", "last_name": "Sharma", "hospital_mrn": "MRN-20250315-01042", "allergens": ["Penicillin"] },
    "appointment_id": "64f3c2a1b5d2e8f1a9c34590",
    "encounter_type": "OPD",
    "primary_doctor_id": { "_id": "...", "name": "Dr. Arjun Mehta" },
    "department_id": { "_id": "...", "name": "Cardiology" },
    "bed_id": null,
    "status": "ACTIVE",
    "reason_for_visit": "Recurring chest pain and shortness of breath",
    "chart_monitoring_enabled": false,
    "admit_datetime": "2025-03-20T10:07:00.000Z",
    "discharge_datetime": null
  }
}
```

**Integration Notes:**
- Patient `allergens` are populated in the encounter response â€” show them prominently in the doctor's UI during prescribing

---

#### `PATCH /api/v1/encounters/:id/status`

**Purpose:** Update encounter status, primarily to discharge a patient.

**Frontend:** Web (Doctor)

**Auth:** JWT required

**Role(s) Required:** `doctor`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the encounter |

**Request Body:**
```json
{
  "status": "DISCHARGED",
  "discharge_notes": "Patient stable. Medications prescribed. Follow-up in 2 weeks."
}
```

| Field | Type | Required | Values |
|-------|------|----------|--------|
| `status` | string | âœ… | `"DISCHARGED"` |
| `discharge_notes` | string | âŒ | Discharge summary notes |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Encounter discharged.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34600",
    "status": "DISCHARGED",
    "discharge_datetime": "2025-03-20T11:30:00.000Z"
  }
}
```

**Integration Notes:**
- Automatically deactivates all `MedicineSchedule` records for this encounter
- Releases the assigned bed (if IPD)
- After discharge the encounter is read-only

---

### 4.7 Vitals

---

#### `POST /api/v1/vitals`

**Purpose:** Record a new set of vital signs for a patient within an active encounter. Can be called by clinical staff or by the patient themselves if chart monitoring is enabled.

**Frontend:** Web (Doctor, Nurse), Mobile (Patient â€” only if `chart_monitoring_enabled=true`)

**Auth:** JWT required

**Role(s) Required:** `doctor`, `nurse`, `other`, `patient` (only when `chart_monitoring_enabled=true` on their encounter)

**When to call:** When a nurse takes the patient's vitals at the start of a consultation, or when a patient self-records from the mobile app.

**Request Body:**
```json
{
  "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
  "temperature": 37.2,
  "pulse": 82,
  "bp_systolic": 128,
  "bp_diastolic": 84,
  "respiration_rate": 16,
  "spo2": 98,
  "weight": 68.5,
  "height": 165
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `encounter_id` | string (ObjectId) | âœ… | Must be an ACTIVE encounter |
| `temperature` | number | âŒ | Celsius (e.g., 37.2) |
| `pulse` | number | âŒ | Beats per minute |
| `bp_systolic` | number | âŒ | mmHg |
| `bp_diastolic` | number | âŒ | mmHg |
| `respiration_rate` | number | âŒ | Breaths per minute |
| `spo2` | number | âŒ | Oxygen saturation 0â€“100% |
| `weight` | number | âŒ | Kilograms |
| `height` | number | âŒ | Centimeters |

At least one vital sign field must be provided.

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "Vitals recorded.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34610",
    "vital_id": 317,
    "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
    "taken_by_staff_id": "64f3c2a1b5d2e8f1a9c34570",
    "temperature": 37.2,
    "pulse": 82,
    "bp_systolic": 128,
    "bp_diastolic": 84,
    "respiration_rate": 16,
    "spo2": 98,
    "weight": 68.5,
    "height": 165,
    "recorded_at": "2025-03-20T10:12:00.000Z"
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `403` | Patient calls when `chart_monitoring_enabled=false` | `{"success":false,"message":"Chart monitoring is not enabled for this encounter"}` |
| `404` | Encounter not found | `{"success":false,"message":"Encounter not found"}` |

**Integration Notes:**
- BMI can be calculated client-side from `weight` and `height` â€” the API does not calculate it
- For the mobile patient flow, always check `encounter.chart_monitoring_enabled` before showing the vital sign entry UI

---

#### `GET /api/v1/vitals/encounter/:encounterId`

**Purpose:** Retrieve the full vitals history for a specific encounter.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** `doctor`, `patient` (own encounter only)

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `encounterId` | string (ObjectId) | MongoDB `_id` of the encounter |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34610",
      "taken_by_staff_id": { "_id": "...", "name": "Dr. Arjun Mehta" },
      "temperature": 37.2,
      "pulse": 82,
      "bp_systolic": 128,
      "bp_diastolic": 84,
      "respiration_rate": 16,
      "spo2": 98,
      "weight": 68.5,
      "height": 165,
      "recorded_at": "2025-03-20T10:12:00.000Z"
    }
  ]
}
```

**Integration Notes:**
- Results are ordered by `recorded_at` ascending â€” latest readings are last
- Use this to chart vital sign trends over time

---

#### `GET /api/v1/vitals/encounter/:encounterId/latest`

**Purpose:** Retrieve only the most recent vital signs for an encounter. Used for the quick stats panel in the doctor's encounter view.

**Frontend:** Web (Doctor)

**Auth:** JWT required

**Role(s) Required:** `doctor`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `encounterId` | string (ObjectId) | MongoDB `_id` of the encounter |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34610",
    "temperature": 37.2,
    "pulse": 82,
    "bp_systolic": 128,
    "bp_diastolic": 84,
    "spo2": 98,
    "recorded_at": "2025-03-20T10:12:00.000Z"
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `404` | No vitals recorded yet for this encounter | `{"success":false,"message":"No vitals found for this encounter"}` |

---

### 4.8 Diagnoses

---

#### `POST /api/v1/diagnoses`

**Purpose:** Record a clinical diagnosis for an encounter. Doctors add ICD-coded diagnoses to document the patient's condition.

**Frontend:** Web (Doctor)

**Auth:** JWT required

**Role(s) Required:** `doctor`

**When to call:** During consultation, after examination, when the doctor establishes a diagnosis.

**Request Body:**
```json
{
  "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
  "icd_code": "I25.10",
  "description": "Atherosclerotic heart disease of native coronary artery without angina pectoris",
  "diagnosis_type": "PRIMARY"
}
```

| Field | Type | Required | Values |
|-------|------|----------|--------|
| `encounter_id` | string (ObjectId) | âœ… | Active encounter |
| `icd_code` | string | âœ… | ICD-10 code (e.g., `"I25.10"`) |
| `description` | string | âœ… | Full ICD description or doctor's notes |
| `diagnosis_type` | string | âœ… | `"PRIMARY"`, `"SECONDARY"`, `"DIFFERENTIAL"` |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "Diagnosis recorded.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34620",
    "diagnosis_id": 88,
    "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
    "doctor_id": "64f3c2a1b5d2e8f1a9c34570",
    "icd_code": "I25.10",
    "description": "Atherosclerotic heart disease of native coronary artery without angina pectoris",
    "diagnosis_type": "PRIMARY",
    "recorded_at": "2025-03-20T10:20:00.000Z"
  }
}
```

**Integration Notes:**
- A single encounter can have multiple diagnoses (one PRIMARY + multiple SECONDARY/DIFFERENTIAL)
- `doctor_id` is automatically set to the authenticated doctor

---

#### `GET /api/v1/diagnoses/encounter/:encounterId`

**Purpose:** Retrieve all diagnoses for a specific encounter.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** `doctor`, `patient` (own encounter only)

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `encounterId` | string (ObjectId) | MongoDB `_id` of the encounter |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34620",
      "doctor_id": { "_id": "...", "name": "Dr. Arjun Mehta" },
      "icd_code": "I25.10",
      "description": "Atherosclerotic heart disease of native coronary artery",
      "diagnosis_type": "PRIMARY",
      "recorded_at": "2025-03-20T10:20:00.000Z"
    }
  ]
}
```

---

### 4.9 Prescriptions

---

#### `POST /api/v1/prescriptions`

**Purpose:** Create a new prescription for an encounter. After creating the prescription header, add drug items via `POST /prescriptions/:id/items`.

**Frontend:** Web (Doctor)

**Auth:** JWT required

**Role(s) Required:** `doctor`

**When to call:** After diagnosis, when the doctor decides on treatment and wants to prescribe medications.

**Request Body:**
```json
{
  "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
  "patient_id": "64f3c2a1b5d2e8f1a9c34561",
  "notes": "Avoid strenuous activity. Take with food. Follow up in 2 weeks.",
  "date": "2025-03-20"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `encounter_id` | string (ObjectId) | âœ… | Active encounter |
| `patient_id` | string (ObjectId) | âœ… | Patient's `_id` |
| `notes` | string | âŒ | Doctor's general prescription notes |
| `date` | string | âŒ | `YYYY-MM-DD`, defaults to today |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "Prescription created.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34630",
    "prescription_id": 156,
    "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
    "patient_id": "64f3c2a1b5d2e8f1a9c34561",
    "doctor_id": "64f3c2a1b5d2e8f1a9c34570",
    "date": "2025-03-20T00:00:00.000Z",
    "notes": "Avoid strenuous activity. Take with food.",
    "is_editable": true,
    "edit_window_expiry": "2025-03-21T10:07:00.000Z",
    "lab_status": "NONE",
    "pdf_url": null,
    "createdAt": "2025-03-20T10:25:00.000Z"
  }
}
```

**Integration Notes:**
- Prescription is editable for **24 hours** after creation (`is_editable=true` until `edit_window_expiry`)
- A BullMQ job is automatically scheduled to set `is_editable=false` after the edit window
- After creating, immediately call `POST /prescriptions/:id/items` to add drugs
- `pdf_url` is `null` until a PDF is generated â€” call `GET /prescriptions/:id/pdf` to generate and get the URL

---

#### `POST /api/v1/prescriptions/:id/items`

**Purpose:** Add a drug item to an existing prescription. Call this once per drug â€” the doctor typically adds multiple items.

**Frontend:** Web (Doctor)

**Auth:** JWT required

**Role(s) Required:** `doctor`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the prescription |

**When to call:** Immediately after creating a prescription, and once for each drug.

**Request Body:**
```json
{
  "drug_id": "64f3c2a1b5d2e8f1a9c34650",
  "dose": "10mg",
  "frequency": "Once daily",
  "duration": "30 days",
  "route": "oral",
  "instructions": "Take at bedtime with a glass of water"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `drug_id` | string (ObjectId) | âœ… | Must be an available drug from `/admin/drugs` |
| `dose` | string | âœ… | e.g., `"10mg"`, `"1 tablet"` |
| `frequency` | string | âœ… | e.g., `"Twice daily"`, `"Every 8 hours"` |
| `duration` | string | âœ… | e.g., `"7 days"`, `"1 month"` |
| `route` | string | âŒ | `"oral"`, `"IV"`, `"topical"`, `"inhalation"`, etc. |
| `instructions` | string | âŒ | Patient-facing instructions |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "Prescription item added.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34640",
    "item_id": 412,
    "prescription_id": "64f3c2a1b5d2e8f1a9c34630",
    "drug_id": { "_id": "...", "name": "Atorvastatin", "generic_name": "Atorvastatin Calcium" },
    "dose": "10mg",
    "frequency": "Once daily",
    "duration": "30 days",
    "route": "oral",
    "instructions": "Take at bedtime with a glass of water"
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `403` | Prescription's `is_editable=false` | `{"success":false,"message":"Prescription is no longer editable"}` |
| `404` | Drug not found or unavailable | `{"success":false,"message":"Drug not found or unavailable"}` |

**Integration Notes:**
- After adding items, a `MedicineSchedule` is automatically created for each item and BullMQ reminder jobs are queued
- This is what powers the medicine reminder notifications on the patient's mobile app
- Related: `GET /notifications/schedule/today` for the patient to see today's medicine schedule

---

#### `GET /api/v1/prescriptions/encounter/:encounterId`

**Purpose:** Retrieve all prescriptions for a specific encounter.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** `doctor`, `patient` (own encounter only)

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `encounterId` | string (ObjectId) | MongoDB `_id` of the encounter |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34630",
      "prescription_id": 156,
      "doctor_id": { "_id": "...", "name": "Dr. Arjun Mehta" },
      "date": "2025-03-20T00:00:00.000Z",
      "notes": "Avoid strenuous activity.",
      "is_editable": true,
      "lab_status": "NONE",
      "pdf_url": null,
      "items": [
        {
          "_id": "...",
          "drug_id": { "name": "Atorvastatin", "generic_name": "Atorvastatin Calcium" },
          "dose": "10mg",
          "frequency": "Once daily",
          "duration": "30 days"
        }
      ]
    }
  ]
}
```

---

#### `GET /api/v1/prescriptions/:id`

**Purpose:** Retrieve a single prescription with all its items.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** `doctor`, `patient` (own only)

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the prescription |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34630",
    "prescription_id": 156,
    "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
    "patient_id": { "_id": "...", "first_name": "Priya", "last_name": "Sharma" },
    "doctor_id": { "_id": "...", "name": "Dr. Arjun Mehta", "digital_signature_url": "https://..." },
    "date": "2025-03-20T00:00:00.000Z",
    "notes": "Avoid strenuous activity.",
    "is_editable": false,
    "edit_window_expiry": "2025-03-21T10:07:00.000Z",
    "lab_status": "NONE",
    "pdf_url": "https://medivault-files.s3.ap-south-1.amazonaws.com/prescriptions/156.pdf",
    "items": [ { "...": "prescription items" } ],
    "createdAt": "2025-03-20T10:25:00.000Z"
  }
}
```

---

#### `GET /api/v1/prescriptions/:id/pdf`

**Purpose:** Generate and retrieve a signed S3 URL for the prescription PDF. The URL is valid for 15 minutes.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** `doctor`, `patient` (own only)

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the prescription |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "pdf_url": "https://medivault-files.s3.ap-south-1.amazonaws.com/prescriptions/156.pdf?X-Amz-Expires=900&...",
    "expires_in": 900
  }
}
```

**Integration Notes:**
- In **development**, `pdf_url` is a fake URL: `https://fake-s3.medivault.test/prescriptions/156.pdf`
- URL expires after 15 minutes (900 seconds) â€” do not cache this URL
- Use `expo-linking` or `react-native-webview` to open the PDF URL on mobile
- On web, open in a new tab: `window.open(pdfUrl, '_blank')`

---

#### `GET /api/v1/prescriptions/patient/:patientId/active`

**Purpose:** Retrieve all currently active prescriptions for a specific patient. "Active" means the prescriptions from ACTIVE (non-discharged) encounters.

**Frontend:** Mobile (Patient â€” home screen), Web (Doctor)

**Auth:** JWT required

**Role(s) Required:** `patient` (own only), `doctor`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `patientId` | string (ObjectId) | Patient's MongoDB `_id` |

**When to call:** Patient home screen to show current medications. Doctor reviews ongoing prescriptions.

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34630",
      "doctor_id": { "name": "Dr. Arjun Mehta" },
      "date": "2025-03-20T00:00:00.000Z",
      "items": [
        {
          "drug_id": { "name": "Atorvastatin", "generic_name": "Atorvastatin Calcium" },
          "dose": "10mg",
          "frequency": "Once daily",
          "instructions": "Take at bedtime"
        }
      ]
    }
  ]
}
```

---

### 4.10 Lab

---

#### `GET /api/v1/lab/tests`

**Purpose:** Retrieve the hospital's lab test catalog â€” all available tests with their names, descriptions, and pricing.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** Any authenticated user

**When to call:** When showing the test selection UI for lab order creation.

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `page` | integer | âŒ | Default: 1 |
| `limit` | integer | âŒ | Default: 20 |
| `search` | string | âŒ | Search by test name |
| `is_available` | boolean | âŒ | Filter available tests only |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34660",
      "lab_test_id": 12,
      "name": "Complete Blood Count (CBC)",
      "description": "Full blood count including RBC, WBC, platelets, haemoglobin",
      "base_rate": 450,
      "discount": 0,
      "is_available": true,
      "availability_slots": ["morning", "afternoon"]
    }
  ]
}
```

---

#### `POST /api/v1/lab/tests`

**Purpose:** Add a new test to the lab test catalog.

**Frontend:** Web (Lab)

**Auth:** JWT required

**Role(s) Required:** `lab`

**Request Body:**
```json
{
  "name": "Lipid Profile",
  "description": "Cholesterol panel including LDL, HDL, triglycerides",
  "base_rate": 850,
  "discount": 10,
  "is_available": true,
  "availability_slots": ["morning"]
}
```

**Success Response: `201 Created`**
```json
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34661",
    "lab_test_id": 13,
    "name": "Lipid Profile",
    "base_rate": 850,
    "discount": 10,
    "is_available": true
  }
}
```

---

#### `PATCH /api/v1/lab/tests/:id`

**Purpose:** Update a lab test's details, pricing, or availability.

**Frontend:** Web (Lab)

**Auth:** JWT required

**Role(s) Required:** `lab`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the lab test |

**Request Body:** (all optional)
```json
{
  "name": "Lipid Profile Panel",
  "base_rate": 900,
  "discount": 5,
  "is_available": false
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Lab test updated.",
  "data": { "_id": "...", "name": "Lipid Profile Panel", "base_rate": 900, "is_available": false }
}
```

---

#### `POST /api/v1/lab/orders`

**Purpose:** Create a lab order for a patient. Can be created by a doctor (from a consultation) or directly by a patient.

**Frontend:** Web (Doctor), Mobile (Patient)

**Auth:** JWT required

**Role(s) Required:** `doctor`, `patient`

**When to call:** Doctor taps "Order Lab Tests" during an encounter.

**Request Body:**
```json
{
  "patient_id": "64f3c2a1b5d2e8f1a9c34561",
  "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
  "tests": [
    { "test_id": "64f3c2a1b5d2e8f1a9c34660" },
    { "test_id": "64f3c2a1b5d2e8f1a9c34661" }
  ],
  "notes": "Patient is fasting. Priority CBC and lipid panel.",
  "prescription_id": "64f3c2a1b5d2e8f1a9c34630"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `patient_id` | string (ObjectId) | âœ… | Patient's `_id` |
| `encounter_id` | string (ObjectId) | âŒ | Link to encounter (if from consultation) |
| `tests` | array | âœ… | Array of `{ test_id }` objects |
| `notes` | string | âŒ | Instructions for the lab |
| `prescription_id` | string (ObjectId) | âŒ | Link to prescription if ordered from one |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "Lab order created.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34670",
    "lab_order_id": 78,
    "patient_id": "64f3c2a1b5d2e8f1a9c34561",
    "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
    "doctor_id": "64f3c2a1b5d2e8f1a9c34570",
    "tests": [
      { "test_id": "64f3c2a1b5d2e8f1a9c34660", "name": "Complete Blood Count" },
      { "test_id": "64f3c2a1b5d2e8f1a9c34661", "name": "Lipid Profile" }
    ],
    "status": "ORDERED",
    "notes": "Patient is fasting.",
    "report_pdf_url": null,
    "createdAt": "2025-03-20T10:30:00.000Z"
  }
}
```

---

#### `GET /api/v1/lab/orders`

**Purpose:** Retrieve all lab orders in the system. Lab staff use this as their work queue.

**Frontend:** Web (Lab)

**Auth:** JWT required

**Role(s) Required:** `lab`

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `status` | string | âŒ | `ORDERED`, `SAMPLE_COLLECTED`, `COMPLETED`, `CANCELLED` |
| `page` | integer | âŒ | Default: 1 |
| `limit` | integer | âŒ | Default: 20 |
| `date` | string | âŒ | Filter by order date `YYYY-MM-DD` |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34670",
      "lab_order_id": 78,
      "patient_id": { "_id": "...", "first_name": "Priya", "last_name": "Sharma", "hospital_mrn": "MRN-20250315-01042" },
      "tests": [ { "test_id": { "name": "CBC" } } ],
      "status": "ORDERED",
      "createdAt": "2025-03-20T10:30:00.000Z"
    }
  ],
  "meta": { "total": 23, "page": 1, "limit": 20, "totalPages": 2 }
}
```

---

#### `GET /api/v1/lab/orders/patient/:patientId`

**Purpose:** Retrieve all lab orders for a specific patient.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** `doctor`, `patient` (own only), `lab`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `patientId` | string (ObjectId) | Patient's MongoDB `_id` |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [ { "...": "lab order objects" } ]
}
```

---

#### `PATCH /api/v1/lab/orders/:id/status`

**Purpose:** Update the status of a lab order. Tracks the order through its lifecycle: ordered â†’ sample collected â†’ completed.

**Frontend:** Web (Lab)

**Auth:** JWT required

**Role(s) Required:** `lab`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the lab order |

**Request Body:**
```json
{
  "status": "SAMPLE_COLLECTED",
  "sample_collected_at": "2025-03-20T11:00:00.000Z"
}
```

| Field | Type | Required | Values |
|-------|------|----------|--------|
| `status` | string | âœ… | `"SAMPLE_COLLECTED"`, `"COMPLETED"`, `"CANCELLED"` |
| `sample_collected_at` | string | âŒ | ISO datetime, required when status is `SAMPLE_COLLECTED` |

**Valid Status Transitions:**
```
ORDERED â†’ SAMPLE_COLLECTED â†’ COMPLETED
ORDERED â†’ CANCELLED
SAMPLE_COLLECTED â†’ CANCELLED
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Lab order status updated.",
  "data": { "_id": "...", "status": "SAMPLE_COLLECTED", "sample_collected_at": "2025-03-20T11:00:00.000Z" }
}
```

---

#### `POST /api/v1/lab/results`

**Purpose:** Upload the lab results for a completed lab order.

**Frontend:** Web (Lab)

**Auth:** JWT required

**Role(s) Required:** `lab`

**When to call:** After receiving test results from the analyzer, when entering results into the system.

**Request Body:**
```json
{
  "lab_order_id": "64f3c2a1b5d2e8f1a9c34670",
  "result_value": "Haemoglobin: 13.2 g/dL, WBC: 8,400/uL, Platelets: 2,50,000/uL",
  "unit": "g/dL",
  "reference_range": "12.0 - 17.5 g/dL",
  "abnormal_flag": "NORMAL",
  "verified_by": "64f3c2a1b5d2e8f1a9c34572"
}
```

| Field | Type | Required | Values |
|-------|------|----------|--------|
| `lab_order_id` | string (ObjectId) | âœ… | Must be in `SAMPLE_COLLECTED` status |
| `result_value` | string | âœ… | Free text or structured result |
| `unit` | string | âŒ | The unit of measurement |
| `reference_range` | string | âŒ | Normal range for comparison |
| `abnormal_flag` | string | âœ… | `"NORMAL"`, `"HIGH"`, `"LOW"`, `"CRITICAL"` |
| `verified_by` | string (ObjectId) | âŒ | Staff member who verified the result |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "Lab result recorded.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34680",
    "lab_result_id": 95,
    "lab_order_id": "64f3c2a1b5d2e8f1a9c34670",
    "result_value": "Haemoglobin: 13.2 g/dL...",
    "abnormal_flag": "NORMAL",
    "verified_at": "2025-03-20T14:00:00.000Z"
  }
}
```

**Integration Notes:**
- After submitting results, update order status to `COMPLETED` via `PATCH /lab/orders/:id/status`
- `CRITICAL` abnormal flag should trigger an alert in the UI â€” consider highlighting these for immediate doctor attention

---

#### `GET /api/v1/lab/results/:labOrderId`

**Purpose:** Retrieve the lab results for a specific lab order.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** `doctor`, `patient` (own only), `lab`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `labOrderId` | string (ObjectId) | MongoDB `_id` of the lab order |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34680",
    "lab_order_id": "64f3c2a1b5d2e8f1a9c34670",
    "result_value": "Haemoglobin: 13.2 g/dL, WBC: 8,400/uL",
    "unit": "g/dL",
    "reference_range": "12.0 - 17.5 g/dL",
    "abnormal_flag": "NORMAL",
    "verified_by": { "_id": "...", "name": "Lab Tech Rahul" },
    "verified_at": "2025-03-20T14:00:00.000Z"
  }
}
```

---

#### `GET /api/v1/lab/stats`

**Purpose:** Retrieve aggregate statistics for the lab â€” order counts by status, average turnaround time, etc.

**Frontend:** Web (Lab dashboard, Admin overview)

**Auth:** JWT required

**Role(s) Required:** `lab`, `hospital_admin`

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "total_orders": 312,
    "orders_by_status": {
      "ORDERED": 14,
      "SAMPLE_COLLECTED": 8,
      "COMPLETED": 285,
      "CANCELLED": 5
    },
    "critical_results_today": 2,
    "orders_today": 22
  }
}
```

**Integration Notes:**
- Response is cached in Redis for 60 seconds â€” data may be up to 1 minute stale
- Use this for the lab dashboard summary card

---

### 4.11 Billing

---

#### `POST /api/v1/billing/bills`

**Purpose:** Create a new bill for a patient encounter. Typically created by reception at the end of a visit or during admission.

**Frontend:** Web (Reception, Doctor)

**Auth:** JWT required

**Role(s) Required:** `reception`, `doctor`

**When to call:** When creating the invoice for a patient encounter.

**Request Body:**
```json
{
  "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
  "patient_id": "64f3c2a1b5d2e8f1a9c34561",
  "notes": "OPD consultation + CBC lab test"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `encounter_id` | string (ObjectId) | âœ… | The encounter being billed |
| `patient_id` | string (ObjectId) | âœ… | Patient's `_id` |
| `notes` | string | âŒ | Any billing notes |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "Bill created.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34700",
    "bill_id": 522,
    "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
    "patient_id": "64f3c2a1b5d2e8f1a9c34561",
    "total_amount": 0,
    "discount": 0,
    "tax": 0,
    "net_amount": 0,
    "paid_amount": 0,
    "status": "PENDING",
    "notes": "OPD consultation + CBC lab test",
    "createdAt": "2025-03-20T11:35:00.000Z"
  }
}
```

**Integration Notes:**
- Bill is created with zero amounts initially â€” add items via `POST /billing/bills/:id/items` to populate totals
- Related: `POST /billing/bills/:id/items` to add bill line items

---

#### `GET /api/v1/billing/bills/encounter/:encounterId`

**Purpose:** Retrieve all bills for a specific encounter.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** Any authenticated user

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `encounterId` | string (ObjectId) | MongoDB `_id` of the encounter |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34700",
      "bill_id": 522,
      "total_amount": 1200,
      "discount": 100,
      "tax": 55,
      "net_amount": 1155,
      "paid_amount": 1155,
      "status": "PAID",
      "items": [
        {
          "_id": "...",
          "item_type": "CONSULTATION",
          "description": "OPD Consultation - Cardiology",
          "quantity": 1,
          "unit_price": 750,
          "amount": 750
        },
        {
          "_id": "...",
          "item_type": "LAB",
          "description": "Complete Blood Count",
          "quantity": 1,
          "unit_price": 450,
          "amount": 450
        }
      ]
    }
  ]
}
```

---

#### `POST /api/v1/billing/bills/:id/items`

**Purpose:** Add a line item to an existing bill (e.g., consultation fee, lab test, bed charge).

**Frontend:** Web (Reception)

**Auth:** JWT required

**Role(s) Required:** `reception`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the bill |

**Request Body:**
```json
{
  "item_type": "CONSULTATION",
  "description": "OPD Consultation - Cardiology",
  "quantity": 1,
  "unit_price": 750,
  "reference_id": "64f3c2a1b5d2e8f1a9c34600"
}
```

| Field | Type | Required | Values |
|-------|------|----------|--------|
| `item_type` | string | âœ… | `"LAB"`, `"CONSULTATION"`, `"BED"`, `"PROCEDURE"`, `"OTHER"` |
| `description` | string | âœ… | Human-readable item description |
| `quantity` | number | âœ… | Must be > 0 |
| `unit_price` | number | âœ… | Price per unit in INR |
| `reference_id` | string (ObjectId) | âŒ | Link to related entity (encounter, lab order, etc.) |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "Bill item added.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34710",
    "bill_id": "64f3c2a1b5d2e8f1a9c34700",
    "item_type": "CONSULTATION",
    "description": "OPD Consultation - Cardiology",
    "quantity": 1,
    "unit_price": 750,
    "amount": 750
  }
}
```

**Integration Notes:**
- `amount` is automatically computed as `quantity * unit_price`
- Bill `total_amount` and `net_amount` are recalculated on the bill document
- Note: `"PHARMACY"` item type has been **permanently removed** â€” do not use it

---

#### `POST /api/v1/billing/payments`

**Purpose:** Record a payment against a bill.

**Frontend:** Web (Reception)

**Auth:** JWT required

**Role(s) Required:** `reception`

**When to call:** When the patient pays â€” at the billing counter.

**Request Body:**
```json
{
  "bill_id": "64f3c2a1b5d2e8f1a9c34700",
  "amount": 1155,
  "payment_mode": "CARD",
  "transaction_ref": "TXN-HDFC-20250320-88291",
  "payment_date": "2025-03-20T11:45:00.000Z"
}
```

| Field | Type | Required | Values |
|-------|------|----------|--------|
| `bill_id` | string (ObjectId) | âœ… | The bill being paid |
| `amount` | number | âœ… | Amount paid (can be partial) |
| `payment_mode` | string | âœ… | `"CASH"`, `"CARD"`, `"UPI"`, `"INSURANCE"`, `"ONLINE"` |
| `transaction_ref` | string | âŒ | Reference number for card/UPI/online |
| `payment_date` | string | âŒ | ISO datetime, defaults to now |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "Payment recorded.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34720",
    "payment_id": 338,
    "bill_id": "64f3c2a1b5d2e8f1a9c34700",
    "amount": 1155,
    "payment_mode": "CARD",
    "transaction_ref": "TXN-HDFC-20250320-88291",
    "received_by": "64f3c2a1b5d2e8f1a9c34573",
    "paid_at": "2025-03-20T11:45:00.000Z"
  }
}
```

**Integration Notes:**
- Partial payments are supported â€” bill status updates to `PARTIALLY_PAID` until fully settled
- Bill status progression: `PENDING` â†’ `PARTIALLY_PAID` â†’ `PAID`
- `received_by` is automatically set to the authenticated reception staff

---

#### `GET /api/v1/billing/payments/bill/:billId`

**Purpose:** Retrieve all payments made against a specific bill.

**Frontend:** Both

**Auth:** JWT required

**Role(s) Required:** Any authenticated user

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `billId` | string (ObjectId) | MongoDB `_id` of the bill |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34720",
      "amount": 1155,
      "payment_mode": "CARD",
      "transaction_ref": "TXN-HDFC-20250320-88291",
      "received_by": { "_id": "...", "name": "Kavita Nair" },
      "paid_at": "2025-03-20T11:45:00.000Z"
    }
  ]
}
```

---

### 4.12 Notifications

---

#### `POST /api/v1/notifications/register-device`

**Purpose:** Register the patient's mobile device FCM token for push notifications. Call this after every app launch to ensure the token is current.

**Frontend:** Mobile (Patient)

**Auth:** JWT required

**Role(s) Required:** `patient`

**When to call:** On app launch, after login, or when the FCM token is refreshed by the OS.

**Request Body:**
```json
{
  "fcm_token": "fYZ_xK3aQbmNpL2sRtHjUwOVe1dIiGnCk4mBvzAe..."
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `fcm_token` | string | âœ… | Firebase Cloud Messaging device token |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Device registered for notifications."
}
```

**Integration Notes:**
- In **development**, FCM is mocked â€” tokens are logged to console, no real notifications are sent
- Use `expo-notifications` or `@react-native-firebase/messaging` to obtain the FCM token
- Tokens change periodically â€” register on every app launch to stay current
- The server stores multiple tokens per patient (one per device)

---

#### `GET /api/v1/notifications/schedule/today`

**Purpose:** Retrieve today's medicine schedule for the authenticated patient â€” all medications due today with their scheduled times and dose status.

**Frontend:** Mobile (Patient)

**Auth:** JWT required

**Role(s) Required:** `patient`

**When to call:** On the Medicine Reminder home widget, or when the patient opens the medication schedule screen.

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f3c2a1b5d2e8f1a9c34730",
      "medicine_name": "Atorvastatin 10mg",
      "dose": "10mg",
      "frequency": "Once daily",
      "scheduled_times": ["21:00"],
      "daily_status": {
        "2025-03-20": {
          "21:00": "PENDING"
        }
      },
      "is_active": true,
      "end_date": "2025-04-19T00:00:00.000Z"
    },
    {
      "_id": "64f3c2a1b5d2e8f1a9c34731",
      "medicine_name": "Metoprolol 25mg",
      "dose": "25mg",
      "frequency": "Twice daily",
      "scheduled_times": ["08:00", "20:00"],
      "daily_status": {
        "2025-03-20": {
          "08:00": "TAKEN",
          "20:00": "PENDING"
        }
      },
      "is_active": true,
      "end_date": "2025-04-19T00:00:00.000Z"
    }
  ]
}
```

**Integration Notes:**
- Only returns `is_active=true` schedules for today
- `daily_status` values: `"PENDING"`, `"TAKEN"`, `"SKIPPED"`
- Display a visual indicator for each dose slot (green for TAKEN, yellow for PENDING)
- To mark a dose as taken, call `POST /notifications/medicine/mark-taken`

---

#### `POST /api/v1/notifications/medicine/mark-taken`

**Purpose:** Mark a specific medicine dose as taken for the current day.

**Frontend:** Mobile (Patient)

**Auth:** JWT required

**Role(s) Required:** `patient`

**When to call:** When the patient taps "Mark as Taken" for a specific dose on the medicine schedule.

**Request Body:**
```json
{
  "schedule_id": "64f3c2a1b5d2e8f1a9c34730",
  "scheduled_time": "21:00",
  "date": "2025-03-20"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `schedule_id` | string (ObjectId) | âœ… | `_id` of the MedicineSchedule document |
| `scheduled_time` | string | âœ… | Time slot in `"HH:MM"` format |
| `date` | string | âœ… | Date in `"YYYY-MM-DD"` format |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Dose marked as taken.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34730",
    "daily_status": {
      "2025-03-20": {
        "21:00": "TAKEN"
      }
    }
  }
}
```

**Integration Notes:**
- After marking taken, update the local UI state to reflect TAKEN status
- Future escalation notifications for this dose will be cancelled
- Patients cannot un-mark a dose once marked as taken

---

### 4.13 Stats

> All stats endpoints are **Redis-cached for 60 seconds**. Data may be up to 1 minute stale.

---

#### `GET /api/v1/stats/reception`

**Purpose:** Retrieve today's reception dashboard statistics â€” appointments, check-ins, billing summaries.

**Frontend:** Web (Reception, Admin)

**Auth:** JWT required

**Role(s) Required:** `reception`, `hospital_admin`

**When to call:** On reception dashboard load.

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "today_appointments": 47,
    "confirmed_appointments": 31,
    "completed_appointments": 18,
    "cancelled_appointments": 3,
    "new_patients_today": 5,
    "pending_bills": 12,
    "total_collection_today": 84500
  }
}
```

---

#### `GET /api/v1/stats/doctor/:id`

**Purpose:** Retrieve statistics for a specific doctor â€” their encounter counts, pending labs, etc.

**Frontend:** Web (Doctor), Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `doctor` (own stats only), `hospital_admin`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the doctor (staff member) |

**When to call:** Doctor's personal dashboard load.

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "today_appointments": 12,
    "active_encounters": 3,
    "completed_encounters_this_month": 89,
    "pending_lab_reviews": 5,
    "prescriptions_this_month": 94
  }
}
```

**Error Responses:**

| Status | When | Body |
|--------|------|------|
| `403` | Doctor requesting another doctor's stats | `{"success":false,"message":"Forbidden"}` |

---

#### `GET /api/v1/stats/lab`

**Purpose:** Retrieve lab department statistics â€” order counts, turnaround times, critical results.

**Frontend:** Web (Lab, Admin)

**Auth:** JWT required

**Role(s) Required:** `lab`, `hospital_admin`

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "total_orders_today": 22,
    "pending_orders": 14,
    "completed_today": 8,
    "critical_results_today": 2,
    "average_turnaround_hours": 3.4,
    "orders_by_status": {
      "ORDERED": 6,
      "SAMPLE_COLLECTED": 8,
      "COMPLETED": 8,
      "CANCELLED": 0
    }
  }
}
```

---

### 4.14 Admin

> All admin endpoints require `hospital_admin` role. These endpoints are only available on the Web App admin panel.

---

#### `POST /api/v1/admin/staff`

**Purpose:** Create a new staff member account. Only hospital admins can add staff.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Request Body:**
```json
{
  "name": "Dr. Sneha Kulkarni",
  "role": "doctor",
  "department_id": "64f3c2a1b5d2e8f1a9c34582",
  "phone": "9876500001",
  "email": "dr.sneha.kulkarni@medivault.app",
  "license_no": "MCI-2020-67890",
  "qualification": "MBBS, DM (Neurology)",
  "joining_date": "2025-04-01"
}
```

| Field | Type | Required | Values |
|-------|------|----------|--------|
| `name` | string | âœ… | Full name |
| `role` | string | âœ… | `"doctor"`, `"reception"`, `"lab"`, `"nurse"`, `"other"` |
| `department_id` | string (ObjectId) | âŒ | Required for doctors/nurses |
| `phone` | string | âœ… | 10-digit number |
| `email` | string | âœ… | Must be unique |
| `license_no` | string | âŒ | Medical license number |
| `qualification` | string | âŒ | Degrees / certifications |
| `joining_date` | string | âŒ | `YYYY-MM-DD` |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "message": "Staff account created.",
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34575",
    "staff_id": 21,
    "name": "Dr. Sneha Kulkarni",
    "role": "doctor",
    "email": "dr.sneha.kulkarni@medivault.app",
    "status": "active"
  }
}
```

**Integration Notes:**
- The new staff member must set their MPIN via `POST /auth/forgot-mpin` + `POST /auth/verify-otp` + `POST /auth/reset-mpin`
- Note: `hospital_admin` is NOT a creatable role via this endpoint â€” it is set directly in the database

---

#### `GET /api/v1/admin/staff`

**Purpose:** Retrieve all staff members with filtering options.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `page` | integer | âŒ | Default: 1 |
| `limit` | integer | âŒ | Default: 20 |
| `role` | string | âŒ | Filter by role |
| `department_id` | string | âŒ | Filter by department |
| `status` | string | âŒ | `active` or `inactive` |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [ { "...": "staff objects" } ],
  "meta": { "total": 38, "page": 1, "limit": 20, "totalPages": 2 }
}
```

---

#### `PATCH /api/v1/admin/staff/:id`

**Purpose:** Update a staff member's profile details.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the staff member |

**Request Body:** (all optional)
```json
{
  "name": "Dr. Sneha Kulkarni-Joshi",
  "department_id": "64f3c2a1b5d2e8f1a9c34583",
  "phone": "9876500002",
  "qualification": "MBBS, DM (Neurology), Fellowship"
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Staff updated.",
  "data": { "...": "updated staff object" }
}
```

---

#### `PATCH /api/v1/admin/staff/:id/deactivate`

**Purpose:** Deactivate a staff member's account. The account remains in the database (soft delete) but the staff member can no longer log in.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the staff member |

**Request Body:** (optional)
```json
{
  "reason": "Staff member resigned"
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Staff account deactivated.",
  "data": { "_id": "...", "status": "inactive" }
}
```

---

#### `POST /api/v1/admin/departments`

**Purpose:** Create a new department in the hospital.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Request Body:**
```json
{
  "name": "Orthopaedics",
  "location": "Block C, Floor 1",
  "head_staff_id": "64f3c2a1b5d2e8f1a9c34576"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `name` | string | âœ… | Department name (must be unique) |
| `location` | string | âŒ | Physical location string |
| `head_staff_id` | string (ObjectId) | âŒ | Must be a doctor/staff's `_id` |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34585",
    "department_id": 7,
    "name": "Orthopaedics",
    "location": "Block C, Floor 1",
    "head_staff_id": "64f3c2a1b5d2e8f1a9c34576"
  }
}
```

---

#### `PATCH /api/v1/admin/departments/:id`

**Purpose:** Update an existing department's details.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the department |

**Request Body:** (all optional)
```json
{
  "name": "Orthopaedics & Physiotherapy",
  "location": "Block C, Floor 1-2",
  "head_staff_id": "64f3c2a1b5d2e8f1a9c34577"
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Department updated.",
  "data": { "...": "updated department object" }
}
```

---

#### `POST /api/v1/admin/wards`

**Purpose:** Create a new ward within a department.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Request Body:**
```json
{
  "name": "General Ward A",
  "type": "general",
  "department_id": "64f3c2a1b5d2e8f1a9c34582"
}
```

**Success Response: `201 Created`**
```json
{
  "success": true,
  "data": { "_id": "64f3c2a1b5d2e8f1a9c34690", "ward_id": 5, "name": "General Ward A", "type": "general" }
}
```

---

#### `POST /api/v1/admin/rooms`

**Purpose:** Create a room within a ward.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Request Body:**
```json
{
  "room_number": "301",
  "type": "private",
  "ward_id": "64f3c2a1b5d2e8f1a9c34690"
}
```

**Success Response: `201 Created`**
```json
{
  "success": true,
  "data": { "_id": "64f3c2a1b5d2e8f1a9c34691", "room_id": 12, "room_number": "301", "type": "private", "ward_id": "..." }
}
```

---

#### `POST /api/v1/admin/beds`

**Purpose:** Create a bed within a room.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Request Body:**
```json
{
  "bed_number": "301-A",
  "room_id": "64f3c2a1b5d2e8f1a9c34691"
}
```

**Success Response: `201 Created`**
```json
{
  "success": true,
  "data": { "_id": "64f3c2a1b5d2e8f1a9c34692", "bed_id": 28, "bed_number": "301-A", "status": "AVAILABLE", "room_id": "..." }
}
```

---

#### `PATCH /api/v1/admin/beds/:id/status`

**Purpose:** Manually update a bed's status (e.g., mark a bed under maintenance).

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the bed |

**Request Body:**
```json
{
  "status": "MAINTENANCE",
  "reason": "Cleaning and sterilisation"
}
```

| Field | Type | Required | Values |
|-------|------|----------|--------|
| `status` | string | âœ… | `"AVAILABLE"`, `"OCCUPIED"`, `"MAINTENANCE"` |
| `reason` | string | âŒ | Reason for status change |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": { "_id": "...", "status": "MAINTENANCE" }
}
```

**Integration Notes:**
- `OCCUPIED` is set automatically when an IPD encounter is created â€” avoid setting it manually
- Use `MAINTENANCE` to temporarily take a bed out of service

---

#### `GET /api/v1/admin/settings`

**Purpose:** Retrieve all system settings for the hospital.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "hospital_name": "MediVault Hospital",
    "hospital_address": "123, Medical Lane, Mumbai - 400001",
    "prescription_edit_window_hours": 24,
    "lab_flag_auto_clear_hours": 48,
    "medicine_escalation_delay_minutes": 30,
    "currency": "INR",
    "timezone": "Asia/Kolkata"
  }
}
```

---

#### `PATCH /api/v1/admin/settings`

**Purpose:** Update hospital settings.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Request Body:** (send only the settings you want to update)
```json
{
  "hospital_name": "MediVault Multi-Specialty Hospital",
  "hospital_address": "456, Health Avenue, Mumbai - 400002"
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Settings updated.",
  "data": { "hospital_name": "MediVault Multi-Specialty Hospital", "...": "..." }
}
```

---

#### `GET /api/v1/admin/overview`

**Purpose:** Retrieve a comprehensive hospital overview â€” all key metrics in one call for the admin dashboard.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "total_patients": 1842,
    "total_staff": 38,
    "active_encounters": 12,
    "today_appointments": 47,
    "total_departments": 8,
    "available_beds": 24,
    "occupied_beds": 11,
    "maintenance_beds": 2,
    "pending_bills": 18,
    "total_collection_today": 84500,
    "pending_lab_orders": 14
  }
}
```

**Integration Notes:**
- Cached in Redis for 60 seconds
- Use this for the admin home dashboard summary cards

---

#### `POST /api/v1/admin/drugs`

**Purpose:** Add a new drug to the hospital's drug catalog.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Request Body:**
```json
{
  "name": "Atorvastatin 10mg Tablet",
  "generic_name": "Atorvastatin Calcium",
  "manufacturer": "Sun Pharma",
  "unit": "tablet",
  "price": 8.50,
  "stock_quantity": 5000,
  "expiry_date": "2027-06-30",
  "batch_no": "SP-ATR-2025-0312",
  "reorder_level": 500,
  "discount": 0,
  "is_available": true
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `name` | string | âœ… | Brand name + strength + form |
| `generic_name` | string | âœ… | Generic/INN name |
| `manufacturer` | string | âŒ | Manufacturer name |
| `unit` | string | âœ… | `"tablet"`, `"capsule"`, `"ml"`, `"mg"`, etc. |
| `price` | number | âœ… | Price per unit in INR |
| `stock_quantity` | number | âœ… | Current stock count |
| `expiry_date` | string | âŒ | `YYYY-MM-DD` |
| `batch_no` | string | âŒ | Manufacturer batch number |
| `reorder_level` | number | âŒ | Alert threshold |
| `discount` | number | âŒ | Discount percentage (0â€“100) |
| `is_available` | boolean | âŒ | Defaults to `true` |

**Success Response: `201 Created`**
```json
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34650",
    "drug_id": 45,
    "name": "Atorvastatin 10mg Tablet",
    "generic_name": "Atorvastatin Calcium",
    "price": 8.50,
    "stock_quantity": 5000,
    "is_available": true
  }
}
```

---

#### `GET /api/v1/admin/drugs`

**Purpose:** Retrieve the full drug catalog with search and availability filtering.

**Frontend:** Web (Admin, Doctor â€” for prescribing)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `page` | integer | âŒ | Default: 1 |
| `limit` | integer | âŒ | Default: 20 |
| `search` | string | âŒ | Search by name or generic name |
| `is_available` | boolean | âŒ | Filter by availability |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": [ { "...": "drug objects" } ],
  "meta": { "total": 145, "page": 1, "limit": 20, "totalPages": 8 }
}
```

---

#### `GET /api/v1/admin/drugs/:id`

**Purpose:** Retrieve a single drug's full details.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the drug |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34650",
    "drug_id": 45,
    "name": "Atorvastatin 10mg Tablet",
    "generic_name": "Atorvastatin Calcium",
    "manufacturer": "Sun Pharma",
    "unit": "tablet",
    "price": 8.50,
    "stock_quantity": 5000,
    "expiry_date": "2027-06-30T00:00:00.000Z",
    "batch_no": "SP-ATR-2025-0312",
    "reorder_level": 500,
    "discount": 0,
    "is_available": true,
    "managed_by": "64f3c2a1b5d2e8f1a9c34571"
  }
}
```

---

#### `PATCH /api/v1/admin/drugs/:id`

**Purpose:** Update drug details including stock, pricing, and availability.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the drug |

**Request Body:** (all optional)
```json
{
  "stock_quantity": 4800,
  "price": 9.00,
  "discount": 5,
  "is_available": true
}
```

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Drug updated.",
  "data": { "...": "updated drug object" }
}
```

---

#### `DELETE /api/v1/admin/drugs/:id`

**Purpose:** **Soft delete** a drug â€” marks it as unavailable (`is_available=false`). The drug record is NOT removed from the database.

**Frontend:** Web (Admin)

**Auth:** JWT required

**Role(s) Required:** `hospital_admin`

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `id` | string (ObjectId) | MongoDB `_id` of the drug |

**Success Response: `200 OK`**
```json
{
  "success": true,
  "message": "Drug deactivated.",
  "data": { "_id": "...", "is_available": false }
}
```

**Integration Notes:**
- This is a **soft delete** â€” the drug remains searchable with `is_available=false`
- Existing prescriptions referencing this drug are unaffected
- To permanently re-enable: call `PATCH /admin/drugs/:id` with `{ "is_available": true }`

---

---

## Section 5: Data Models Reference

This section documents all 28 MongoDB collections used in MediVault. These are the actual Mongoose schemas â€” field names, types, and enums are exactly as they appear in the database and API responses.

> **Important for Frontend:**
> - All IDs in API responses are MongoDB ObjectId strings (24-char hex) unless labeled `_id: Number` (e.g., `patient_id`, `staff_id`).
> - Sensitive fields (`mpin_hash`, `fcm_tokens`) are **never returned** in any API response.
> - `__v` (Mongoose version key) is stripped from all responses.
> - `Decimal128` monetary fields are serialized as plain `number` in JSON responses.
> - `createdAt` and `updatedAt` are present on all documents (timestamps enabled).

---

### 5.1 Patient

**Collection:** `patients`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | MongoDB primary key |
| `patient_id` | Number | âœ… | Auto-incremented unique ID |
| `hospital_mrn` | String | âœ… | Hospital Medical Record Number (format: `MRN-XXXXXXXX`) |
| `first_name` | String | âœ… | â€” |
| `last_name` | String | âœ… | â€” |
| `dob` | Date | âœ… | Date of birth (ISO string in responses) |
| `gender` | String | âŒ | `"Male"`, `"Female"`, `"Other"` |
| `blood_group` | String | âŒ | e.g., `"A+"`, `"O-"` |
| `phone` | String | âŒ | 10-digit mobile number |
| `email` | String | âŒ | Email address |
| `address` | String | âŒ | Street address |
| `city` | String | âŒ | â€” |
| `state` | String | âŒ | â€” |
| `pincode` | String | âŒ | 6-digit PIN |
| `emergency_contact_name` | String | âŒ | â€” |
| `emergency_contact_phone` | String | âŒ | â€” |
| `marital_status` | String | âŒ | `"Single"`, `"Married"`, `"Widowed"`, `"Divorced"` |
| `national_id` | String | âŒ | Aadhaar / PAN / Passport |
| `status` | String | âŒ | Default: `"ACTIVE"` |
| `allergens` | String[] | âŒ | List of known allergens |
| `mpin_hash` | String | âŒ | **ðŸ”’ Never returned in API responses** |
| `fcm_tokens` | String[] | âŒ | **ðŸ”’ Never returned in API responses** |
| `createdAt` | Date | â€” | Auto-managed |
| `updatedAt` | Date | â€” | Auto-managed |

---

### 5.2 Staff

**Collection:** `staffs`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | MongoDB primary key |
| `staff_id` | Number | âœ… | Auto-incremented unique ID |
| `name` | String | âœ… | Full name |
| `role` | String | âœ… | `"doctor"`, `"reception"`, `"lab"`, `"hospital_admin"`, `"nurse"`, `"other"` |
| `department_id` | ObjectId â†’ Department | âŒ | â€” |
| `phone` | String | âŒ | â€” |
| `email` | String | âŒ | â€” |
| `license_no` | String | âŒ | Medical council license number |
| `qualification` | String | âŒ | Degrees/certifications |
| `joining_date` | Date | âŒ | â€” |
| `status` | String | âŒ | Default: `"ACTIVE"` |
| `digital_signature_url` | String | âŒ | URL to digital signature image (used on prescriptions) |
| `mpin_hash` | String | âŒ | **ðŸ”’ Never returned in API responses** |

---

### 5.3 Department

**Collection:** `departments`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `department_id` | Number | âœ… | Auto-incremented |
| `name` | String | âœ… | Must be unique |
| `location` | String | âŒ | Physical location |
| `head_staff_id` | ObjectId â†’ Staff | âŒ | Department head (doctor/admin) |

---

### 5.4 Appointment

**Collection:** `appointments`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `appointment_id` | Number | âœ… | Auto-incremented |
| `patient_id` | ObjectId â†’ Patient | âœ… | â€” |
| `doctor_id` | ObjectId â†’ Staff | âœ… | â€” |
| `scheduled_datetime` | Date | âœ… | ISO datetime of the appointment |
| `time_slot` | String | âŒ | e.g., `"10:00"` |
| `status` | String | â€” | `"PENDING"` / `"CONFIRMED"` / `"CANCELLED"` / `"COMPLETED"` / `"NO_SHOW"` / `"RESCHEDULED"` |
| `reason` | String | âŒ | Reason for appointment |
| `created_by` | ObjectId â†’ Staff | âŒ | Reception staff who created it |
| `hms_appointment_ref` | String | âŒ | External HMS appointment ID (idempotency key for webhook sync) |
| `last_synced_at` | Date | âŒ | When HMS last synced this record |

---

### 5.5 Encounter

**Collection:** `encounters`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `encounter_id` | Number | âœ… | Auto-incremented |
| `patient_id` | ObjectId â†’ Patient | âœ… | â€” |
| `encounter_type` | String | âœ… | `"OPD"` / `"IPD"` / `"EMERGENCY"` |
| `admit_datetime` | Date | âŒ | For IPD/Emergency |
| `discharge_datetime` | Date | âŒ | Set on discharge |
| `primary_doctor_id` | ObjectId â†’ Staff | âŒ | Attending doctor |
| `department_id` | ObjectId â†’ Department | âŒ | â€” |
| `bed_id` | ObjectId â†’ Bed | âŒ | For IPD encounters |
| `status` | String | â€” | `"ACTIVE"` / `"DISCHARGED"` / `"TRANSFERRED"` / `"CANCELLED"` |
| `reason_for_visit` | String | âŒ | Chief complaint |
| `chart_monitoring_enabled` | Boolean | â€” | Default: `false`. Set to `true` for ICU/IPD monitoring |
| `appointment_id` | ObjectId â†’ Appointment | âŒ | Source appointment if OPD |

---

### 5.6 VitalSigns

**Collection:** `vitalsigns`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `vital_id` | Number | âœ… | Auto-incremented |
| `encounter_id` | ObjectId â†’ Encounter | âœ… | â€” |
| `taken_by_staff_id` | ObjectId â†’ Staff | âœ… | Nurse/doctor who recorded it |
| `temperature` | Number | âŒ | Celsius |
| `pulse` | Number | âŒ | bpm |
| `bp_systolic` | Number | âŒ | mmHg |
| `bp_diastolic` | Number | âŒ | mmHg |
| `respiration_rate` | Number | âŒ | breaths/min |
| `spo2` | Number | âŒ | Percentage (0â€“100) |
| `weight` | Number | âŒ | Kilograms |
| `height` | Number | âŒ | Centimetres |
| `recorded_at` | Date | â€” | Default: now |

---

### 5.7 Diagnosis

**Collection:** `diagnoses`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `diagnosis_id` | Number | âœ… | Auto-incremented |
| `encounter_id` | ObjectId â†’ Encounter | âœ… | â€” |
| `doctor_id` | ObjectId â†’ Staff | âœ… | Diagnosing doctor |
| `icd_code` | String | âŒ | ICD-10 code, e.g., `"J06.9"` |
| `description` | String | âŒ | Human-readable description |
| `diagnosis_type` | String | âŒ | `"PRIMARY"` / `"SECONDARY"` / `"DIFFERENTIAL"` |
| `recorded_at` | Date | â€” | Default: now |

---

### 5.8 Prescription

**Collection:** `prescriptions`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `prescription_id` | Number | âœ… | Auto-incremented |
| `encounter_id` | ObjectId â†’ Encounter | âœ… | â€” |
| `patient_id` | ObjectId â†’ Patient | âŒ | Denormalized for quick lookup |
| `doctor_id` | ObjectId â†’ Staff | âœ… | Prescribing doctor |
| `date` | Date | â€” | Default: now |
| `notes` | String | âŒ | Additional clinical notes |
| `pdf_url` | String | âŒ | S3 URL of the generated PDF (dev: mock URL) |
| `is_editable` | Boolean | â€” | Default: `true`. Set to `false` after edit window expires |
| `edit_window_expiry` | Date | âŒ | After this datetime, prescription is locked |
| `lab_status` | String | â€” | `"NONE"` / `"PENDING"` / `"REPORTED"` / `"REVIEWED"` |

---

### 5.9 PrescriptionItem

**Collection:** `prescriptionitems`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `item_id` | Number | âœ… | Auto-incremented |
| `prescription_id` | ObjectId â†’ Prescription | âœ… | â€” |
| `drug_id` | ObjectId â†’ Drug | âœ… | â€” |
| `dose` | String | âŒ | e.g., `"500mg"` |
| `frequency` | String | âŒ | e.g., `"Twice daily"`, `"TDS"` |
| `duration` | String | âŒ | e.g., `"7 days"` |
| `route` | String | âŒ | `"Oral"`, `"IV"`, `"Topical"`, etc. |
| `instructions` | String | âŒ | Special instructions, e.g., `"Take after food"` |

---

### 5.10 Drug

**Collection:** `drugs`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `drug_id` | Number | âœ… | Auto-incremented |
| `name` | String | âœ… | Brand name + strength + form |
| `generic_name` | String | âŒ | Generic/INN name |
| `manufacturer` | String | âŒ | â€” |
| `unit` | String | âŒ | `"tablet"`, `"ml"`, `"capsule"`, etc. |
| `price` | Decimal â†’ Number | âŒ | Price per unit in INR |
| `stock_quantity` | Number | âŒ | Current stock count |
| `expiry_date` | Date | âŒ | â€” |
| `batch_no` | String | âŒ | Manufacturer batch number |
| `reorder_level` | Number | âŒ | Alert threshold for restocking |
| `discount` | Number | âŒ | Percentage discount (0â€“100), default: 0 |
| `is_available` | Boolean | â€” | Default: `true`. `false` means soft-deleted |
| `managed_by` | ObjectId â†’ Staff | âŒ | Last admin who updated this record |

---

### 5.11 DoctorOrder

**Collection:** `doctororders`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `order_id` | Number | âœ… | Auto-incremented |
| `encounter_id` | ObjectId â†’ Encounter | âœ… | â€” |
| `doctor_id` | ObjectId â†’ Staff | âœ… | â€” |
| `order_type` | String | âŒ | Type of order (e.g., `"LAB"`, `"IMAGING"`) |
| `priority` | String | âŒ | `"ROUTINE"`, `"URGENT"`, `"STAT"` |
| `status` | String | â€” | `"PENDING"` / `"IN_PROGRESS"` / `"COMPLETED"` / `"CANCELLED"` |
| `created_at` | Date | â€” | Default: now |

---

### 5.12 LabOrder

**Collection:** `laborders`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `lab_order_id` | Number | âœ… | Auto-incremented |
| `order_id` | ObjectId â†’ DoctorOrder | âŒ | Parent doctor order |
| `test_id` | Number | âŒ | LabTest `lab_test_id` |
| `encounter_id` | ObjectId â†’ Encounter | âŒ | â€” |
| `patient_id` | ObjectId â†’ Patient | âŒ | Denormalized |
| `doctor_id` | ObjectId â†’ Staff | âŒ | Ordering doctor |
| `prescription_id` | ObjectId â†’ Prescription | âŒ | Source prescription |
| `tests` | Mixed[] | âŒ | Array of test detail objects |
| `notes` | String | âŒ | Clinical notes for lab |
| `status` | String | â€” | `"PENDING"` / `"SAMPLE_COLLECTED"` / `"IN_PROGRESS"` / `"COMPLETED"` / `"CANCELLED"` |
| `sample_collected_at` | Date | âŒ | Timestamp when sample was collected |
| `report_pdf_url` | String | âŒ | S3 URL of the generated lab report PDF |

---

### 5.13 LabResult

**Collection:** `labresults`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `lab_result_id` | Number | âœ… | Auto-incremented |
| `lab_order_id` | ObjectId â†’ LabOrder | âœ… | One-to-one with LabOrder |
| `result_value` | String | âŒ | The result (e.g., `"12.5 g/dL"`) |
| `unit` | String | âŒ | Unit of measurement |
| `reference_range` | String | âŒ | Normal range (e.g., `"11.5â€“16.5 g/dL"`) |
| `abnormal_flag` | String | âŒ | `"H"` (high), `"L"` (low), `"C"` (critical) |
| `verified_by` | ObjectId â†’ Staff | âŒ | Lab tech who verified the result |
| `verified_at` | Date | âŒ | Verification timestamp |

---

### 5.14 LabTest

**Collection:** `labtests`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `lab_test_id` | Number | âœ… | Auto-incremented |
| `name` | String | âœ… | Test name (unique), e.g., `"Complete Blood Count"` |
| `description` | String | âŒ | â€” |
| `base_rate` | Decimal â†’ Number | âŒ | Base price in INR |
| `discount` | Number | âŒ | Percentage discount (0â€“100) |
| `is_available` | Boolean | â€” | Default: `true` |
| `availability_slots` | String[] | âŒ | Time slots when test is available |
| `updated_by` | ObjectId â†’ Staff | âŒ | Last admin who updated |

---

### 5.15 Bill

**Collection:** `bills`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `bill_id` | Number | âœ… | Auto-incremented |
| `encounter_id` | ObjectId â†’ Encounter | âœ… | â€” |
| `patient_id` | ObjectId â†’ Patient | âŒ | Denormalized |
| `total_amount` | Decimal â†’ Number | âŒ | Sum of all BillItems |
| `discount` | Decimal â†’ Number | âŒ | Total discount applied |
| `tax` | Decimal â†’ Number | âŒ | Tax amount |
| `net_amount` | Decimal â†’ Number | âŒ | `total_amount - discount + tax` |
| `paid_amount` | Decimal â†’ Number | â€” | Default: 0 |
| `notes` | String | âŒ | â€” |
| `status` | String | â€” | `"DRAFT"` / `"PENDING"` / `"PAID"` / `"PARTIALLY_PAID"` / `"CANCELLED"` |

---

### 5.16 BillItem

**Collection:** `billitems`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `bill_item_id` | Number | âœ… | Auto-incremented |
| `bill_id` | ObjectId â†’ Bill | âœ… | â€” |
| `item_type` | String | âŒ | `"LAB"` / `"CONSULTATION"` / `"BED"` / `"PROCEDURE"` / `"OTHER"` |
| `reference_id` | Number | âŒ | ID of the referenced entity |
| `description` | String | âŒ | Human-readable line item description |
| `quantity` | Number | âŒ | Quantity (min: 1) |
| `unit_price` | Decimal â†’ Number | âŒ | Price per unit |
| `amount` | Decimal â†’ Number | âŒ | `quantity * unit_price` |

---

### 5.17 Payment

**Collection:** `payments`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `payment_id` | Number | âœ… | Auto-incremented |
| `bill_id` | ObjectId â†’ Bill | âœ… | â€” |
| `amount` | Decimal â†’ Number | âŒ | Amount paid |
| `payment_mode` | String | âŒ | `"CASH"` / `"CARD"` / `"UPI"` / `"INSURANCE"` / `"ONLINE"` |
| `transaction_ref` | String | âŒ | Reference number for non-cash payments |
| `received_by` | ObjectId â†’ Staff | âŒ | Reception staff who collected payment |
| `payment_date` | Date | âŒ | â€” |
| `paid_at` | Date | â€” | Default: now |

---

### 5.18 InsurancePolicy

**Collection:** `insurancepolicies`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `policy_id` | Number | âœ… | Auto-incremented |
| `patient_id` | ObjectId â†’ Patient | âœ… | â€” |
| `provider_name` | String | âŒ | Insurance company name |
| `policy_number` | String | âŒ | Policy number |
| `coverage_percent` | Number | âŒ | Coverage percentage (0â€“100) |
| `valid_from` | Date | âŒ | Policy validity start |
| `valid_to` | Date | âŒ | Policy validity end |

---

### 5.19 InsuranceClaim

**Collection:** `insuranceclaims`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `claim_id` | Number | âœ… | Auto-incremented |
| `bill_id` | ObjectId â†’ Bill | âœ… | â€” |
| `policy_id` | ObjectId â†’ InsurancePolicy | âœ… | â€” |
| `claimed_amount` | Decimal â†’ Number | âŒ | Amount claimed from insurer |
| `approved_amount` | Decimal â†’ Number | âŒ | Amount approved by insurer |
| `status` | String | âŒ | Claim processing status |

---

### 5.20 Ward

**Collection:** `wards`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `ward_id` | Number | âœ… | Auto-incremented |
| `name` | String | âœ… | Ward name |
| `type` | String | âŒ | e.g., `"general"`, `"icu"`, `"maternity"` |
| `department_id` | ObjectId â†’ Department | âœ… | â€” |

---

### 5.21 Room

**Collection:** `rooms`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `room_id` | Number | âœ… | Auto-incremented |
| `ward_id` | ObjectId â†’ Ward | âœ… | â€” |
| `room_number` | String | âœ… | e.g., `"301"` |
| `type` | String | âŒ | `"private"`, `"shared"`, `"isolation"` |

---

### 5.22 Bed

**Collection:** `beds`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `bed_id` | Number | âœ… | Auto-incremented |
| `room_id` | ObjectId â†’ Room | âœ… | â€” |
| `bed_number` | String | âœ… | e.g., `"301-A"` |
| `status` | String | â€” | `"AVAILABLE"` / `"OCCUPIED"` / `"MAINTENANCE"` / `"RESERVED"` |

---

### 5.23 MedicineSchedule

**Collection:** `medicineschedules`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `patient_id` | ObjectId â†’ Patient | âœ… | â€” |
| `prescription_id` | ObjectId â†’ Prescription | âœ… | â€” |
| `drug_id` | ObjectId â†’ Drug | âœ… | â€” |
| `medicine_name` | String | âœ… | Display name for the medicine |
| `dose` | String | âŒ | e.g., `"500mg"` |
| `frequency` | String | âŒ | e.g., `"Twice daily"` |
| `scheduled_times` | String[] | â€” | Array of `"HH:MM"` strings, e.g., `["08:00","20:00"]` |
| `daily_status` | Map<date, Map<time, status>> | â€” | Nested map: `{ "2025-03-20": { "08:00": "TAKEN" } }` |
| `is_active` | Boolean | â€” | Default: `true` |
| `end_date` | Date | âŒ | When the course ends |

> `daily_status` values: `"TAKEN"`, `"MISSED"`, `"PENDING"`

---

### 5.24 PinnedPatient

**Collection:** `pinnedpatients`

Allows doctors to pin patients for quick access (e.g., complex/recurring cases).

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `doctor_id` | ObjectId â†’ Staff | âœ… | â€” |
| `patient_id` | ObjectId â†’ Patient | âœ… | â€” |
| `note` | String | âŒ | Why this patient is pinned |
| `pinned_at` | Date | â€” | Default: now |

> Compound unique index on `(doctor_id, patient_id)` â€” a doctor cannot pin the same patient twice.

---

### 5.25 ProgressNote

**Collection:** `progressnotes`

IPD clinical progress notes written by doctors and nurses during a patient's stay.

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `note_id` | Number | âœ… | Auto-incremented |
| `encounter_id` | ObjectId â†’ Encounter | âœ… | â€” |
| `author_staff_id` | ObjectId â†’ Staff | âœ… | Doctor or nurse who wrote it |
| `note_type` | String | âŒ | e.g., `"SOAP"`, `"NURSING"`, `"PHYSICIAN"` |
| `note_text` | String | âœ… | The note content |
| `created_at` | Date | â€” | Default: now |

---

### 5.26 DischargeSummary

**Collection:** `dischargesummaries`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `_id` | ObjectId | â€” | â€” |
| `discharge_id` | Number | âœ… | Auto-incremented |
| `encounter_id` | ObjectId â†’ Encounter | âœ… | â€” |
| `summary_text` | String | âŒ | Summary of the hospital stay |
| `follow_up_instructions` | String | âŒ | Post-discharge care instructions |
| `discharged_by` | ObjectId â†’ Staff | âŒ | Doctor who signed discharge |
| `discharge_datetime` | Date | âŒ | â€” |

---

### 5.27 Settings

**Collection:** `settings`

Single document (singleton) â€” only one settings record exists.

| Field | Type | Notes |
|-------|------|-------|
| `hospital_name` | String | â€” |
| `hospital_address` | String | â€” |
| `hospital_phone` | String | â€” |
| `hospital_email` | String | â€” |
| `hospital_logo_url` | String | S3 URL of hospital logo |
| `consultation_fee` | Decimal â†’ Number | Default consultation fee in INR |
| `followup_fee` | Decimal â†’ Number | Default follow-up fee in INR |
| `currency` | String | Default: `"INR"` |

---

### 5.28 Counter

**Collection:** `counters`

Internal sequence counter used to auto-increment human-readable IDs.

| Field | Type | Notes |
|-------|------|-------|
| `_id` | String | Counter name (e.g., `"patient_id"`, `"bill_id"`) |
| `seq` | Number | Current sequence value |

> **Note:** Counters are managed entirely by the backend. Frontend never interacts with this collection.

---

## Section 6: Role-Based Access Control (RBAC) Matrix

This table summarizes which roles can access each endpoint group. âœ… = allowed, âŒ = denied, _(own)_ = allowed only for own data.

| Endpoint Group | `patient` | `doctor` | `reception` | `lab` | `nurse` | `hospital_admin` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Auth** (register, login, OTP, MPIN) | âœ… | âœ… | âœ… | âœ… | âœ… | âœ… |
| `GET /patients/me` | âœ… | âŒ | âŒ | âŒ | âŒ | âŒ |
| `PATCH /patients/me` | âœ… | âŒ | âŒ | âŒ | âŒ | âŒ |
| `GET /patients` (all patients) | âŒ | âœ… | âœ… | âŒ | âœ… | âœ… |
| `GET /patients/:id` | âŒ | âœ… | âœ… | âŒ | âœ… | âœ… |
| `GET /staff/me` | âŒ | âœ… | âœ… | âœ… | âœ… | âœ… |
| `GET /staff/doctors` | âœ… | âœ… | âœ… | âœ… | âœ… | âœ… |
| `GET /staff/all` | âŒ | âŒ | âœ… | âŒ | âŒ | âœ… |
| `GET /departments` | âœ… | âœ… | âœ… | âœ… | âœ… | âœ… |
| **Appointments** (create/update) | âŒ | âœ… | âœ… | âŒ | âŒ | âœ… |
| **Encounters** (create) | âŒ | âœ… | âœ… | âŒ | âŒ | âœ… |
| **Encounters** (read) | âŒ | âœ… | âœ… | âœ… | âœ… | âœ… |
| **Encounters** (discharge) | âŒ | âœ… | âŒ | âŒ | âŒ | âœ… |
| **Vitals** (record) | âŒ | âœ… | âŒ | âŒ | âœ… | âœ… |
| **Vitals** (read) | âŒ | âœ… | âœ… | âœ… | âœ… | âœ… |
| **Diagnoses** (create) | âŒ | âœ… | âŒ | âŒ | âŒ | âŒ |
| **Diagnoses** (read) | âŒ | âœ… | âœ… | âŒ | âœ… | âœ… |
| **Prescriptions** (create/edit) | âŒ | âœ… | âŒ | âŒ | âŒ | âŒ |
| **Prescriptions** (read) | âœ… | âœ… | âœ… | âœ… | âœ… | âœ… |
| **Lab** (order tests) | âŒ | âœ… | âŒ | âŒ | âŒ | âŒ |
| **Lab** (collect sample / enter results) | âŒ | âŒ | âŒ | âœ… | âŒ | âŒ |
| **Lab** (read orders/results) | âŒ | âœ… | âœ… | âœ… | âŒ | âœ… |
| **Billing** (create bill, add items) | âŒ | âœ… | âœ… | âŒ | âŒ | âœ… |
| **Billing** (record payment) | âŒ | âŒ | âœ… | âŒ | âŒ | âœ… |
| **Billing** (read bills/payments) | âœ… | âœ… | âœ… | âœ… | âœ… | âœ… |
| **Notifications** (register device, schedules) | âœ… | âŒ | âŒ | âŒ | âŒ | âŒ |
| `GET /stats/reception` | âŒ | âŒ | âœ… | âŒ | âŒ | âœ… |
| `GET /stats/doctor/:id` | âŒ | âœ… _(own)_ | âŒ | âŒ | âŒ | âœ… |
| `GET /stats/lab` | âŒ | âŒ | âŒ | âœ… | âŒ | âœ… |
| **Admin** (all endpoints) | âŒ | âŒ | âŒ | âŒ | âŒ | âœ… |

> **Note:** The `hospital_admin` role has read/write access to virtually all endpoints. Always check the specific endpoint documentation for the exact role list.

---

## Section 7: Frontend Integration Flows

This section shows end-to-end flows for the most common use cases. These are the recommended sequences of API calls for each workflow.

---

### 7.1 Patient Login Flow (Mobile App)

```
1. POST /auth/login
   Body: { identifier: "9876543210", mpin: "1234" }
   â†’ Returns: { access_token, refresh_token }

2. Store tokens securely (AsyncStorage / SecureStore)

3. On every API call: Authorization: Bearer <access_token>

4. When access_token expires (401 response):
   POST /auth/refresh  â†’  Body: { refresh_token }
   â†’ Returns: new { access_token, refresh_token }
   â†’ Update stored tokens

5. POST /notifications/register-device
   Body: { fcm_token: "<firebase_token>" }
   â†’ Done on every app launch
```

---

### 7.2 Staff Login Flow (Web App)

```
1. POST /auth/login
   Body: { identifier: "dr.arjun@medivault.app", mpin: "5678" }
   â†’ Returns: { access_token, refresh_token }

2. Store in httpOnly cookie or memory (do NOT use localStorage)

3. GET /staff/me  â†’  Determine role and load appropriate dashboard

4. On token expiry: POST /auth/refresh (same as patient flow)
```

---

### 7.3 OPD Patient Visit Flow (Reception â†’ Doctor)

```
Reception:
1. GET /patients?search=<name_or_mrn>   â† Find patient
2. POST /encounters
   Body: { patient_id, encounter_type: "OPD", primary_doctor_id, department_id }
   â†’ Returns: encounter._id (save this as current_encounter_id)

Doctor (after patient enters room):
3. POST /vitals
   Body: { encounter_id, temperature, pulse, bp_systolic, bp_diastolic, spo2 }

4. POST /diagnoses
   Body: { encounter_id, icd_code, description, diagnosis_type: "PRIMARY" }

5. POST /prescriptions  (creates prescription header)
   Body: { encounter_id }
   â†’ Returns: prescription._id

6. POST /prescriptions/:id/items  (for each drug)
   Body: { drug_id, dose, frequency, duration, route, instructions }

7. GET /prescriptions/:id/pdf  (generate and share PDF)

8. PATCH /encounters/:id  (update status or notes if needed)
```

---

### 7.4 Lab Test Order & Result Flow (Doctor â†’ Lab)

```
Doctor:
1. POST /lab/orders
   Body: { encounter_id, prescription_id, tests: [{ test_id, test_name }], notes }
   â†’ Returns: lab_order._id

Lab Technician:
2. GET /lab/orders?status=PENDING   â† See pending orders

3. PATCH /lab/orders/:id/status
   Body: { status: "SAMPLE_COLLECTED" }

4. POST /lab/results/:orderId
   Body: { result_value, unit, reference_range, abnormal_flag }

5. GET /lab/orders/:id/report   â† Generate PDF report

Doctor Review:
6. GET /lab/orders/prescription/:prescriptionId   â† Review results for a prescription
7. POST /lab/orders/:id/flag   â† Flag for follow-up if abnormal
8. POST /lab/orders/:id/review  â† Mark as reviewed
```

---

### 7.5 IPD Admission & Discharge Flow

```
Reception/Doctor:
1. POST /encounters
   Body: { patient_id, encounter_type: "IPD", primary_doctor_id, admit_datetime, bed_id }
   â†’ Bed status auto-set to OCCUPIED

During Stay:
2. POST /vitals  (repeat as needed for chart monitoring)
3. POST /diagnoses
4. POST /prescriptions + items
5. POST /lab/orders
6. (ProgressNotes via direct DB â€” no API endpoint currently)

Discharge:
7. PATCH /encounters/:id/discharge
   Body: { discharge_datetime, discharge_summary, follow_up_instructions }
   â†’ Encounter status â†’ DISCHARGED
   â†’ Bed status auto-set to AVAILABLE

Billing:
8. POST /billing/bills   Body: { encounter_id, patient_id }
9. POST /billing/bills/:id/items  (add consultation, bed, lab items)
10. POST /billing/payments  Body: { bill_id, amount, payment_mode }
```

---

### 7.6 Patient Medicine Reminder Flow (Mobile App)

```
1. GET /notifications/schedule/today
   â†’ Returns today's medicines with scheduled_times and daily_status

2. Display dose cards:
   - PENDING  â†’ "Mark as Taken" button visible
   - TAKEN    â†’ Green checkmark, no button
   - MISSED   â†’ Red indicator

3. On "Mark as Taken" tap:
   POST /notifications/medicine/mark-taken
   Body: { schedule_id, scheduled_time: "08:00", date: "2025-03-20" }
   â†’ Update UI optimistically
```

---

### 7.7 Admin Dashboard Flow

```
1. GET /admin/overview
   â†’ Load all summary cards (patients, staff, beds, appointments, billing)

2. GET /stats/reception    â† Today's counters (cached 60s)

3. GET /admin/staff?page=1&limit=20  â† Staff list
   POST /admin/staff              â† Add new staff
   PATCH /admin/staff/:id         â† Edit staff
   PATCH /admin/staff/:id/deactivate  â† Deactivate

4. GET /admin/drugs?search=<name>  â† Drug catalog
   POST /admin/drugs              â† Add drug
   PATCH /admin/drugs/:id         â† Update stock/price

5. GET /admin/settings
   PATCH /admin/settings  â† Update hospital config
```

---

## Section 8: Error Handling Guide

### 8.1 Standard Error Envelope

All errors follow the same response structure:

```json
{
  "success": false,
  "message": "Human-readable error message",
  "errors": [ "Optional array of validation errors" ]
}
```

### 8.2 Common HTTP Status Codes

| Status | Meaning | When You'll See It |
|--------|---------|-------------------|
| `200` | OK | Successful GET, PATCH |
| `201` | Created | Successful POST (new resource created) |
| `400` | Bad Request | Missing required fields, validation failure |
| `401` | Unauthorized | Missing, expired, or invalid token |
| `403` | Forbidden | Valid token but insufficient role |
| `404` | Not Found | Resource doesn't exist (or was soft-deleted) |
| `409` | Conflict | Duplicate resource (e.g., duplicate email, double-pin) |
| `422` | Unprocessable | Business logic violation (e.g., editing locked prescription) |
| `429` | Too Many Requests | Rate limit exceeded |
| `500` | Server Error | Unexpected backend error |

### 8.3 Authentication Errors (401 vs 403)

| Error | `401 Unauthorized` | `403 Forbidden` |
|-------|-------------------|----------------|
| Cause | No token / expired token / invalid token / token revoked | Valid token, but role is not allowed |
| Action | Refresh token or redirect to login | Show "Access Denied" â€” do not retry |
| Message examples | `"Access token required"`, `"Token expired"`, `"Token has been revoked"` | `"Forbidden"`, `"Insufficient permissions"` |

### 8.4 Token Refresh Flow

When you receive a `401` with `"Token expired"`:

```javascript
// Pseudocode
async function refreshAndRetry(originalRequest) {
  const { data } = await axios.post('/auth/refresh', {
    refresh_token: getStoredRefreshToken()
  });
  storeTokens(data.access_token, data.refresh_token);
  return axios(originalRequest); // retry with new token
}
```

If the refresh also returns `401`, the session has fully expired â€” redirect to login.

### 8.5 Rate Limiting (429)

The API applies rate limiting per IP address:

- **Auth endpoints** (`/auth/*`): 10 requests per 15 minutes
- **OTP requests**: 5 per 10 minutes per identifier
- **All other endpoints**: 100 requests per minute

When rate-limited, the response includes:

```json
{
  "success": false,
  "message": "Too many requests, please try again later."
}
```

Response headers:
- `X-RateLimit-Limit`: Maximum allowed requests
- `X-RateLimit-Remaining`: Requests remaining in the current window
- `Retry-After`: Seconds until the rate limit resets

### 8.6 Validation Errors (400)

Field validation failures return an array of errors:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    "phone must be a valid 10-digit number",
    "dob is required"
  ]
}
```

### 8.7 404 vs Soft Delete

- A `404` means the document does not exist in the database **or** was not found with the given criteria
- Soft-deleted resources (staff with `status: inactive`, drugs with `is_available: false`) are **not deleted** â€” they remain accessible but may not appear in filtered list endpoints
- Permanently removed routes (see Section 9) return `404` â€” these endpoints no longer exist

---

## Section 9: Removed and Deprecated Routes

The following routes have been permanently removed from the API. Do NOT implement any frontend integration for these. They will return `404` if called.

| Route | Previously Used For | Removed Reason |
|-------|---------------------|---------------|
| `POST /appointments` | Creating appointments manually | Replaced by HMS webhook sync (`POST /appointments/ingest` â€” backend-only) |
| `GET /slots/*` | Fetching doctor availability/slots | Feature moved to external HMS |
| `POST /slots/*` | Booking slots | Feature moved to external HMS |
| `GET /shop/*` | Pharmacy shop routes | Pharmacy module removed entirely |
| `POST /shop/*` | Placing pharmacy orders | Pharmacy module removed entirely |
| `GET /stats/shop` | Pharmacy sales stats | Pharmacy module removed entirely |
| `POST /billing/bills/:id/items` with `item_type: "PHARMACY"` | Pharmacy billing | `PHARMACY` item type no longer valid |

### Important: Appointment Creation

Appointments are now **exclusively managed by the external HMS** via the webhook endpoint `POST /appointments/ingest`. This endpoint:
- Is protected by `X-HMS-Webhook-Secret` header
- Is backend-to-backend only â€” **never call this from the frontend**
- Creates or updates appointments via an upsert on `hms_appointment_ref`

The frontend should **display** appointments (via `GET /appointments/*`) but **never create them directly**.

---

## Section 10: Development Notes

This section documents important differences between the development/staging environment and a production deployment. The frontend team should be aware of these when building and testing.

### 10.1 OTP Behaviour

- In **development**, OTPs are **printed to the server console** â€” they are NOT sent via SMS or email
- Check the Render.com log stream for the OTP when testing
- OTPs expire in **10 minutes** and are single-use
- Dev OTP: Check `logs/` directory or Render console output

### 10.2 File Storage (S3)

- In **development**, the `s3.js` utility returns **fake mock URLs** instead of uploading to S3
- Prescription PDF URLs (`pdf_url`) and lab report URLs (`report_pdf_url`) will be placeholder strings
- Do not attempt to render these URLs as actual documents in development
- In production, these will be real pre-signed S3 URLs valid for 1 hour

### 10.3 Push Notifications (Firebase)

- In **development**, FCM push notifications are **mocked** â€” the `firebase.js` utility logs the notification payload to console instead of sending
- Device token registration (`POST /notifications/register-device`) still works â€” tokens are stored
- No actual push notifications will be delivered in development

### 10.4 Email

- In **development**, the email utility (`email.js`) logs email content to console rather than sending via SMTP
- This affects: OTP emails, appointment confirmation emails, lab report emails

### 10.5 PDF Generation

- PDFs are generated using `pdf.js` (Puppeteer-based) on the server
- In development, PDF rendering may be slower (cold start on Render.com)
- Generated PDFs are base64-encoded and uploaded to S3 (or mocked in dev)
- Prescription HTML template is at `src/templates/prescription.html`

### 10.6 Redis Requirement

- Redis is **required** for the backend to function â€” it is used for:
  - JWT blacklisting (logout)
  - OTP storage (10-minute TTL)
  - Stats caching (60-second TTL)
  - BullMQ job queues (medicine escalation, lab notifications)
- In development, Redis is hosted at the URL in `.env` (`REDIS_URL`)
- If Redis is unavailable, login/logout and OTP flows will fail with 500 errors

### 10.7 Background Jobs (BullMQ)

The following background jobs run automatically â€” no frontend interaction needed:

| Job | Trigger | What it Does |
|-----|---------|-------------|
| Medicine Escalation | Every 15 minutes | Sends escalation notifications for missed doses |
| Lab Result Notification | On lab result upload | Notifies doctor of new lab results |
| Prescription Lock | Daily at midnight | Locks prescriptions past their edit window |
| Appointment Reminders | Hourly | Sends push/email reminders for upcoming appointments |

### 10.8 Environment Variables Required

For local development, ensure `.env` contains:

```
MONGODB_URI=
REDIS_URL=
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_OTP_SECRET=
HMS_WEBHOOK_SECRET=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_S3_BUCKET=
FIREBASE_SERVICE_ACCOUNT=
```

### 10.9 Deployment

- **Backend URL:** `https://medivault-backend-0xjf.onrender.com`
- **Platform:** Render.com (Node.js 20 LTS)
- **Process Manager:** PM2 with `ecosystem.config.js`
- **Cold Start Warning:** Render free tier spins down after 15 minutes of inactivity â€” first request may take 30â€“60 seconds

### 10.10 CORS

The backend currently allows requests from all origins (`*`) in development. In production, CORS will be restricted to the known frontend domains. If you encounter CORS issues:
1. Check the `Origin` header is being sent
2. Ensure you are not using a `file://` origin
3. Contact the backend team to whitelist your development URL

---

*End of MediVault API Reference â€” v1.0*

*Last updated: 2025*

*For questions or corrections, contact the backend team.*
