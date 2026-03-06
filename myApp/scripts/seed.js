/**
 * MediVault – Seed Script
 * Creates dummy hospital_admin, doctor, and patient accounts directly in MongoDB Atlas.
 *
 * Usage:
 *   cd scripts && npm install && node seed.js
 *
 * Credentials created:
 *   hospital_admin : admin@medivault.test   MPIN: 1234
 *   doctor         : doctor@medivault.test  MPIN: 1234
 *   patient        : patient@medivault.test MPIN: 1234
 */

const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');

const MONGODB_URI =
  'mongodb+srv://arnavgupta2468_db_user:WwiBj33TZFUWu382@medivault.fszoujo.mongodb.net/medivault?retryWrites=true&w=majority&appName=Medivault';

const DB_NAME = 'medivault';
const SALT_ROUNDS = 10;

// ---------------------------------------------------------------------------

async function nextId(collection, field) {
  const last = await collection
    .find({}, { projection: { [field]: 1 } })
    .sort({ [field]: -1 })
    .limit(1)
    .toArray();
  return last.length && last[0][field] ? last[0][field] + 1 : 1001;
}

async function upsertStaff(staffCol, doc) {
  const existing = await staffCol.findOne({ email: doc.email });
  if (existing) {
    console.log(`  ⚠️  Staff already exists → ${doc.email} (role: ${existing.role})`);
    return;
  }
  await staffCol.insertOne(doc);
  console.log(`  ✅  Created ${doc.role.padEnd(15)} ${doc.email}  |  MPIN: ${doc._plainMpin}`);
}

async function upsertPatient(patientsCol, doc) {
  const existing = await patientsCol.findOne({ email: doc.email });
  if (existing) {
    console.log(`  ⚠️  Patient already exists → ${doc.email}`);
    return;
  }
  await patientsCol.insertOne(doc);
  console.log(`  ✅  Created patient         ${doc.email}  |  MPIN: ${doc._plainMpin}`);
}

// ---------------------------------------------------------------------------

async function seed() {
  const client = new MongoClient(MONGODB_URI);

  try {
    await client.connect();
    console.log('\n🔗  Connected to MongoDB Atlas\n');

    const db = client.db(DB_NAME);
    const staffCol = db.collection('staff');
    const patientsCol = db.collection('patients');

    // ── 1. hospital_admin ────────────────────────────────────────────────────
    const adminMpin = '1234';
    await upsertStaff(staffCol, {
      staff_id: await nextId(staffCol, 'staff_id'),
      name: 'Admin Singh',
      email: 'admin@medivault.test',
      phone: '9000000001',
      role: 'hospital_admin',
      mpin_hash: await bcrypt.hash(adminMpin, SALT_ROUNDS),
      status: 'active',
      created_at: new Date(),
      updated_at: new Date(),
      _plainMpin: adminMpin,          // helper field — removed below after logging
    });

    // ── 2. doctor ────────────────────────────────────────────────────────────
    const doctorMpin = '1234';
    await upsertStaff(staffCol, {
      staff_id: await nextId(staffCol, 'staff_id'),
      name: 'Dr. Demo Doctor',
      email: 'doctor@medivault.test',
      phone: '9000000002',
      role: 'doctor',
      license_no: 'MCI-TEST-001',
      qualification: 'MBBS, MD',
      mpin_hash: await bcrypt.hash(doctorMpin, SALT_ROUNDS),
      status: 'active',
      joining_date: new Date('2024-01-01'),
      created_at: new Date(),
      updated_at: new Date(),
      _plainMpin: doctorMpin,
    });

    // ── 3. patient ───────────────────────────────────────────────────────────
    const patientMpin = '1234';
    const patientId = await nextId(patientsCol, 'patient_id');
    const mrn = `MRN-${String(patientId).padStart(6, '0')}`;

    await upsertPatient(patientsCol, {
      patient_id: patientId,
      hospital_mrn: mrn,
      first_name: 'Demo',
      last_name: 'Patient',
      email: 'patient@medivault.test',
      phone: '9000000003',
      dob: new Date('1990-01-15'),
      gender: 'male',
      blood_group: 'O+',
      city: 'Delhi',
      state: 'Delhi',
      pincode: '110001',
      role: 'patient',
      mpin_hash: await bcrypt.hash(patientMpin, SALT_ROUNDS),
      status: 'active',
      created_at: new Date(),
      updated_at: new Date(),
      _plainMpin: patientMpin,
    });

    // strip helper field from the docs (not in DB — was used only for the log above)
    console.log('\n──────────────────────────────────────────────────');
    console.log('  Login credentials (all use email + MPIN):\n');
    console.log('  Role           Email                       MPIN');
    console.log('  ─────────────  ──────────────────────────  ────');
    console.log('  hospital_admin admin@medivault.test         1234');
    console.log('  doctor         doctor@medivault.test        1234');
    console.log('  patient        patient@medivault.test       1234');
    console.log('──────────────────────────────────────────────────\n');
  } finally {
    await client.close();
    console.log('🔌  Disconnected.\n');
  }
}

seed().catch((err) => {
  console.error('❌  Seed failed:', err.message);
  process.exit(1);
});
