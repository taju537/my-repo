import { useState } from 'react';
import { getDoctorVisual } from '../lib/doctorMedia';

export default function DoctorAvatar({
  doctor,
  index = null,
  size = 'md',
  shape = 'rounded',
  className = '',
}) {
  const [failed, setFailed] = useState(false);
  const visual = getDoctorVisual(doctor, index);

  const sizeClass =
    size === 'xs'
      ? 'w-9 h-9 text-xs'
      : size === 'sm'
      ? 'w-14 h-14 text-sm'
      : size === 'md'
      ? 'w-20 h-20 text-lg'
      : size === 'lg'
      ? 'w-24 h-24 text-xl'
      : 'w-28 h-28 sm:w-32 sm:h-32 text-2xl';

  const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';

  if (failed) {
    return (
      <div
        className={`${sizeClass} ${radiusClass} bg-gradient-to-br ${visual.gradientClass} flex items-center justify-center font-bold shrink-0 select-none ${className}`}
      >
        {visual.initials}
      </div>
    );
  }

  return (
    <img
      src={visual.photoUrl}
      alt={doctor?.full_name || 'Doctor'}
      onError={() => setFailed(true)}
      className={`${sizeClass} ${radiusClass} object-cover object-top bg-[#E8F3F1] shrink-0 ${className}`}
    />
  );
}
