// Visual enrichment helper for doctor portraits, ratings, distance labels, and clean previews.
// Every image gracefully falls back to a crisp gradient initials avatar if offline.

const PORTRAITS = [
  'https://images.pexels.com/photos/5452293/pexels-photo-5452293.jpeg?auto=compress&cs=tinysrgb&w=600',
  'https://images.pexels.com/photos/5215024/pexels-photo-5215024.jpeg?auto=compress&cs=tinysrgb&w=600',
  'https://images.pexels.com/photos/5452201/pexels-photo-5452201.jpeg?auto=compress&cs=tinysrgb&w=600',
  'https://images.pexels.com/photos/5327585/pexels-photo-5327585.jpeg?auto=compress&cs=tinysrgb&w=600',
  'https://images.pexels.com/photos/5327656/pexels-photo-5327656.jpeg?auto=compress&cs=tinysrgb&w=600',
  'https://images.pexels.com/photos/5452268/pexels-photo-5452268.jpeg?auto=compress&cs=tinysrgb&w=600',
];

export const HERO_DOCTORS_IMAGE =
  'https://images.pexels.com/photos/5214958/pexels-photo-5214958.jpeg?auto=compress&cs=tinysrgb&w=1000';

export const BANNER_DOCTOR_IMAGE =
  'https://images.pexels.com/photos/5215024/pexels-photo-5215024.jpeg?auto=compress&cs=tinysrgb&w=600';

const RATINGS = ['4.9', '4.8', '4.7', '4.9', '4.7', '4.8'];
const DISTANCES = ['800m away', '1.2km away', '1.5km away', '2.0km away', '2.4km away', '3.1km away'];

const AVATAR_GRADIENTS = [
  'from-[#D6EFEA] to-[#BCE3DC] text-[#0F5F57]',
  'from-[#E5E0FF] to-[#D1C8FF] text-[#4132B0]',
  'from-[#E0F2FE] to-[#BAE6FD] text-[#0C4A6E]',
  'from-[#FEF3C7] to-[#FDE68A] text-[#78350F]',
  'from-[#FCE7F3] to-[#FBCFE8] text-[#831843]',
  'from-[#E0E7FF] to-[#C7D2FE] text-[#312E81]',
];

function hashIndex(seed, mod) {
  const s = String(seed || '0');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % mod;
}

export function getDoctorVisual(doctor, index = null) {
  const idx = index !== null ? index % PORTRAITS.length : hashIndex(doctor?.doctor_code || doctor?.full_name, PORTRAITS.length);
  const name = doctor?.full_name || 'Doctor';
  const cleanName = name.replace(/^Dr\.?\s+/i, '');
  const initials = cleanName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return {
    photoUrl: PORTRAITS[idx],
    rating: doctor?.rating || RATINGS[idx % RATINGS.length],
    distance: doctor?.distance || DISTANCES[idx % DISTANCES.length],
    gradientClass: AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length],
    initials: initials || 'DR',
    about:
      doctor?.about ||
      `${name} is a board-certified ${doctor?.specialty || 'specialist'} (${doctor?.qualifications || 'MBBS, FCPS'}) dedicated to evidence-based diagnosis, compassionate patient communication, and timely follow-up care across MedCore diagnostic centers.`,
  };
}

// Fallback showcase doctors so public browsing pages stay visually complete
// even if the local PostgreSQL password hasn't been configured yet.
export const SHOWCASE_DOCTORS = [
  {
    id: 'demo-doc-1',
    doctor_code: 'DOC-101',
    full_name: 'Dr. Tariq Hasan',
    specialty: 'Cardiologist',
    qualifications: 'MBBS, FCPS, MD (Cardiology)',
    room_number: '302',
    consultation_fee: 1200,
    avg_consult_minutes: 15,
    availability_status: 'available',
    branch_name: 'MedCore Central — Dhanmondi',
    branch_code: 'BR-DHK',
    waiting_count: 3,
    shift_start: '09:00',
    shift_end: '17:00',
  },
  {
    id: 'demo-doc-2',
    doctor_code: 'DOC-102',
    full_name: 'Dr. Nusrat Chowdhury',
    specialty: 'Internal Medicine',
    qualifications: 'MBBS, MRCP (UK)',
    room_number: '204',
    consultation_fee: 900,
    avg_consult_minutes: 12,
    availability_status: 'in_consultation',
    branch_name: 'MedCore Central — Dhanmondi',
    branch_code: 'BR-DHK',
    waiting_count: 2,
    shift_start: '09:00',
    shift_end: '16:00',
  },
  {
    id: 'demo-doc-3',
    doctor_code: 'DOC-103',
    full_name: 'Dr. Mahfuzul Haque',
    specialty: 'Orthopedist',
    qualifications: 'MBBS, MS (Ortho)',
    room_number: '405',
    consultation_fee: 1000,
    avg_consult_minutes: 20,
    availability_status: 'available',
    branch_name: 'MedCore Central — Dhanmondi',
    branch_code: 'BR-DHK',
    waiting_count: 1,
    shift_start: '10:00',
    shift_end: '18:00',
  },
  {
    id: 'demo-doc-4',
    doctor_code: 'DOC-201',
    full_name: 'Dr. Imran Kabir',
    specialty: 'Pediatrician',
    qualifications: 'MBBS, DCH, FCPS',
    room_number: '108',
    consultation_fee: 850,
    avg_consult_minutes: 12,
    availability_status: 'available',
    branch_name: 'MedCore North — Uttara',
    branch_code: 'BR-UTT',
    waiting_count: 1,
    shift_start: '09:30',
    shift_end: '17:30',
  },
  {
    id: 'demo-doc-5',
    doctor_code: 'DOC-202',
    full_name: 'Dr. Tahmina Akter',
    specialty: 'Gynecologist',
    qualifications: 'MBBS, FCPS (OBGYN)',
    room_number: '212',
    consultation_fee: 1100,
    avg_consult_minutes: 18,
    availability_status: 'emergency_unavailable',
    unavailable_reason: 'Attending emergency surgical procedure at partner hospital',
    branch_name: 'MedCore North — Uttara',
    branch_code: 'BR-UTT',
    waiting_count: 0,
    shift_start: '10:00',
    shift_end: '16:00',
  },
  {
    id: 'demo-doc-6',
    doctor_code: 'DOC-301',
    full_name: 'Dr. Sadia Afrin',
    specialty: 'Neurologist',
    qualifications: 'MBBS, MD (Neurology)',
    room_number: '301',
    consultation_fee: 1300,
    avg_consult_minutes: 20,
    availability_status: 'available',
    branch_name: 'MedCore Coastal — Agrabad',
    branch_code: 'BR-CTG',
    waiting_count: 2,
    shift_start: '09:00',
    shift_end: '17:00',
  },
];

export const HEALTH_ARTICLES = [
  {
    id: 'art-1',
    title: 'Understanding Your CBC Blood Report in 3 Minutes',
    tag: 'Diagnostics',
    date: 'Dec 20, 2026',
    readTime: '5 min read',
  },
  {
    id: 'art-2',
    title: 'Preventive Heart Checkups: When to See a Cardiologist',
    tag: 'Cardiology',
    date: 'Dec 18, 2026',
    readTime: '4 min read',
  },
  {
    id: 'art-3',
    title: 'How Live Queue Tracking Reduces Waiting Room Stress',
    tag: 'Care Guide',
    date: 'Dec 12, 2026',
    readTime: '3 min read',
  },
];
