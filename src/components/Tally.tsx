import React from 'react';

interface TallyProps {
  count: number;
  limit?: number;
  className?: string;
}

export const Tally: React.FC<TallyProps> = ({ count, limit, className = '' }) => {
  if (limit !== undefined && limit > 0) {
    const isOver = count > limit;
    const isAtLimit = count === limit;
    const isWarn = count === limit - 1 && limit > 1;

    let modifier = '';
    if (isOver || isAtLimit) {
      modifier = 'cells--over';
    } else if (isWarn) {
      modifier = 'cells--warn';
    }

    const cells = Array.from({ length: limit }, (_, i) => {
      const isUsed = i < count;
      return (
        <i
          key={i}
          className={isUsed ? 'is-used' : ''}
        />
      );
    });

    return (
      <span
        className={`cells ${modifier} ${className}`}
        aria-hidden="true"
        title={`${count} / ${limit}`}
      >
        {cells}
        {count > limit && (
          <span
            className="caption t-danger mono"
            style={{ fontWeight: 700, marginLeft: 'var(--sp-1)' }}
          >
            +{count - limit}
          </span>
        )}
      </span>
    );
  }

  // Limit yoksa: el çetelesi (5'li gruplar)
  if (count <= 0) {
    return null;
  }

  const fullGroups = Math.floor(count / 5);
  const remainder = count % 5;

  const groups = [];
  for (let g = 0; g < fullGroups; g++) {
    groups.push(
      <span key={`group-${g}`} className="tally__g">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    );
  }

  if (remainder > 0) {
    const remainderLines = Array.from({ length: remainder }, (_, i) => (
      <i key={`rem-${i}`} />
    ));
    groups.push(
      <span key="remainder" className="tally__g">
        {remainderLines}
      </span>
    );
  }

  return (
    <span className={`tally ${className}`} aria-hidden="true" title={`${count}`}>
      {groups}
    </span>
  );
};
