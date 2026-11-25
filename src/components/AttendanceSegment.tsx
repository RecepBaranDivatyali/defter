import React from 'react';
import type { AttendanceStatus } from '../domain';
import { STRINGS } from '../strings';

interface AttendanceSegmentProps {
  status?: AttendanceStatus;
  isFuture?: boolean;
  name: string;
  onChange: (status: AttendanceStatus) => void;
  onClear: () => void;
  className?: string;
}

const OPTIONS: {
  status: AttendanceStatus;
  label: string;
}[] = [
  { status: 'attended', label: STRINGS.attendance.statusAttended },
  { status: 'absent', label: STRINGS.attendance.statusAbsent },
  { status: 'excused', label: STRINGS.attendance.statusExcused },
  { status: 'cancelled', label: STRINGS.attendance.statusCancelled },
];

export const AttendanceSegment: React.FC<AttendanceSegmentProps> = ({
  status,
  isFuture = false,
  name,
  onChange,
  onClear,
  className = '',
}) => {
  const handleClick = (optStatus: AttendanceStatus) => {
    if (status === optStatus) {
      onClear();
    } else {
      onChange(optStatus);
    }
  };

  return (
    <div
      className={`seg ${className}`}
      role="radiogroup"
      aria-label="Devamsızlık Durumu"
    >
      {OPTIONS.map((opt) => {
        const isChecked = status === opt.status;
        // B-06 kuralı: Gelecek oturumlarda yalnızca cancelled (İptal) seçilebilir
        const isDisabled = isFuture && opt.status !== 'cancelled';

        return (
          <label
            key={opt.status}
            className="seg__opt"
            data-status={opt.status}
            title={
              isDisabled
                ? STRINGS.attendance.statusNotYet
                : isChecked
                  ? STRINGS.attendance.clearAttendance
                  : opt.label
            }
          >
            <input
              type="radio"
              name={name}
              value={opt.status}
              checked={isChecked}
              disabled={isDisabled}
              onClick={(e) => {
                e.stopPropagation();
                if (!isDisabled) {
                  handleClick(opt.status);
                }
              }}
              onChange={() => {
                // Radio tıklandığında yukarıdaki onClick tetiklenir
              }}
            />
            <span>{opt.label}</span>
          </label>
        );
      })}
    </div>
  );
};
