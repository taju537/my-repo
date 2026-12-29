-- ============================================================================
-- MedCore Healthcare & Diagnostic Center Management Platform
-- PostgreSQL Schema (Normalized, Multi-branch, Optimistic Concurrency, Audit)
-- ============================================================================

-- gen_random_uuid() is built into PostgreSQL 13+ core (no superuser extension needed)

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE IF NOT EXISTS branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  city VARCHAR(80) NOT NULL,
  address TEXT NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(120),
  opening_hours VARCHAR(80) DEFAULT '08:00 AM - 10:00 PM',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(30),
  password_hash TEXT NOT NULL,
  role VARCHAR(30) NOT NULL CHECK (role IN (
    'admin',
    'branch_manager',
    'doctor',
    'pathologist',
    'receptionist',
    'lab_tech',
    'accountant',
    'patient'
  )),
  branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS doctors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  doctor_code VARCHAR(30) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  specialty VARCHAR(100) NOT NULL,
  qualifications VARCHAR(180),
  room_number VARCHAR(20),
  consultation_fee NUMERIC(10, 2) NOT NULL DEFAULT 800.00 CHECK (consultation_fee >= 0),
  avg_consult_minutes INTEGER NOT NULL DEFAULT 15 CHECK (avg_consult_minutes BETWEEN 5 AND 120),
  availability_status VARCHAR(30) NOT NULL DEFAULT 'available' CHECK (availability_status IN (
    'available',
    'in_consultation',
    'on_leave',
    'emergency_unavailable'
  )),
  unavailable_reason TEXT,
  available_days VARCHAR(60) NOT NULL DEFAULT 'Sat,Sun,Mon,Tue,Wed,Thu',
  shift_start TIME NOT NULL DEFAULT '09:00',
  shift_end TIME NOT NULL DEFAULT '17:00',
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS doctor_schedule_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  block_date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'lifted')),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE SEQUENCE IF NOT EXISTS patient_code_seq START 1001;

CREATE TABLE IF NOT EXISTS patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  patient_code VARCHAR(30) NOT NULL UNIQUE DEFAULT ('PAT-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('patient_code_seq')::TEXT, 4, '0')),
  registered_branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
  full_name VARCHAR(120) NOT NULL,
  date_of_birth DATE,
  gender VARCHAR(20) CHECK (gender IN ('male', 'female', 'other')),
  blood_group VARCHAR(10),
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(150),
  national_id VARCHAR(50),
  address TEXT,
  emergency_contact_name VARCHAR(120),
  emergency_contact_phone VARCHAR(30),
  allergies TEXT,
  chronic_conditions TEXT,
  notes TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients(phone);
CREATE INDEX IF NOT EXISTS idx_patients_full_name ON patients(LOWER(full_name));
CREATE INDEX IF NOT EXISTS idx_patients_code ON patients(patient_code);
CREATE INDEX IF NOT EXISTS idx_patients_nid ON patients(national_id) WHERE national_id IS NOT NULL;

CREATE SEQUENCE IF NOT EXISTS appointment_code_seq START 5001;

CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_code VARCHAR(30) NOT NULL UNIQUE DEFAULT ('APT-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('appointment_code_seq')::TEXT, 4, '0')),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
  doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  slot_date DATE NOT NULL,
  slot_time TIME NOT NULL,
  serial_number INTEGER NOT NULL,
  visit_type VARCHAR(30) NOT NULL DEFAULT 'consultation' CHECK (visit_type IN ('consultation', 'follow_up', 'report_review')),
  status VARCHAR(30) NOT NULL DEFAULT 'confirmed' CHECK (status IN (
    'confirmed',
    'checked_in',
    'in_consultation',
    'completed',
    'cancelled',
    'reschedule_required',
    'rescheduled',
    'no_show'
  )),
  reason TEXT,
  clinical_notes TEXT,
  prescription TEXT,
  rescheduled_from_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_doctor_active_slot
  ON appointments (doctor_id, slot_date, slot_time)
  WHERE status NOT IN ('cancelled', 'rescheduled');

CREATE INDEX IF NOT EXISTS idx_appointments_branch_date ON appointments(branch_id, slot_date);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date ON appointments(doctor_id, slot_date);
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id);

CREATE TABLE IF NOT EXISTS queue_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
  queue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  serial_number INTEGER NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'waiting' CHECK (status IN (
    'waiting',
    'called',
    'in_consultation',
    'on_hold',
    'skipped',
    'completed',
    'no_show'
  )),
  check_in_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  called_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  hold_note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_queue_doctor_date ON queue_entries(doctor_id, queue_date, serial_number);
CREATE INDEX IF NOT EXISTS idx_queue_branch_date ON queue_entries(branch_id, queue_date);

CREATE TABLE IF NOT EXISTS diagnostic_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(140) NOT NULL,
  department VARCHAR(60) NOT NULL,
  sample_type VARCHAR(50) NOT NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  turnaround_hours INTEGER NOT NULL DEFAULT 6,
  normal_range TEXT,
  unit VARCHAR(30),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE SEQUENCE IF NOT EXISTS sample_code_seq START 2001;

CREATE TABLE IF NOT EXISTS diagnostic_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code VARCHAR(30) NOT NULL UNIQUE DEFAULT ('SMP-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('sample_code_seq')::TEXT, 4, '0')),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  test_id UUID NOT NULL REFERENCES diagnostic_tests(id) ON DELETE RESTRICT,
  ordered_by_doctor_id UUID REFERENCES doctors(id) ON DELETE SET NULL,
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'ordered' CHECK (status IN (
    'ordered',
    'sample_collected',
    'in_lab',
    'under_review',
    'approved',
    'delivered',
    'cancelled'
  )),
  priority VARCHAR(15) NOT NULL DEFAULT 'routine' CHECK (priority IN ('routine', 'urgent', 'stat')),
  result_value TEXT,
  result_summary TEXT,
  findings_json JSONB,
  is_abnormal BOOLEAN NOT NULL DEFAULT FALSE,
  collected_by UUID REFERENCES users(id) ON DELETE SET NULL,
  collected_at TIMESTAMPTZ,
  processed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  processed_at TIMESTAMPTZ,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  reviewer_notes TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_diag_orders_branch_status ON diagnostic_orders(branch_id, status);
CREATE INDEX IF NOT EXISTS idx_diag_orders_patient ON diagnostic_orders(patient_id);

CREATE TABLE IF NOT EXISTS diagnostic_order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES diagnostic_orders(id) ON DELETE CASCADE,
  from_status VARCHAR(25),
  to_status VARCHAR(25) NOT NULL,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name VARCHAR(120),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE SEQUENCE IF NOT EXISTS invoice_code_seq START 3001;

CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_code VARCHAR(30) NOT NULL UNIQUE DEFAULT ('INV-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('invoice_code_seq')::TEXT, 4, '0')),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_type VARCHAR(15) NOT NULL DEFAULT 'flat' CHECK (discount_type IN ('flat', 'percent')),
  discount_value NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  refunded_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0),
  balance_due NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (balance_due >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid', 'refunded', 'cancelled')),
  notes TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_branch_created ON invoices(branch_id, created_at);
CREATE INDEX IF NOT EXISTS idx_invoices_patient ON invoices(patient_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);

CREATE TABLE IF NOT EXISTS invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  item_type VARCHAR(25) NOT NULL CHECK (item_type IN ('consultation', 'diagnostic', 'procedure', 'other')),
  reference_id UUID,
  description VARCHAR(200) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
  line_total NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0)
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method VARCHAR(30) NOT NULL CHECK (payment_method IN ('cash', 'card', 'mobile_banking', 'bank_transfer', 'insurance')),
  reference_no VARCHAR(80),
  received_by UUID REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL,
  refund_method VARCHAR(30) NOT NULL DEFAULT 'cash' CHECK (refund_method IN ('cash', 'card', 'mobile_banking', 'bank_transfer')),
  processed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  refunded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN (
    'schedule_change',
    'report_ready',
    'queue_alert',
    'appointment_reminder',
    'billing',
    'system'
  )),
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  channel VARCHAR(25) NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'sms_queued', 'email_queued')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name VARCHAR(120) NOT NULL,
  actor_role VARCHAR(30) NOT NULL,
  branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id VARCHAR(80) NOT NULL,
  action VARCHAR(60) NOT NULL,
  reason TEXT,
  before_state JSONB,
  after_state JSONB,
  ip_address VARCHAR(60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

DROP TRIGGER IF EXISTS trg_branches_updated_at ON branches;
CREATE TRIGGER trg_branches_updated_at BEFORE UPDATE ON branches FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_doctors_updated_at ON doctors;
CREATE TRIGGER trg_doctors_updated_at BEFORE UPDATE ON doctors FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_patients_updated_at ON patients;
CREATE TRIGGER trg_patients_updated_at BEFORE UPDATE ON patients FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON appointments;
CREATE TRIGGER trg_appointments_updated_at BEFORE UPDATE ON appointments FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_queue_updated_at ON queue_entries;
CREATE TRIGGER trg_queue_updated_at BEFORE UPDATE ON queue_entries FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_diag_orders_updated_at ON diagnostic_orders;
CREATE TRIGGER trg_diag_orders_updated_at BEFORE UPDATE ON diagnostic_orders FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_invoices_updated_at ON invoices;
CREATE TRIGGER trg_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION set_updated_at();

