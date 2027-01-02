import { useId, useState, type CSSProperties } from 'react';
import { ExternalLink } from '../../components/ui';
import { LAO } from '../../rules/links';
import { inMinutes, TIER_ONE, worth } from '../../rules/rates';

/** One of ten pieces of the hour, with a small gap so the pieces can be counted. */
function piece(i: number): string {
  const [outer, inner, gap] = [96, 58, 1.6];
  const at = (radius: number, degrees: number) => {
    const turn = ((degrees - 90) * Math.PI) / 180;
    return `${(100 + radius * Math.cos(turn)).toFixed(2)} ${(100 + radius * Math.sin(turn)).toFixed(2)}`;
  };
  const [from, to] = [i * 36 + gap, (i + 1) * 36 - gap];
  // The inner edge is shorter, so its gap has to be wider in degrees to look the same.
  const extra = gap * (outer / inner - 1);
  return `M${at(outer, from)}A${outer} ${outer} 0 0 1 ${at(outer, to)}L${at(inner, to - extra)}A${inner} ${inner} 0 0 0 ${at(inner, from + extra)}Z`;
}

/** Explains what "0.4" means to someone who has never seen a lawyer's time sheet. */
export function HourDial() {
  const [pieces, setPieces] = useState(4);
  const slider = useId();
  const hours = pieces / 10;
  return (
    <figure className="dial" aria-labelledby={`${slider}-title`}>
      <figcaption id={`${slider}-title`}>What does “0.4” mean?</figcaption>
      <p>Lawyers bill in tenths of an hour. Each piece is six minutes.</p>
      <div className="dial-row">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => (
            <path key={i} d={piece(i)} className={i < pieces ? 'is-on' : undefined} />
          ))}
          <text x="100" y="116" textAnchor="middle">
            {hours.toFixed(1)}
          </text>
        </svg>
        <output htmlFor={slider}>
          <span>{inMinutes(hours)}</span>
          <span>{worth(hours)}</span>
        </output>
      </div>
      <input
        id={slider}
        type="range"
        min={1}
        max={10}
        value={pieces}
        aria-label="Hours"
        style={{ '--filled': `${((pieces - 1) / 9) * 100}%` } as CSSProperties}
        aria-valuetext={`${hours.toFixed(1)} hours, ${inMinutes(hours)}, ${worth(hours)}`}
        onChange={(event) => setPieces(Number(event.target.value))}
      />
      <p className="dial-foot">
        At ${TIER_ONE.rate.toFixed(2)} an hour, LAO’s current <ExternalLink href={LAO.rules}>Tier 1 rate</ExternalLink>.
      </p>
    </figure>
  );
}
