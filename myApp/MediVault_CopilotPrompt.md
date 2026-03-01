# MediVault HMS — Frontend–Backend Integration Prompt
### For Claude Opus in GitHub Copilot

---

## YOUR MISSION

You are working on **MediVault**, a production-grade Hospital Management System. A React web frontend has already been built with all UI screens and components in place — but it currently uses **mock/static data**. Your task is twofold:

1. **First**, read and fully understand the entire existing frontend codebase — its structure, components, state management, routing, and the role-specific UI flows that are already built.
2. **Then**, systematically replace all mock data with **real live API calls** to the deployed MediVault backend, while keeping the complete visual theme, design system, and UX exactly as-is.

Do not redesign, retheme, or restructure the UI unless a screen is **structurally broken** by a mismatch between what the UI expects and what the backend actually returns. In such cases, make the minimum surgical change needed to align with the backend response shape, while preserving the visual design entirely.

---

## BACKEND

**Base URL (Production):** `https://medivault-backend-0xjf.onrender.com/api/v1`

All endpoints use this prefix. The API is a pure JSON REST API — no HTML, no form-data. Every request must include:
```
Content-Type: application/json
Authorization: Bearer <access_token>   (for all protected endpoints)
```

> ⚠️ **Cold Start Warning:** The backend is hosted on Render.com free tier. The first request after inactivity may take 30–60 seconds. Handle this gracefully with a loading state — do not treat a delayed response as an error.

---

## WHAT IS MEDIVAULT?

MediVault is a hospital chain management system that digitises every workflow inside a hospital:

- **Reception staff** manage patient check-in and the appointment board (appointments come from an external HMS via webhook — the frontend **never creates appointments**, only reads and updates their status)
- **Doctors** open clinical encounters, record vitals, write diagnoses, create prescriptions, and order lab tests
- **Lab staff** process lab orders, collect samples, upload results, and flag abnormal values
- **Hospital Admins** manage staff, departments, wards, rooms, beds, drug catalog, and system settings
- **Patients** (mobile app — not part of this frontend) view their own records

The **web frontend** serves four roles: `reception`, `doctor`, `lab`, and `hospital_admin`. The patient-facing mobile app is a separate project — do not implement patient-only endpoints on the web frontend unless a staff role also has access.

> **SCOPE NOTE:** Do **NOT** implement the RAG medical chatbot or the Diet Planning AI bot. Those are separate microservices and are excluded from this integration task.

---

## AUTHENTICATION SYSTEM

### Token System
MediVault uses a **dual-token JWT system**:

| Token | Expiry | Purpose |
|---|---|---|
| `access_token` | 15 minutes | Sent with every protected request as `Authorization: Bearer <token>` |
| `refresh_token` | 30 days | Used only to get a new access token |
| `otp_token` | 10 minutes | Only used to set/reset MPIN (not for regular auth) |

**Token Storage for Web:**
- `access_token` → store in memory (JS variable / React state / Zustand store), **NOT** localStorage
- `refresh_token` → store in `sessionStorage` or an httpOnly cookie

### MPIN System
MediVault uses a **numeric MPIN** (4–6 digits) instead of a password. Staff MPINs are set by the hospital admin. `mpin_hash` is **never returned** in any API response — never try to read or display it.

### Login Flow (Staff — Web App)
```
1. POST /auth/login
   Body: { identifier: "email_or_phone", mpin: "1234" }
   → Returns: { access_token, refresh_token, user: { role, ... } }

2. Store tokens (memory + sessionStorage)

3. GET /staff/me  → Load staff profile, determine role, route to correct dashboard

4. On every API call: Authorization: Bearer <access_token>
```

### Token Refresh (CRITICAL — Implement as Axios Interceptor)
Access tokens expire every 15 minutes. Set up a response interceptor that auto-refreshes:

```javascript
axiosInstance.interceptors.response.use(
  response => response,
  async error => {
    if (error.response?.status === 401 && !error.config._retry) {
      error.config._retry = true;
      try {
        const refreshToken = sessionStorage.getItem('refresh_token');
        const { data } = await axios.post(
          'https://medivault-backend-0xjf.onrender.com/api/v1/auth/refresh',
          { refresh_token: refreshToken }
        );
        // Store new tokens
        setAccessTokenInMemory(data.data.access_token);
        sessionStorage.setItem('refresh_token', data.data.refresh_token);
        // Retry original request with new token
        error.config.headers.Authorization = `Bearer ${data.data.access_token}`;
        return axiosInstance(error.config);
      } catch (refreshError) {
        // Refresh token also expired → force logout → redirect to login
        clearAllTokens();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);
```

### Logout
```
POST /auth/logout
Body: { refresh_token: "<stored_refresh_token>" }
Headers: Authorization: Bearer <access_token>
→ Both tokens are blacklisted in Redis. Always call this before clearing storage.
```

---

## ROLES & ROLE-BASED ACCESS

Every authenticated staff member has exactly one role embedded in their JWT. After login, call `GET /staff/me` to get the role and route the user to the correct dashboard.

| Role | Dashboard | Primary Responsibilities |
|---|---|---|
| `reception` | Reception Dashboard | Appointment board, patient check-in, billing, patient search |
| `doctor` | Doctor Dashboard | Encounters, vitals, diagnoses, prescriptions, lab orders |
| `lab` | Lab Dashboard | Lab order queue, sample collection, result upload, test catalog |
| `hospital_admin` | Admin Dashboard | Staff CRUD, departments, wards/rooms/beds, drug catalog, settings |

**RBAC Summary (what each role can do on the web):**

| Feature | reception | doctor | lab | hospital_admin |
|---|:---:|:---:|:---:|:---:|
| View all patients | ✅ | ✅ | ❌ | ✅ |
| View patient by ID | ✅ | ✅ | ❌ | ✅ |
| View/update appointment status | ✅ | ✅ (own only) | ❌ | ✅ |
| Create encounters | ✅ | ✅ | ❌ | ✅ |
| Discharge encounters | ❌ | ✅ | ❌ | ✅ |
| Record vitals | ❌ | ✅ | ❌ | ✅ |
| Create diagnoses | ❌ | ✅ | ❌ | ❌ |
| Create prescriptions | ❌ | ✅ | ❌ | ❌ |
| Order lab tests | ❌ | ✅ | ❌ | ❌ |
| Manage lab orders/results | ❌ | ❌ | ✅ | ❌ |
| Create bills, add items | ✅ | ✅ | ❌ | ✅ |
| Record payments | ✅ | ❌ | ❌ | ✅ |
| Admin: staff CRUD | ❌ | ❌ | ❌ | ✅ |
| Admin: drugs CRUD | ❌ | ❌ | ❌ | ✅ |
| Admin: departments/wards/beds | ❌ | ❌ | ❌ | ✅ |
| Stats (reception) | ✅ | ❌ | ❌ | ✅ |
| Stats (doctor) | ❌ | ✅ (own) | ❌ | ✅ |
| Stats (lab) | ❌ | ❌ | ✅ | ✅ |

---

## GLOBAL API CONVENTIONS

### Response Envelope
All responses — success and error — use this wrapper:

```json
// Success (single resource)
{ "success": true, "message": "...", "data": { ... } }

// Success (paginated list)
{ "success": true, "data": [ ... ], "meta": { "total": 142, "page": 1, "limit": 20, "totalPages": 8 } }

// Error
{ "success": false, "message": "Human-readable message", "errors": ["Optional validation array"] }
```

Always check `response.data.success` before accessing `response.data.data`.

### Pagination
List endpoints support: `?page=1&limit=20` (default limit 20, max 100).
Response includes a `meta` object with `total`, `page`, `limit`, `totalPages`.
Implement pagination controls wherever lists appear.

### Date Format
All dates are **ISO 8601 UTC**: `"2025-03-20T10:00:00.000Z"`. Display them in local time formatted for the user.

### ID Formats
- MongoDB ObjectId: 24-character hex string — used in URL path params (`:id`)
- Auto-increment integers: `patient_id`, `staff_id`, `encounter_id`, etc. — display these as human-readable IDs

### Fields Never Returned
`mpin_hash`, `fcm_tokens`, `__v`, `password` — never appear in any response. Do not try to display them.

### Soft Deletes
- Drugs: `is_available: false` (set via DELETE endpoint, but record remains)
- Staff: `status: "inactive"` (set via deactivate endpoint)
- Soft-deleted records are excluded from normal list queries

### HTTP Status Codes Reference
| Code | Meaning | Frontend Action |
|---|---|---|
| `200` | Success | Use `data` field |
| `201` | Created | Use `data` field, show success toast |
| `400` | Validation failed | Show `errors` array to user |
| `401` | Token expired/invalid | Auto-refresh token or redirect to login |
| `403` | Wrong role | Show "Access denied" — do not retry |
| `404` | Not found | Show empty state |
| `409` | Conflict/duplicate | Show specific error message |
| `422` | Business logic violation | Show backend's `message` to user |
| `429` | Rate limited | Show retry-after notice |
| `500` | Server error | Show generic error, log to console |

---

## COMPLETE API ENDPOINT REFERENCE

### AUTH ENDPOINTS

#### `POST /auth/register` — Public
Patient self-registration (mobile only — but implement if web has a patient registration screen).
```json
// Request
{
  "first_name": "Priya", "last_name": "Sharma",
  "email": "priya@gmail.com", "phone": "9876543210",
  "dob": "1992-07-14", "gender": "female", "blood_group": "B+",
  "city": "Mumbai", "state": "Maharashtra", "pincode": "400001"
}
// Response 201
{ "success": true, "data": { "patient_id": 1042, "email": "priya@gmail.com" } }
```
> In dev, OTP is printed to the Render.com server console log — not sent via email/SMS.

#### `POST /auth/verify-otp` — Public
```json
// Request
{ "email": "priya@gmail.com", "otp": "483920" }
// Response 200
{ "success": true, "data": { "otp_token": "eyJ..." } }
```
Store `otp_token` in component state only (NOT sessionStorage). Valid 10 minutes.

#### `POST /auth/set-mpin` — Requires `otp_token` as Bearer
```json
// Request (Header: Authorization: Bearer <otp_token>)
{ "mpin": "2847", "confirm_mpin": "2847" }
// Response 200
{ "success": true, "data": { "access_token": "...", "refresh_token": "..." } }
```

#### `POST /auth/login` — Public
```json
// Request
{ "identifier": "dr.arjun@medivault.app", "mpin": "5678" }
// Response 200
{ "success": true, "data": { "access_token": "eyJ...", "refresh_token": "eyJ...", "user": { "role": "doctor", ... } } }
```

#### `POST /auth/refresh` — Public (uses refresh token)
```json
// Request
{ "refresh_token": "eyJ..." }
// Response 200
{ "success": true, "data": { "access_token": "new_token", "refresh_token": "new_refresh_token" } }
```

#### `POST /auth/forgot-mpin` — Public
```json
// Request
{ "identifier": "email_or_phone" }
// Response 200: sends OTP → then use verify-otp → then reset-mpin
```

#### `POST /auth/reset-mpin` — Requires `otp_token` as Bearer
```json
// Request (Header: Authorization: Bearer <otp_token>)
{ "mpin": "9999", "confirm_mpin": "9999" }
```

#### `POST /auth/logout` — Protected
```json
// Request
{ "refresh_token": "eyJ..." }
// Response 200: tokens blacklisted
```

---

### PATIENTS

#### `GET /patients` — `doctor`, `reception`, `hospital_admin`
List all patients with search and pagination.
```
Query: ?search=<name_or_mrn_or_phone>&page=1&limit=20&status=active
```
```json
// Response 200
{
  "success": true,
  "data": [{
    "_id": "64f3c2a1b5d2e8f1a9c34561",
    "patient_id": 1042,
    "hospital_mrn": "MRN-20250315-01042",
    "first_name": "Priya", "last_name": "Sharma",
    "dob": "1992-07-14T00:00:00.000Z",
    "gender": "female", "blood_group": "B+",
    "phone": "9876543210", "email": "priya@gmail.com",
    "city": "Mumbai", "state": "Maharashtra",
    "status": "active"
  }],
  "meta": { "total": 142, "page": 1, "limit": 20, "totalPages": 8 }
}
```

#### `GET /patients/:id` — `doctor`, `reception`, `hospital_admin`
Full patient profile. `:id` is the MongoDB `_id` (ObjectId string).
```json
// Response 200
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34561",
    "patient_id": 1042, "hospital_mrn": "MRN-20250315-01042",
    "first_name": "Priya", "last_name": "Sharma",
    "dob": "1992-07-14T00:00:00.000Z", "gender": "female", "blood_group": "B+",
    "phone": "9876543210", "email": "priya@gmail.com",
    "address": "Flat 4B, Sea View Apartments",
    "city": "Mumbai", "state": "Maharashtra", "pincode": "400001",
    "emergency_contact_name": "Rajesh Sharma", "emergency_contact_phone": "9812345670",
    "allergens": ["Penicillin"], "status": "active",
    "createdAt": "2025-03-15T09:30:00.000Z"
  }
}
```

#### `GET /patients/me` — `patient` (mobile only — skip on web)
#### `PATCH /patients/me` — `patient` (mobile only — skip on web)

---

### STAFF

#### `GET /staff/me` — Any staff role
Fetch own profile. Call immediately after login to determine role and load the right dashboard.
```json
// Response 200
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34570", "staff_id": 15,
    "name": "Dr. Arjun Mehta", "role": "doctor",
    "department_id": { "_id": "...", "name": "Cardiology" },
    "phone": "9988776655", "email": "dr.arjun@medivault.app",
    "license_no": "MCI-2019-12345", "qualification": "MBBS, MD (Cardiology)",
    "joining_date": "2021-06-01T00:00:00.000Z",
    "digital_signature_url": "https://...s3.amazonaws.com/signatures/staff_15.png",
    "status": "active"
  }
}
```
Note: `department_id` is **populated** (returns department object, not just an ID).

#### `GET /staff/doctors` — Any authenticated user
All active doctors. Optional filter: `?department_id=<objectId>`
```json
// Response 200
{
  "success": true,
  "data": [{
    "_id": "...", "staff_id": 15, "name": "Dr. Arjun Mehta", "role": "doctor",
    "department_id": { "_id": "...", "name": "Cardiology" },
    "qualification": "MBBS, MD (Cardiology)", "status": "active"
  }]
}
```

#### `GET /staff/doctors/:id` — Any authenticated user
Single doctor profile by MongoDB `_id`.

#### `GET /staff/departments/:deptId/doctors` — Any authenticated user
All doctors in a specific department.

#### `GET /staff` — `reception`, `hospital_admin`
All staff with filters: `?role=doctor&department_id=<id>&status=active&page=1&limit=20`
```json
// Response 200 (paginated)
{
  "success": true,
  "data": [{ "_id": "...", "staff_id": 15, "name": "...", "role": "doctor", "department_id": {...}, "phone": "...", "email": "...", "status": "active" }],
  "meta": { "total": 38, "page": 1, "limit": 20, "totalPages": 2 }
}
```

---

### DEPARTMENTS

#### `GET /departments` — Any authenticated user
All departments.
```json
// Response 200
{
  "success": true,
  "data": [{
    "_id": "64f3c2a1b5d2e8f1a9c34580", "department_id": 3,
    "name": "Cardiology", "location": "Block B, Floor 2",
    "head_staff_id": { "_id": "...", "name": "Dr. Arjun Mehta" }
  }]
}
```
Note: `head_staff_id` is populated — may be `null` if no head assigned.

#### `GET /departments/:id` — Any authenticated user
Single department details. `head_staff_id` includes `role` field.

---

### APPOINTMENTS

> ⚠️ **CRITICAL:** Appointments are **read-only** on the frontend. They are created exclusively by an external HMS via a backend webhook. The frontend **NEVER creates appointments**. The removed endpoints `POST /appointments` and `GET /slots/*` return 404 — do not call them.

#### `GET /appointments` — `reception`, `hospital_admin`
All appointments for the appointment board.
```
Query: ?date=2025-03-20&doctor_id=<objectId>&status=CONFIRMED&page=1&limit=20
```
```json
// Response 200 (paginated)
{
  "success": true,
  "data": [{
    "_id": "...", "appointment_id": 892,
    "patient_id": { "_id": "...", "first_name": "Priya", "last_name": "Sharma", "hospital_mrn": "MRN-..." },
    "doctor_id": { "_id": "...", "name": "Dr. Arjun Mehta" },
    "scheduled_datetime": "2025-03-20T10:00:00.000Z", "time_slot": "10:00-10:15",
    "status": "CONFIRMED", "reason": "Chest pain follow-up",
    "hms_appointment_ref": "HMS-APT-20250315-00892"
  }],
  "meta": { "total": 47, "page": 1, "limit": 20, "totalPages": 3 }
}
```

#### `GET /appointments/doctor/:doctorId` — `doctor` (own), `reception`, `hospital_admin`
A specific doctor's appointments.
```
Query: ?date=2025-03-20&status=CONFIRMED&page=1
```

#### `GET /appointments/:id` — Any authenticated user (patients see own only)
Single appointment detail.

#### `PATCH /appointments/:id/status` — `reception`
**Core check-in action.** Setting status to `CONFIRMED` is the prerequisite for a doctor to open an encounter.
```json
// Request
{ "status": "CONFIRMED", "notes": "Patient arrived at 10:05 AM" }
// status values: "SCHEDULED" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW"

// Response 200
{ "success": true, "message": "Appointment status updated.", "data": { "_id": "...", "status": "CONFIRMED" } }
```

---

### ENCOUNTERS

#### `POST /encounters` — `reception`, `doctor`, `hospital_admin`
Opens a clinical encounter. Requires a `CONFIRMED` appointment for OPD. For IPD, include `bed_id` — this auto-sets the bed to `OCCUPIED`.
```json
// Request
{
  "patient_id": "64f3c2a1b5d2e8f1a9c34561",
  "encounter_type": "OPD",              // "OPD" | "IPD" | "EMERGENCY"
  "primary_doctor_id": "64f3c2a1b5d2e8f1a9c34570",
  "department_id": "64f3c2a1b5d2e8f1a9c34580",
  "appointment_id": "64f3c2a1b5d2e8f1a9c34590",  // required for OPD
  "bed_id": "64f3c2a1b5d2e8f1a9c34692",           // required for IPD
  "admit_datetime": "2025-03-20T09:00:00.000Z"    // for IPD/EMERGENCY
}

// Response 201
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34600",
    "encounter_id": 45, "patient_id": "...", "encounter_type": "OPD",
    "primary_doctor_id": "...", "department_id": "...",
    "status": "ACTIVE", "admit_datetime": "2025-03-20T09:00:00.000Z"
  }
}
```

#### `GET /encounters/patient/:patientId` — `doctor`, `reception`, `hospital_admin`
All encounters for a patient (history).
```json
// Response 200
{
  "success": true,
  "data": [{
    "_id": "...", "encounter_id": 45,
    "encounter_type": "OPD", "status": "ACTIVE",
    "primary_doctor_id": { "_id": "...", "name": "Dr. Arjun Mehta" },
    "department_id": { "_id": "...", "name": "Cardiology" },
    "admit_datetime": "2025-03-20T09:00:00.000Z"
  }]
}
```

#### `GET /encounters/:id` — `doctor`, `reception`, `hospital_admin`
Single encounter with all populated fields.

#### `PATCH /encounters/:id` — `doctor`, `hospital_admin`
Update encounter notes or status.
```json
// Request (all optional)
{ "notes": "Patient presenting with chest pain for 3 days", "status": "ACTIVE" }
```

#### `PATCH /encounters/:id/discharge` — `doctor`, `hospital_admin`
Discharge a patient. Auto-sets bed to `AVAILABLE` for IPD.
```json
// Request
{
  "discharge_datetime": "2025-03-25T14:00:00.000Z",
  "discharge_summary": "Patient recovered. Follow up in 2 weeks.",
  "follow_up_instructions": "Low-sodium diet, moderate activity."
}
// Response 200: encounter status → DISCHARGED
```

---

### VITALS

#### `POST /vitals` — `doctor`, `nurse`, `hospital_admin`
Record vital signs for an encounter.
```json
// Request
{
  "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
  "temperature": 98.6,           // Fahrenheit
  "pulse": 72,                   // beats per minute
  "bp_systolic": 120,            // mmHg
  "bp_diastolic": 80,            // mmHg
  "respiratory_rate": 16,
  "spo2": 98,                    // percentage
  "weight": 68.5,                // kg
  "height": 165,                 // cm
  "notes": "Patient resting comfortably"
}
// Response 201
{ "success": true, "data": { "_id": "...", "encounter_id": "...", "temperature": 98.6, ... } }
```

#### `GET /vitals/encounter/:encounterId` — `doctor`, `reception`, `hospital_admin`
All vitals for an encounter (for the vitals chart).
```json
// Response 200
{ "success": true, "data": [{ "_id": "...", "temperature": 98.6, "pulse": 72, "createdAt": "..." }] }
```

#### `GET /vitals/patient/:patientId/latest` — `doctor`, `reception`, `hospital_admin`
Latest vital reading for a patient.

---

### DIAGNOSES

#### `POST /diagnoses` — `doctor`
Record a diagnosis for an encounter.
```json
// Request
{
  "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
  "icd_code": "I21.0",
  "description": "ST-elevation myocardial infarction of anterior wall",
  "diagnosis_type": "PRIMARY"   // "PRIMARY" | "SECONDARY" | "DIFFERENTIAL"
}
// Response 201
{ "success": true, "data": { "_id": "...", "encounter_id": "...", "icd_code": "I21.0", ... } }
```

#### `GET /diagnoses/encounter/:encounterId` — `doctor`, `reception`, `hospital_admin`
All diagnoses for an encounter.
```json
// Response 200
{ "success": true, "data": [{ "_id": "...", "icd_code": "I21.0", "description": "...", "diagnosis_type": "PRIMARY" }] }
```

---

### PRESCRIPTIONS

#### `POST /prescriptions` — `doctor`
Create a prescription header (empty — add items next).
```json
// Request
{
  "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
  "notes": "Avoid strenuous activity for 2 weeks."
}
// Response 201
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34630",
    "prescription_id": 156, "encounter_id": "...",
    "is_editable": true,
    "edit_window_expiry": "2025-03-21T10:07:00.000Z"
  }
}
```

#### `POST /prescriptions/:id/items` — `doctor` (only while `is_editable: true`)
Add a drug to the prescription. One call per drug.
```json
// Request
{
  "drug_id": "64f3c2a1b5d2e8f1a9c34650",
  "dose": "10mg",
  "frequency": "Once daily",
  "duration": "30 days",
  "route": "Oral",
  "instructions": "Take at bedtime with water"
}
// Response 201
{ "success": true, "data": { "_id": "...", "drug_id": { "name": "Atorvastatin 10mg Tablet" }, "dose": "10mg", ... } }
```
> ⚠️ If `is_editable` is `false`, this call returns `422`. Check `is_editable` before showing the "Add Drug" button.

#### `GET /prescriptions/:id` — `doctor`, `reception`
Full prescription with all items.
```json
// Response 200
{
  "success": true,
  "data": {
    "_id": "...", "prescription_id": 156,
    "encounter_id": "...", "patient_id": { "first_name": "Priya", "last_name": "Sharma" },
    "doctor_id": { "name": "Dr. Arjun Mehta", "digital_signature_url": "https://..." },
    "date": "2025-03-20T00:00:00.000Z",
    "notes": "Avoid strenuous activity.",
    "is_editable": false,
    "edit_window_expiry": "2025-03-21T10:07:00.000Z",
    "pdf_url": "https://...s3.amazonaws.com/prescriptions/156.pdf",
    "items": [{
      "drug_id": { "name": "Atorvastatin 10mg Tablet", "generic_name": "Atorvastatin Calcium" },
      "dose": "10mg", "frequency": "Once daily", "duration": "30 days",
      "route": "Oral", "instructions": "Take at bedtime"
    }]
  }
}
```

#### `GET /prescriptions/:id/pdf` — `doctor`, `reception`
Get a signed S3 URL for the prescription PDF (valid 15 minutes).
```json
// Response 200
{ "success": true, "data": { "pdf_url": "https://...?X-Amz-Expires=900&...", "expires_in": 900 } }
```
> In development, `pdf_url` is a fake placeholder URL. In production, open it in a new browser tab: `window.open(pdfUrl, '_blank')`.

#### `GET /prescriptions/patient/:patientId/active` — `doctor`, `reception`
All active prescriptions for a patient (from non-discharged encounters).

---

### LAB

#### `GET /lab/tests` — Any authenticated user
Lab test catalog. Use for the test selection dropdown when ordering labs.
```
Query: ?search=CBC&is_available=true&page=1&limit=20
```
```json
// Response 200
{
  "success": true,
  "data": [{
    "_id": "64f3c2a1b5d2e8f1a9c34660", "lab_test_id": 12,
    "name": "Complete Blood Count (CBC)",
    "description": "Full blood count including RBC, WBC, platelets, haemoglobin",
    "base_rate": 450, "discount": 0, "is_available": true,
    "availability_slots": ["morning", "afternoon"]
  }]
}
```

#### `POST /lab/tests` — `lab`
Add a new test to the catalog.
```json
// Request
{ "name": "Lipid Profile", "description": "Cholesterol panel", "base_rate": 850, "discount": 10, "is_available": true, "availability_slots": ["morning"] }
// Response 201
{ "success": true, "data": { "_id": "...", "lab_test_id": 13, "name": "Lipid Profile", ... } }
```

#### `PATCH /lab/tests/:id` — `lab`
Update test details, pricing, or availability.
```json
// Request (all optional)
{ "name": "Lipid Profile Panel", "base_rate": 900, "discount": 5, "is_available": false }
```

#### `POST /lab/orders` — `doctor`
Create a lab order from an encounter.
```json
// Request
{
  "patient_id": "64f3c2a1b5d2e8f1a9c34561",
  "encounter_id": "64f3c2a1b5d2e8f1a9c34600",
  "tests": [
    { "test_id": "64f3c2a1b5d2e8f1a9c34660" },
    { "test_id": "64f3c2a1b5d2e8f1a9c34661" }
  ],
  "notes": "Patient is fasting. Priority CBC.",
  "prescription_id": "64f3c2a1b5d2e8f1a9c34630"
}
// Response 201
{
  "success": true,
  "data": {
    "_id": "64f3c2a1b5d2e8f1a9c34670", "lab_order_id": 78,
    "status": "ORDERED",
    "tests": [{ "test_id": "...", "name": "Complete Blood Count" }],
    "report_pdf_url": null
  }
}
```

#### `GET /lab/orders` — `lab`
Lab work queue (all orders).
```
Query: ?status=ORDERED&date=2025-03-20&page=1&limit=20
```
Status values: `ORDERED` | `SAMPLE_COLLECTED` | `COMPLETED` | `CANCELLED`

#### `GET /lab/orders/patient/:patientId` — `doctor`, `lab`
All lab orders for a specific patient.

#### `PATCH /lab/orders/:id/status` — `lab`
Update order lifecycle status.
```json
// Request
{ "status": "SAMPLE_COLLECTED", "sample_collected_at": "2025-03-20T11:00:00.000Z" }
// Valid transitions: ORDERED → SAMPLE_COLLECTED → COMPLETED
//                   ORDERED → CANCELLED
//                   SAMPLE_COLLECTED → CANCELLED
```

#### `POST /lab/results` — `lab`
Upload lab results. Order must be in `SAMPLE_COLLECTED` status.
```json
// Request
{
  "lab_order_id": "64f3c2a1b5d2e8f1a9c34670",
  "result_value": "Haemoglobin: 13.2 g/dL, WBC: 8,400/uL",
  "unit": "g/dL",
  "reference_range": "12.0 - 17.5 g/dL",
  "abnormal_flag": "NORMAL",   // "NORMAL" | "HIGH" | "LOW" | "CRITICAL"
  "verified_by": "64f3c2a1b5d2e8f1a9c34572"
}
// Response 201
{ "success": true, "data": { "_id": "...", "lab_result_id": 95, "abnormal_flag": "NORMAL", ... } }
```
> After uploading results, call `PATCH /lab/orders/:id/status` with `{ status: "COMPLETED" }`.
> Highlight `CRITICAL` abnormal_flag results prominently in the UI.

#### `GET /lab/results/:labOrderId` — `doctor`, `lab`
Results for a specific lab order.

#### `GET /lab/stats` — `lab`, `hospital_admin`
Lab aggregate stats (cached 60s in Redis).
```json
// Response 200
{
  "success": true,
  "data": {
    "total_orders": 312,
    "orders_by_status": { "ORDERED": 14, "SAMPLE_COLLECTED": 8, "COMPLETED": 285, "CANCELLED": 5 },
    "critical_results_today": 2, "orders_today": 22
  }
}
```

---

### BILLING

#### `POST /billing/bills` — `reception`, `doctor`
Create a bill for an encounter (starts at ₹0, then add items).
```json
// Request
{ "encounter_id": "64f3c2a1b5d2e8f1a9c34600", "patient_id": "64f3c2a1b5d2e8f1a9c34561", "notes": "OPD consultation" }
// Response 201
{ "success": true, "data": { "_id": "64f3c2a1b5d2e8f1a9c34700", "bill_id": 522, "status": "PENDING", "total_amount": 0, ... } }
```

#### `POST /billing/bills/:id/items` — `reception`, `doctor`
Add a line item to a bill.
```json
// Request
{
  "item_type": "CONSULTATION",   // "CONSULTATION" | "LAB" | "PROCEDURE" | "BED" | "OTHER"
  "description": "OPD Consultation - Cardiology",
  "quantity": 1, "unit_price": 750
}
// Response 201: returns updated bill totals
```
> ⚠️ `PHARMACY` item type has been removed. Do not use it.

#### `GET /billing/bills/encounter/:encounterId` — Any authenticated user
All bills for an encounter.
```json
// Response 200
{
  "success": true,
  "data": [{
    "_id": "...", "bill_id": 522,
    "total_amount": 1200, "discount": 100, "tax": 55, "net_amount": 1155,
    "paid_amount": 1155, "status": "PAID",
    "items": [
      { "item_type": "CONSULTATION", "description": "OPD Consultation", "quantity": 1, "unit_price": 750, "amount": 750 },
      { "item_type": "LAB", "description": "Complete Blood Count", "quantity": 1, "unit_price": 450, "amount": 450 }
    ]
  }]
}
```

#### `GET /billing/bills/patient/:patientId` — `reception`, `doctor`, `hospital_admin`
Billing history for a patient.

#### `POST /billing/payments` — `reception`, `hospital_admin`
Record a payment against a bill.
```json
// Request
{
  "bill_id": "64f3c2a1b5d2e8f1a9c34700",
  "amount": 1155,
  "payment_mode": "CARD"   // "CASH" | "CARD" | "UPI" | "INSURANCE" | "ONLINE"
}
// Response 201: bill status updates to PAID or PARTIALLY_PAID
```

---

### STATS (Redis-Cached — 60 Second Staleness)

#### `GET /stats/reception` — `reception`, `hospital_admin`
```json
// Response 200
{
  "success": true,
  "data": {
    "appointments_today": 47, "confirmed_today": 32,
    "completed_today": 18, "no_shows_today": 3,
    "active_encounters": 12, "pending_bills": 18,
    "total_collection_today": 84500
  }
}
```

#### `GET /stats/doctor/:staffId` — `doctor` (own only), `hospital_admin`
```json
// Response 200
{
  "success": true,
  "data": {
    "appointments_today": 12, "completed_today": 8,
    "active_encounters": 3, "total_prescriptions": 156,
    "pending_lab_results": 4
  }
}
```

#### `GET /stats/lab` — `lab`, `hospital_admin`
Same as `GET /lab/stats` — use either endpoint for the lab dashboard summary.

---

### ADMIN ENDPOINTS (hospital_admin only)

#### `POST /admin/staff` — Create a new staff member
```json
// Request
{
  "name": "Dr. Meena Iyer", "role": "doctor",
  "department_id": "64f3c2a1b5d2e8f1a9c34580",
  "phone": "9988776644", "email": "dr.meena@medivault.app",
  "license_no": "MCI-2020-67890", "qualification": "MBBS, MD",
  "joining_date": "2024-01-15",
  "mpin": "1234"   // Admin sets initial MPIN for staff
}
// Response 201: full staff object
```

#### `PATCH /admin/staff/:id` — Update staff details (all fields optional)
```json
{ "name": "Dr. Meena Iyer Kumar", "qualification": "MBBS, MD, DM", "department_id": "..." }
```

#### `PATCH /admin/staff/:id/deactivate` — Soft-deactivate staff
```json
// Response 200: { "status": "inactive" }
```

#### `POST /admin/departments` — Create department
```json
{ "name": "Neurology", "location": "Block C, Floor 3", "head_staff_id": "64f3c2a1b5d2e8f1a9c34576" }
// Response 201
```

#### `PATCH /admin/departments/:id` — Update department
```json
{ "name": "Orthopaedics & Physiotherapy", "location": "Block C, Floor 1-2", "head_staff_id": "..." }
```

#### `POST /admin/wards` — Create ward
```json
{ "name": "General Ward A", "type": "general", "department_id": "..." }
// type values: "general" | "icu" | "private" | "semi_private"
```

#### `POST /admin/rooms` — Create room in a ward
```json
{ "room_number": "301", "type": "private", "ward_id": "..." }
// type values: "general" | "private" | "semi_private" | "icu"
```

#### `POST /admin/beds` — Create bed in a room
```json
{ "bed_number": "301-A", "room_id": "..." }
// Response 201: { "status": "AVAILABLE" }
```

#### `PATCH /admin/beds/:id/status` — Update bed status
```json
{ "status": "MAINTENANCE", "reason": "Cleaning and sterilisation" }
// status values: "AVAILABLE" | "OCCUPIED" | "MAINTENANCE"
// Note: "OCCUPIED" is set automatically by the backend when an IPD encounter is opened
```

#### `GET /admin/settings` — Get hospital settings
```json
// Response 200
{
  "success": true,
  "data": {
    "hospital_name": "MediVault Hospital",
    "hospital_address": "123, Medical Lane, Mumbai - 400001",
    "prescription_edit_window_hours": 24,
    "lab_flag_auto_clear_hours": 48,
    "medicine_escalation_delay_minutes": 30,
    "currency": "INR", "timezone": "Asia/Kolkata"
  }
}
```

#### `PATCH /admin/settings` — Update hospital settings (partial update)
```json
{ "hospital_name": "MediVault Multi-Specialty Hospital", "hospital_address": "..." }
```

#### `GET /admin/overview` — Admin dashboard summary (cached 60s)
```json
// Response 200
{
  "success": true,
  "data": {
    "total_patients": 1842, "total_staff": 38, "active_encounters": 12,
    "today_appointments": 47, "total_departments": 8,
    "available_beds": 24, "occupied_beds": 11, "maintenance_beds": 2,
    "pending_bills": 18, "total_collection_today": 84500, "pending_lab_orders": 14
  }
}
```

#### `POST /admin/drugs` — Add drug to catalog
```json
{
  "name": "Atorvastatin 10mg Tablet", "generic_name": "Atorvastatin Calcium",
  "manufacturer": "Sun Pharma", "unit": "tablet", "price": 8.50,
  "stock_quantity": 5000, "expiry_date": "2027-06-30",
  "batch_no": "SP-ATR-2025-0312", "reorder_level": 500,
  "discount": 0, "is_available": true
}
```

#### `GET /admin/drugs` — Drug catalog
```
Query: ?search=Atorvastatin&is_available=true&page=1&limit=20
```

#### `GET /admin/drugs/:id` — Single drug detail
#### `PATCH /admin/drugs/:id` — Update drug (stock, price, availability)
#### `DELETE /admin/drugs/:id` — Soft delete (sets `is_available: false`)

---

## COMPLETE INTEGRATION FLOWS

### Flow 1: Staff Login
```
1. User enters email/phone + MPIN → POST /auth/login
2. Store access_token in memory, refresh_token in sessionStorage
3. GET /staff/me → get role
4. Route to role-appropriate dashboard:
   - reception  → Reception Dashboard
   - doctor     → Doctor Dashboard
   - lab        → Lab Dashboard
   - hospital_admin → Admin Dashboard
```

### Flow 2: OPD Patient Visit (Reception + Doctor)
```
RECEPTION:
1. Search patient:  GET /patients?search=<name_or_mrn>
2. Confirm check-in: PATCH /appointments/:id/status { status: "CONFIRMED" }
3. Open encounter:  POST /encounters { patient_id, encounter_type: "OPD", primary_doctor_id, department_id, appointment_id }

DOCTOR:
4. Record vitals:  POST /vitals { encounter_id, temperature, pulse, bp_systolic, bp_diastolic, spo2 }
5. Add diagnosis:  POST /diagnoses { encounter_id, icd_code, description, diagnosis_type: "PRIMARY" }
6. Create prescription header: POST /prescriptions { encounter_id, notes }
7. Add drugs:  POST /prescriptions/:id/items { drug_id, dose, frequency, duration, route, instructions }
   (one call per drug, only while is_editable: true)
8. Generate PDF: GET /prescriptions/:id/pdf → open pdf_url in new tab

BILLING (Reception):
9. Create bill:  POST /billing/bills { encounter_id, patient_id }
10. Add items:   POST /billing/bills/:id/items { item_type, description, quantity, unit_price }
11. Record payment: POST /billing/payments { bill_id, amount, payment_mode }
```

### Flow 3: Lab Order Lifecycle (Doctor → Lab)
```
DOCTOR:
1. During encounter, click "Order Lab Tests"
2. GET /lab/tests?is_available=true → show searchable test catalog
3. POST /lab/orders { patient_id, encounter_id, tests: [{test_id}], notes, prescription_id }

LAB TECHNICIAN:
4. GET /lab/orders?status=ORDERED → work queue
5. PATCH /lab/orders/:id/status { status: "SAMPLE_COLLECTED", sample_collected_at: "..." }
6. POST /lab/results { lab_order_id, result_value, unit, reference_range, abnormal_flag, verified_by }
7. PATCH /lab/orders/:id/status { status: "COMPLETED" }
   → If abnormal_flag is "CRITICAL", highlight prominently in UI
```

### Flow 4: IPD Admission & Discharge
```
1. POST /encounters { patient_id, encounter_type: "IPD", primary_doctor_id, bed_id, admit_datetime }
   → Bed automatically set to OCCUPIED
2. During stay: POST /vitals, POST /diagnoses, POST /prescriptions + items, POST /lab/orders
3. PATCH /encounters/:id/discharge { discharge_datetime, discharge_summary, follow_up_instructions }
   → Encounter status → DISCHARGED, bed → AVAILABLE
4. POST /billing/bills + items + POST /billing/payments
```

### Flow 5: Admin Onboarding New Staff
```
1. POST /admin/staff { name, role, department_id, phone, email, mpin, ... }
2. Staff can now login via POST /auth/login with that email/phone + mpin
3. Staff resets MPIN via POST /auth/forgot-mpin → verify-otp → reset-mpin
```

---

## IMPLEMENTATION CHECKLIST

Work through this checklist after reading the full codebase:

### Phase 1 — Infrastructure
- [ ] Create a configured Axios instance with `baseURL: https://medivault-backend-0xjf.onrender.com/api/v1`
- [ ] Implement token storage (memory for access_token, sessionStorage for refresh_token)
- [ ] Implement the **401 auto-refresh interceptor** (critical — without this, users get logged out every 15 minutes)
- [ ] Implement a request interceptor to attach `Authorization: Bearer <token>` to every request
- [ ] Create a global API error handler that surfaces `response.data.message` to the user via toast/notification

### Phase 2 — Authentication
- [ ] Connect login form → `POST /auth/login` → store tokens → `GET /staff/me` → route to dashboard
- [ ] Connect logout button → `POST /auth/logout` → clear tokens → redirect to login
- [ ] Connect forgot MPIN flow: `POST /auth/forgot-mpin` → `POST /auth/verify-otp` → `POST /auth/reset-mpin`

### Phase 3 — Reception Dashboard
- [ ] Appointment board: `GET /appointments?date=<today>&page=1`
- [ ] Date/doctor/status filters on appointment board
- [ ] Check-in button: `PATCH /appointments/:id/status { status: "CONFIRMED" }`
- [ ] Patient search: `GET /patients?search=<query>`
- [ ] Patient detail view: `GET /patients/:id`
- [ ] Open encounter: `POST /encounters`
- [ ] Create bill: `POST /billing/bills` + `POST /billing/bills/:id/items`
- [ ] Record payment: `POST /billing/payments`
- [ ] Stats cards: `GET /stats/reception`

### Phase 4 — Doctor Dashboard
- [ ] Today's appointments: `GET /appointments/doctor/:staffId?date=<today>`
- [ ] Patient encounter history: `GET /encounters/patient/:patientId`
- [ ] Active encounter view: `GET /encounters/:id`
- [ ] Record vitals: `POST /vitals`
- [ ] Vitals chart: `GET /vitals/encounter/:encounterId`
- [ ] Add diagnosis: `POST /diagnoses`
- [ ] Create prescription + add drug items (check `is_editable` before showing "Add Drug")
- [ ] Download prescription PDF: `GET /prescriptions/:id/pdf` → open in new tab
- [ ] Order lab tests: `POST /lab/orders` (with test catalog from `GET /lab/tests`)
- [ ] View lab results for patient: `GET /lab/orders/patient/:patientId`
- [ ] Discharge patient: `PATCH /encounters/:id/discharge`
- [ ] Doctor stats: `GET /stats/doctor/:staffId`

### Phase 5 — Lab Dashboard
- [ ] Work queue: `GET /lab/orders?status=ORDERED`
- [ ] Filter by status/date
- [ ] Mark sample collected: `PATCH /lab/orders/:id/status { status: "SAMPLE_COLLECTED" }`
- [ ] Enter results: `POST /lab/results`
- [ ] Mark completed: `PATCH /lab/orders/:id/status { status: "COMPLETED" }`
- [ ] Highlight CRITICAL results prominently
- [ ] Test catalog management: `GET /lab/tests`, `POST /lab/tests`, `PATCH /lab/tests/:id`
- [ ] Lab stats: `GET /lab/stats`

### Phase 6 — Admin Dashboard
- [ ] Overview: `GET /admin/overview` (summary cards)
- [ ] Staff list + search/filter: `GET /admin/staff` (or `GET /staff`)
- [ ] Add staff: `POST /admin/staff`
- [ ] Edit staff: `PATCH /admin/staff/:id`
- [ ] Deactivate staff: `PATCH /admin/staff/:id/deactivate`
- [ ] Departments: `GET /departments`, `POST /admin/departments`, `PATCH /admin/departments/:id`
- [ ] Wards: `POST /admin/wards`
- [ ] Rooms: `POST /admin/rooms`
- [ ] Beds: `POST /admin/beds`, `PATCH /admin/beds/:id/status`
- [ ] Drug catalog: `GET /admin/drugs`, `POST /admin/drugs`, `PATCH /admin/drugs/:id`, `DELETE /admin/drugs/:id`
- [ ] Hospital settings: `GET /admin/settings`, `PATCH /admin/settings`

### Phase 7 — Error Handling & Polish
- [ ] Show backend `message` field in all error toasts
- [ ] Show validation `errors` array for 400 responses (one error message per field)
- [ ] Handle 403: show "Access Denied" — don't retry
- [ ] Handle 404: show empty state component (not a crash)
- [ ] Handle 409: show the specific conflict message
- [ ] Handle 422: show the business logic violation message (e.g., "prescription is locked for editing")
- [ ] Handle 429: show rate limit message with retry-after info
- [ ] Handle 500: show generic "Something went wrong. Please try again." 
- [ ] Loading states on all data-fetching operations
- [ ] Pagination controls on all list views (use `meta.totalPages`)

---

## THINGS TO ABSOLUTELY NOT DO

1. **Do NOT call `POST /appointments`** — this endpoint is permanently removed (404). Appointments are read-only on the frontend.
2. **Do NOT call `GET /slots/*` or `POST /slots/*`** — permanently removed (404).
3. **Do NOT call `GET /shop/*` or `POST /shop/*`** — pharmacy module completely removed (404).
4. **Do NOT use `item_type: "PHARMACY"` in billing** — removed, will fail.
5. **Do NOT store `access_token` in localStorage** — store in memory only.
6. **Do NOT implement the RAG chatbot or Diet Planning bot** — they are separate microservices.
7. **Do NOT read `mpin_hash` or `fcm_tokens`** — they are never in any response.
8. **Do NOT redesign the UI** — preserve the existing theme, colors, components, and layout.

---

## DEVELOPMENT ENVIRONMENT NOTES

- **OTPs in dev:** Printed to the Render.com server console log — not sent via email/SMS. Check the Render logs when testing registration or MPIN reset.
- **PDF URLs in dev:** `pdf_url` fields are fake placeholder URLs (e.g., `https://fake-s3.medivault.test/prescriptions/156.pdf`). In production these are real signed S3 URLs. Don't crash if the URL returns a 404 in dev.
- **Push notifications in dev:** FCM notifications are mocked — they log to console but don't reach any device.
- **Redis dependency:** Auth (login/logout/OTP) will fail with 500 if Redis is unavailable on the backend. This is a backend issue, not frontend.
- **Cold starts:** Render.com free tier sleeps after 15 minutes of inactivity. The first request after a cold start can take 30–60 seconds. Show a "Connecting to server..." message or a persistent loading spinner with a note, not an error.

---

## FINAL INSTRUCTION TO CLAUDE OPUS

Before writing a single line of API-integration code:

1. **Read the entire frontend codebase** — understand every file, component, route, state management pattern, and data flow.
2. **Map each UI component or screen to its corresponding API endpoint(s)** from this document.
3. **Identify all mock data, hardcoded arrays, and placeholder fetch calls** that need to be replaced.
4. **Note any structural mismatches** between what the UI expects and what the API actually returns — document them before fixing.
5. **Implement the Axios instance and interceptors first** before touching any component.
6. **Then connect components one section at a time**, verifying each works before moving to the next.
7. **Preserve the complete visual design and theme** — only change data wiring and structure where API response shapes require it.

The goal is a fully functional, real-data-connected MediVault web application, with the same beautiful UI the frontend developer built, powered entirely by the live backend at `https://medivault-backend-0xjf.onrender.com/api/v1`.
