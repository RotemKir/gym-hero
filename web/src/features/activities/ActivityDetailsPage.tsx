import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import {
  activityTypeLabel,
  effectLabel,
  formatActivityDuration,
  formatLocalDateTime,
  zoneShares,
  type ActivityDetail,
} from '@gym-hero/shared';
import { Panel } from '../../ui/Panel.tsx';
import { fetchActivity } from './activities-api.ts';

const DASH = '-';

const withUnit = (value: number | null, unit: string) =>
  value === null ? DASH : unit ? `${value} ${unit}` : String(value);

function fields(activity: ActivityDetail): [string, string][] {
  return [
    ['Date', formatLocalDateTime(activity.startLocal)],
    ['Duration', formatActivityDuration(activity.durationS)],
    ['Calories', withUnit(activity.calories, '')],
    ['Active calories', withUnit(activity.activeCalories, '')],
    ['Average heart rate', withUnit(activity.avgHr, 'bpm')],
    ['Maximum heart rate', withUnit(activity.maxHr, 'bpm')],
    ['Sweat loss', withUnit(activity.sweatLossMl, 'ml')],
    ['Aerobic effect', effectLabel(activity.aerobicEffect) ?? DASH],
    ['Anaerobic effect', effectLabel(activity.anaerobicEffect) ?? DASH],
  ];
}

// m:ss, or h:mm:ss from an hour up, as in the grid.
const zoneTime = (seconds: number) => formatActivityDuration(seconds).replace(/^0:/, '');

function Zones({ zonesS }: { zonesS: ActivityDetail['hrZonesS'] }) {
  if (zonesS === null) {
    return <p className="empty-state">{DASH}</p>;
  }
  const shares = zoneShares(zonesS);
  return (
    <div className="zone-columns">
      {zonesS.map((seconds, index) => (
        <div className={`zone-column zone-${index + 1}`} key={index}>
          <span className="zone-column-name">Zone {index + 1}</span>
          <span className="zone-column-value">
            <span className="zone-column-time">{zoneTime(seconds)}</span>
            <span className="zone-column-share">{shares[index]}%</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function ActivityDetailsPage() {
  const { id = '' } = useParams();
  const { data, error, isPending } = useQuery({
    queryKey: ['activity', id],
    queryFn: () => fetchActivity(id),
    retry: false,
  });

  if (isPending) {
    return (
      <Panel className="panel-fill">
        <p className="empty-state">Loading...</p>
      </Panel>
    );
  }
  if (error) {
    return (
      <Panel className="panel-fill">
        <p className="error-message" role="alert">
          Could not load the activity: {error.message}
        </p>
      </Panel>
    );
  }

  return (
    <Panel className="panel-fill">
      <h2 className="panel-title">{activityTypeLabel(data.type)}</h2>
      <div className="details-scroll">
        <dl className="details-grid">
          {fields(data).map(([label, value]) => (
            <div
              className={value === DASH ? 'details-field details-field-missing' : 'details-field'}
              key={label}
            >
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <h3 className="details-section-title">Time in heart-rate zones</h3>
        <Zones zonesS={data.hrZonesS} />
      </div>
    </Panel>
  );
}
