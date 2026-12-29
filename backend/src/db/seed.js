const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/db');

async function seed() {
  console.log('[DB Seed] Seeding MedCore Healthcare database...');

  const existing = await pool.query('SELECT COUNT(*)::int AS count FROM branches');
  if (existing.rows[0].count > 0) {
    console.log('[DB Seed] Database already seeded. Skipping duplicate insert.');
    return;
  }

  const demoPasswordHash = await bcrypt.hash('MedCore@2026', 10);

  await withTransaction(async (client) => {
    const branchesRes = await client.query(`
      INSERT INTO branches (code, name, city, address, phone, email, opening_hours)
      VALUES
        ('BR-DHK', 'MedCore Central — Dhanmondi', 'Dhaka', 'House 42, Road 27, Dhanmondi, Dhaka', '+880 1711-100201', 'dhanmondi@medcore.health', '07:30 AM - 11:00 PM'),
        ('BR-UTT', 'MedCore North — Uttara', 'Dhaka', 'Sector 7, Sonargaon Janapath, Uttara', '+880 1711-100202', 'uttara@medcore.health', '08:00 AM - 10:30 PM'),
        ('BR-CTG', 'MedCore Coastal — Agrabad', 'Chattogram', '18 Sheikh Mujib Road, Agrabad, Chattogram', '+880 1711-100203', 'agrabad@medcore.health', '08:00 AM - 10:00 PM')
      RETURNING id, code, name
    `);
    const br = Object.fromEntries(branchesRes.rows.map((r) => [r.code, r.id]));

    const usersData = [
      ['System Administrator', 'admin@medcore.health', '+880 1700-000001', 'admin', br['BR-DHK']],
      ['Farhana Rahman', 'manager@medcore.health', '+880 1700-000002', 'branch_manager', br['BR-DHK']],
      ['Dr. Tariq Hasan', 'tariq.hasan@medcore.health', '+880 1700-000003', 'doctor', br['BR-DHK']],
      ['Dr. Nusrat Chowdhury', 'nusrat.c@medcore.health', '+880 1700-000004', 'doctor', br['BR-DHK']],
      ['Dr. Imran Kabir', 'imran.kabir@medcore.health', '+880 1700-000005', 'doctor', br['BR-UTT']],
      ['Dr. Sadia Afrin', 'sadia.afrin@medcore.health', '+880 1700-000006', 'doctor', br['BR-CTG']],
      ['Dr. Kamal Uddin (Pathologist)', 'pathologist@medcore.health', '+880 1700-000007', 'pathologist', br['BR-DHK']],
      ['Nabila Islam', 'reception@medcore.health', '+880 1700-000008', 'receptionist', br['BR-DHK']],
      ['Rafiqul Alam', 'lab@medcore.health', '+880 1700-000009', 'lab_tech', br['BR-DHK']],
      ['Mehedi Hassan', 'finance@medcore.health', '+880 1700-000010', 'accountant', br['BR-DHK']],
      ['Ayesha Siddiqua', 'patient@medcore.health', '+880 1712-445566', 'patient', br['BR-DHK']],
    ];

    const userMap = {};
    for (const [fullName, email, phone, role, branchId] of usersData) {
      const res = await client.query(
        `INSERT INTO users (full_name, email, phone, password_hash, role, branch_id)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, email`,
        [fullName, email, phone, demoPasswordHash, role, branchId]
      );
      userMap[email] = res.rows[0].id;
    }

    const doctorsData = [
      [userMap['tariq.hasan@medcore.health'], br['BR-DHK'], 'DOC-101', 'Dr. Tariq Hasan', 'Cardiology', 'MBBS, FCPS, MD (Cardiology)', '302', 1200, 15, 'available', null, '09:00', '17:00'],
      [userMap['nusrat.c@medcore.health'], br['BR-DHK'], 'DOC-102', 'Dr. Nusrat Chowdhury', 'Internal Medicine', 'MBBS, MRCP (UK)', '204', 900, 12, 'in_consultation', null, '09:00', '16:00'],
      [null, br['BR-DHK'], 'DOC-103', 'Dr. Mahfuzul Haque', 'Orthopedics', 'MBBS, MS (Ortho)', '405', 1000, 20, 'available', null, '10:00', '18:00'],
      [userMap['imran.kabir@medcore.health'], br['BR-UTT'], 'DOC-201', 'Dr. Imran Kabir', 'Pediatrics', 'MBBS, DCH, FCPS', '108', 850, 12, 'available', null, '09:30', '17:30'],
      [null, br['BR-UTT'], 'DOC-202', 'Dr. Tahmina Akter', 'Gynecology', 'MBBS, FCPS (OBGYN)', '212', 1100, 18, 'emergency_unavailable', 'Attending emergency surgical procedure at partner hospital', '10:00', '16:00'],
      [userMap['sadia.afrin@medcore.health'], br['BR-CTG'], 'DOC-301', 'Dr. Sadia Afrin', 'Neurology', 'MBBS, MD (Neurology)', '301', 1300, 20, 'available', null, '09:00', '17:00'],
    ];

    const docIds = [];
    for (const row of doctorsData) {
      const res = await client.query(
        `INSERT INTO doctors (
          user_id, branch_id, doctor_code, full_name, specialty, qualifications,
          room_number, consultation_fee, avg_consult_minutes, availability_status,
          unavailable_reason, shift_start, shift_end
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
        row
      );
      docIds.push(res.rows[0].id);
    }

    const testsData = [
      ['LAB-CBC', 'Complete Blood Count (CBC)', 'Hematology', 'Whole Blood (EDTA)', 450, 4, 'WBC 4.0-11.0 x10^9/L, Hb 12-17 g/dL', 'panel'],
      ['LAB-LIP', 'Lipid Profile (Fasting)', 'Biochemistry', 'Serum', 950, 6, 'Total Cholesterol < 200 mg/dL, LDL < 100', 'mg/dL'],
      ['LAB-HBA', 'HbA1c (Glycated Hemoglobin)', 'Endocrinology', 'Whole Blood', 750, 6, '4.0% - 5.6% (Normal)', '%'],
      ['LAB-TSH', 'Thyroid Stimulating Hormone (TSH)', 'Endocrinology', 'Serum', 650, 8, '0.4 - 4.0 mIU/L', 'mIU/L'],
      ['LAB-LFT', 'Liver Function Test (LFT)', 'Biochemistry', 'Serum', 1100, 6, 'ALT 7-55 U/L, AST 8-48 U/L', 'U/L'],
      ['RAD-CXR', 'Chest X-Ray (PA View)', 'Radiology', 'Imaging', 600, 3, 'No acute cardiopulmonary abnormality', 'film'],
      ['CAR-ECG', '12-Lead Electrocardiogram (ECG)', 'Cardiology', 'Tracing', 500, 2, 'Normal sinus rhythm (60-100 bpm)', 'bpm'],
      ['RAD-MRI', 'Brain MRI (Plain)', 'Radiology', 'Imaging', 6500, 24, 'No acute infarct or mass effect', 'study'],
    ];

    const testIds = {};
    for (const row of testsData) {
      const res = await client.query(
        `INSERT INTO diagnostic_tests (code, name, department, sample_type, price, turnaround_hours, normal_range, unit)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, code`,
        row
      );
      testIds[res.rows[0].code] = res.rows[0].id;
    }

    const patientsData = [
      [userMap['patient@medcore.health'], br['BR-DHK'], 'Ayesha Siddiqua', '1992-04-14', 'female', 'O+', '+880 1712-445566', 'patient@medcore.health', '1992269011223', 'House 19, Lalmatia, Dhaka', 'Karim Siddiqui', '+880 1712-445567', 'Penicillin', 'Mild Asthma'],
      [null, br['BR-DHK'], 'Tanvir Ahmed', '1985-11-02', 'male', 'A+', '+880 1811-223344', 'tanvir.a@example.com', '1985269088441', 'Banani DOHS, Dhaka', 'Rima Ahmed', '+880 1811-223345', 'None', 'Hypertension'],
      [null, br['BR-UTT'], 'Sumaiya Khatun', '1996-07-23', 'female', 'B+', '+880 1911-334455', 'sumaiya.k@example.com', '1996269077332', 'Sector 11, Uttara, Dhaka', 'Jahidul Islam', '+880 1911-334456', 'Sulfa drugs', 'None'],
      [null, br['BR-DHK'], 'Ariful Islam', '1978-01-19', 'male', 'AB+', '+880 1715-667788', 'ariful.i@example.com', '1978269055221', 'Mirpur 10, Dhaka', 'Nasima Begum', '+880 1715-667789', 'None', 'Type 2 Diabetes'],
      [null, br['BR-CTG'], 'Fariha Tabassum', '1990-09-09', 'female', 'O-', '+880 1611-998877', 'fariha.t@example.com', '1990159044110', 'Nasirabad, Chattogram', 'Samiul Haque', '+880 1611-998878', 'Aspirin', 'Migraine'],
      [null, br['BR-UTT'], 'Rashedul Karim', '1968-03-30', 'male', 'B-', '+880 1719-554433', 'rashed.k@example.com', '1968269033998', 'Sector 4, Uttara, Dhaka', 'Taslima Karim', '+880 1719-554434', 'None', 'Coronary Artery Disease'],
      [null, br['BR-CTG'], 'Mehnaz Sultana', '2001-12-05', 'female', 'A-', '+880 1720-776655', 'mehnaz.s@example.com', '2001159022887', 'Panchlaish, Chattogram', 'Abdul Aziz', '+880 1720-776656', 'None', 'None'],
      [null, br['BR-DHK'], 'Shafiqul Bari', '1982-06-17', 'male', 'O+', '+880 1713-889900', 'shafiq.b@example.com', '1982269011994', 'Mohammadpur, Dhaka', 'Salma Bari', '+880 1713-889901', 'Shellfish', 'Hypothyroidism'],
    ];

    const patientIds = [];
    for (const row of patientsData) {
      const res = await client.query(
        `INSERT INTO patients (
          user_id, registered_branch_id, full_name, date_of_birth, gender, blood_group,
          phone, email, national_id, address, emergency_contact_name, emergency_contact_phone,
          allergies, chronic_conditions
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
        row
      );
      patientIds.push(res.rows[0].id);
    }

    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

    const apptsData = [
      [patientIds[1], docIds[0], br['BR-DHK'], today, '09:00', 1, 'consultation', 'completed', 'Annual cardiac checkup', 'normal BP 126/82'],
      [patientIds[3], docIds[0], br['BR-DHK'], today, '09:15', 2, 'follow_up', 'in_consultation', 'Chest tightness follow-up', 'Reviewing ECG'],
      [patientIds[0], docIds[0], br['BR-DHK'], today, '09:30', 3, 'consultation', 'checked_in', 'Mild palpitations after exercise', null],
      [patientIds[7], docIds[0], br['BR-DHK'], today, '09:45', 4, 'report_review', 'checked_in', 'Lipid profile review', null],
      [patientIds[5], docIds[0], br['BR-DHK'], today, '10:00', 5, 'follow_up', 'confirmed', 'Post-stent follow up', null],
      [patientIds[0], docIds[1], br['BR-DHK'], today, '10:15', 1, 'follow_up', 'checked_in', 'Seasonal asthma review', null],
      [patientIds[2], docIds[1], br['BR-DHK'], today, '10:30', 2, 'consultation', 'in_consultation', 'Persistent fever for 3 days', null],
      [patientIds[2], docIds[3], br['BR-UTT'], today, '10:00', 1, 'consultation', 'checked_in', 'Routine checkup', null],
      [patientIds[6], docIds[4], br['BR-UTT'], today, '11:00', 1, 'consultation', 'reschedule_required', 'Prenatal consultation', null],
      [patientIds[4], docIds[5], br['BR-CTG'], today, '09:30', 1, 'follow_up', 'checked_in', 'Recurring migraine episodes', null],
      [patientIds[1], docIds[0], br['BR-DHK'], yesterday, '10:00', 1, 'consultation', 'completed', 'Blood pressure evaluation', 'Adjusted dosage'],
      [patientIds[4], docIds[5], br['BR-CTG'], yesterday, '11:00', 1, 'consultation', 'completed', 'Migraine baseline review', 'Prescribed prophylaxis'],
    ];

    const apptIds = [];
    for (const [patId, docId, brId, date, time, serial, visitType, status, reason, notes] of apptsData) {
      const res = await client.query(
        `INSERT INTO appointments (
          patient_id, doctor_id, branch_id, slot_date, slot_time, serial_number,
          visit_type, status, reason, clinical_notes, created_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [patId, docId, brId, date, time, serial, visitType, status, reason, notes, userMap['reception@medcore.health']]
      );
      apptIds.push(res.rows[0].id);
    }

    const queueSeed = [
      [apptIds[0], br['BR-DHK'], docIds[0], patientIds[1], today, 1, 'completed'],
      [apptIds[1], br['BR-DHK'], docIds[0], patientIds[3], today, 2, 'in_consultation'],
      [apptIds[2], br['BR-DHK'], docIds[0], patientIds[0], today, 3, 'waiting'],
      [apptIds[3], br['BR-DHK'], docIds[0], patientIds[7], today, 4, 'waiting'],
      [apptIds[5], br['BR-DHK'], docIds[1], patientIds[0], today, 1, 'waiting'],
      [apptIds[6], br['BR-DHK'], docIds[1], patientIds[2], today, 2, 'in_consultation'],
      [apptIds[7], br['BR-UTT'], docIds[3], patientIds[2], today, 1, 'waiting'],
      [apptIds[9], br['BR-CTG'], docIds[5], patientIds[4], today, 1, 'waiting'],
    ];

    for (const [aId, brId, dId, pId, qDate, serial, qStatus] of queueSeed) {
      await client.query(
        `INSERT INTO queue_entries (appointment_id, branch_id, doctor_id, patient_id, queue_date, serial_number, status, started_at, completed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7::varchar,
           CASE WHEN $7::varchar IN ('in_consultation','completed') THEN NOW() - INTERVAL '12 minutes' ELSE NULL END,
           CASE WHEN $7::varchar = 'completed' THEN NOW() - INTERVAL '2 minutes' ELSE NULL END)`,
        [aId, brId, dId, pId, qDate, serial, qStatus]
      );
    }

    const diagSeed = [
      [patientIds[0], br['BR-DHK'], testIds['LAB-CBC'], docIds[0], apptIds[2], 'approved', 'routine', 'WBC: 6.4, Hb: 13.1, Platelets: 245', 'All hematology parameters within normal reference limits.', false],
      [patientIds[3], br['BR-DHK'], testIds['LAB-HBA'], docIds[0], apptIds[1], 'under_review', 'urgent', 'HbA1c: 7.4%', 'Moderately elevated glycemic control; awaiting pathologist verification.', true],
      [patientIds[7], br['BR-DHK'], testIds['LAB-LIP'], docIds[0], apptIds[3], 'delivered', 'routine', 'Total: 228 mg/dL, LDL: 142 mg/dL, HDL: 44 mg/dL', 'Borderline high LDL cholesterol. Lifestyle modification advised.', true],
      [patientIds[1], br['BR-DHK'], testIds['CAR-ECG'], docIds[0], apptIds[0], 'approved', 'stat', 'HR 74 bpm, Sinus Rhythm', 'Normal sinus rhythm, no ischemic ST-T changes detected.', false],
      [patientIds[2], br['BR-UTT'], testIds['LAB-CBC'], docIds[3], apptIds[7], 'in_lab', 'urgent', null, null, false],
      [patientIds[5], br['BR-DHK'], testIds['RAD-CXR'], docIds[0], apptIds[4], 'sample_collected', 'routine', null, null, false],
      [patientIds[4], br['BR-CTG'], testIds['RAD-MRI'], docIds[5], apptIds[9], 'ordered', 'routine', null, null, false],
      [patientIds[7], br['BR-DHK'], testIds['LAB-TSH'], docIds[1], null, 'under_review', 'routine', 'TSH: 5.8 mIU/L', 'Mildly elevated TSH consistent with subclinical hypothyroidism.', true],
    ];

    for (const [patId, brId, tId, dId, aId, status, priority, val, summary, abnormal] of diagSeed) {
      const approvedBy = ['approved', 'delivered'].includes(status) ? userMap['pathologist@medcore.health'] : null;
      const res = await client.query(
        `INSERT INTO diagnostic_orders (
          patient_id, branch_id, test_id, ordered_by_doctor_id, appointment_id,
          status, priority, result_value, result_summary, is_abnormal,
          collected_by, collected_at, processed_by, processed_at,
          approved_by, approved_at, delivered_at
        ) VALUES (
          $1,$2,$3,$4,$5,$6::varchar,$7,$8,$9,$10,
          CASE WHEN $6::varchar <> 'ordered' THEN $11::uuid ELSE NULL END,
          CASE WHEN $6::varchar <> 'ordered' THEN NOW() - INTERVAL '3 hours' ELSE NULL END,
          CASE WHEN $6::varchar IN ('under_review','approved','delivered') THEN $11::uuid ELSE NULL END,
          CASE WHEN $6::varchar IN ('under_review','approved','delivered') THEN NOW() - INTERVAL '1 hour' ELSE NULL END,
          $12::uuid,
          CASE WHEN $6::varchar IN ('approved','delivered') THEN NOW() - INTERVAL '25 minutes' ELSE NULL END,
          CASE WHEN $6::varchar = 'delivered' THEN NOW() - INTERVAL '5 minutes' ELSE NULL END
        ) RETURNING id`,
        [patId, brId, tId, dId, aId, status, priority, val, summary, abnormal, userMap['lab@medcore.health'], approvedBy]
      );
      await client.query(
        `INSERT INTO diagnostic_order_events (order_id, from_status, to_status, actor_id, actor_name, note)
         VALUES ($1, NULL, $2, $3, $4, $5)`,
        [res.rows[0].id, status, userMap['lab@medcore.health'], 'Rafiqul Alam', `Initial status recorded: ${status}`]
      );
    }

    const invSeed = [
      { pat: patientIds[0], br: br['BR-DHK'], appt: apptIds[2], items: [['consultation', 'Cardiology Consultation - Dr. Tariq Hasan', 1, 1200], ['diagnostic', 'Complete Blood Count (CBC)', 1, 450]], discount: 150, paid: 1500, refund: 0, method: 'mobile_banking', daysAgo: 0 },
      { pat: patientIds[1], br: br['BR-DHK'], appt: apptIds[0], items: [['consultation', 'Cardiology Consultation - Dr. Tariq Hasan', 1, 1200], ['diagnostic', '12-Lead Electrocardiogram (ECG)', 1, 500]], discount: 0, paid: 1000, refund: 0, method: 'card', daysAgo: 0 },
      { pat: patientIds[3], br: br['BR-DHK'], appt: apptIds[1], items: [['consultation', 'Follow-up Consultation', 1, 1200], ['diagnostic', 'HbA1c (Glycated Hemoglobin)', 1, 750]], discount: 100, paid: 1850, refund: 0, method: 'cash', daysAgo: 1 },
      { pat: patientIds[7], br: br['BR-DHK'], appt: apptIds[3], items: [['diagnostic', 'Lipid Profile (Fasting)', 1, 950], ['diagnostic', 'TSH Thyroid Panel', 1, 650]], discount: 0, paid: 1600, refund: 200, method: 'card', daysAgo: 2 },
      { pat: patientIds[2], br: br['BR-UTT'], appt: apptIds[7], items: [['consultation', 'Pediatrics Consultation', 1, 850], ['diagnostic', 'Complete Blood Count (CBC)', 1, 450]], discount: 50, paid: 600, refund: 0, method: 'mobile_banking', daysAgo: 0 },
      { pat: patientIds[4], br: br['BR-CTG'], appt: apptIds[9], items: [['consultation', 'Neurology Consultation', 1, 1300], ['diagnostic', 'Brain MRI (Plain)', 1, 6500]], discount: 500, paid: 4000, refund: 0, method: 'bank_transfer', daysAgo: 1 },
      { pat: patientIds[5], br: br['BR-DHK'], appt: apptIds[4], items: [['consultation', 'Cardiology Follow-up', 1, 1200], ['diagnostic', 'Chest X-Ray (PA View)', 1, 600]], discount: 0, paid: 0, refund: 0, method: 'cash', daysAgo: 0 },
      { pat: patientIds[6], br: br['BR-CTG'], appt: null, items: [['diagnostic', 'Liver Function Test (LFT)', 1, 1100]], discount: 0, paid: 1100, refund: 0, method: 'cash', daysAgo: 3 },
      { pat: patientIds[1], br: br['BR-UTT'], appt: null, items: [['diagnostic', 'Lipid Profile (Fasting)', 1, 950]], discount: 0, paid: 950, refund: 0, method: 'card', daysAgo: 4 },
      { pat: patientIds[3], br: br['BR-CTG'], appt: null, items: [['consultation', 'Neurology Consultation', 1, 1300]], discount: 100, paid: 1200, refund: 0, method: 'mobile_banking', daysAgo: 5 },
    ];

    for (const inv of invSeed) {
      const subtotal = inv.items.reduce((sum, [, , qty, price]) => sum + qty * price, 0);
      const total = subtotal - inv.discount;
      const netPaid = inv.paid - inv.refund;
      const balance = Math.max(0, total - netPaid);
      const status =
        inv.refund > 0 && netPaid === 0
          ? 'refunded'
          : balance === 0
            ? 'paid'
            : netPaid > 0
              ? 'partial'
              : 'unpaid';

      const invRes = await client.query(
        `INSERT INTO invoices (
          patient_id, branch_id, appointment_id, subtotal, discount_type, discount_value,
          discount_amount, tax_amount, total_amount, paid_amount, refunded_amount,
          balance_due, status, created_by, created_at
        ) VALUES ($1,$2,$3,$4,'flat',$5,$5,0,$6,$7,$8,$9,$10,$11, NOW() - ($12 || ' days')::INTERVAL)
        RETURNING id`,
        [inv.pat, inv.br, inv.appt, subtotal, inv.discount, total, inv.paid, inv.refund, balance, status, userMap['finance@medcore.health'], String(inv.daysAgo)]
      );
      const invoiceId = invRes.rows[0].id;

      for (const [type, desc, qty, price] of inv.items) {
        await client.query(
          `INSERT INTO invoice_items (invoice_id, item_type, description, quantity, unit_price, line_total)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [invoiceId, type, desc, qty, price, qty * price]
        );
      }

      if (inv.paid > 0) {
        await client.query(
          `INSERT INTO payments (invoice_id, branch_id, amount, payment_method, reference_no, received_by, paid_at)
           VALUES ($1,$2,$3,$4,$5,$6, NOW() - ($7 || ' days')::INTERVAL)`,
          [invoiceId, inv.br, inv.paid, inv.method, `TXN-${Math.floor(100000 + Math.random() * 899999)}`, userMap['finance@medcore.health'], String(inv.daysAgo)]
        );
      }

      if (inv.refund > 0) {
        await client.query(
          `INSERT INTO refunds (invoice_id, branch_id, amount, reason, refund_method, processed_by)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [invoiceId, inv.br, inv.refund, 'Duplicate diagnostic fee adjustment', inv.method, userMap['finance@medcore.health']]
        );
      }
    }

    await client.query(
      `INSERT INTO doctor_schedule_blocks (doctor_id, branch_id, block_date, start_time, end_time, reason, created_by)
       VALUES ($1,$2,$3,'10:00','16:00','Attending emergency surgical procedure at partner hospital',$4)`,
      [docIds[4], br['BR-UTT'], today, userMap['admin@medcore.health']]
    );

    await client.query(
      `INSERT INTO notifications (recipient_user_id, patient_id, branch_id, category, title, message, channel)
       VALUES
         ($1, $2, $3, 'report_ready', 'CBC Report Approved & Ready', 'Your Complete Blood Count (CBC) report has been digitally approved by Dr. Kamal Uddin and is ready to download.', 'in_app'),
         ($4, $5, $6, 'schedule_change', 'Urgent Reschedule Required — Dr. Tahmina Akter', 'Dr. Tahmina Akter is unavailable today due to an emergency surgical procedure. Affected patients have been flagged for priority rescheduling.', 'sms_queued'),
         ($7, $8, $3, 'queue_alert', 'Lab Sample Awaiting Review', 'HbA1c (urgent) and TSH samples are currently pending pathologist verification.', 'in_app')`,
      [
        userMap['patient@medcore.health'], patientIds[0], br['BR-DHK'],
        userMap['reception@medcore.health'], patientIds[6], br['BR-UTT'],
        userMap['pathologist@medcore.health'], patientIds[3],
      ]
    );

    await client.query(
      `INSERT INTO audit_logs (actor_id, actor_name, actor_role, branch_id, entity_type, entity_id, action, reason, after_state)
       VALUES
         ($1, 'Dr. Kamal Uddin (Pathologist)', 'pathologist', $4, 'diagnostic_order', 'CBC-SAMPLE', 'APPROVE_REPORT', 'Verified normal hematology panel', '{"status":"approved","is_abnormal":false}'::jsonb),
         ($2, 'System Administrator', 'admin', $5, 'doctor_schedule', 'DOC-202', 'EMERGENCY_BLOCK', 'Attending emergency surgical procedure', '{"availability_status":"emergency_unavailable","affected_appointments":1}'::jsonb),
         ($3, 'Mehedi Hassan', 'accountant', $4, 'invoice', 'REFUND-ADJUST', 'ISSUE_REFUND', 'Duplicate diagnostic fee adjustment', '{"refunded_amount":200}'::jsonb)`,
      [userMap['pathologist@medcore.health'], userMap['admin@medcore.health'], userMap['finance@medcore.health'], br['BR-DHK'], br['BR-UTT']]
    );
  });

  console.log('[DB Seed] Seed completed successfully.');
  console.log('[DB Seed] Demo password for all accounts: MedCore@2026');
}

if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[DB Seed] Failed:', err);
      process.exit(1);
    });
}

module.exports = { seed };

