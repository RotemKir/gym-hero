import { useState, type KeyboardEvent } from 'react';
import { useParams } from 'react-router-dom';
import {
  activityTypeLabel,
  effectLabel,
  formatActivityDuration,
  formatLocalDateTime,
  STRENGTH_ACTIVITY_TYPE,
  zoneShares,
  type ActivityDetail,
} from '@gym-hero/shared';
import { Panel } from '../../ui/Panel.tsx';
import { nextTabIndex } from '../../ui/tabs.ts';
import { WorkoutTab } from '../workout/WorkoutTab.tsx';
import { useWorkout } from '../workout/use-workout.ts';
import { NoUserPicked } from '../users/NoUserPicked.tsx';
import { useCurrentUser } from '../users/use-current-user.ts';
import { useActivity } from './use-activity.ts';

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

type TabName = 'details' | 'workout';

const tabId = (name: TabName) => `tab-${name}`;
const panelId = (name: TabName) => `panel-${name}`;

type DetailsPanelProps = { data: ActivityDetail; tab: TabName; setTab: (tab: TabName) => void };

function DetailsPanel({ data, tab, setTab }: DetailsPanelProps) {
  const hasSets = data.type === STRENGTH_ACTIVITY_TYPE;
  const workout = useWorkout(data.id, hasSets);
  const tabs: TabName[] = ['details', 'workout'];
  const title = <h2 className="panel-title">{activityTypeLabel(data.type)}</h2>;

  const onKeyDown = (event: KeyboardEvent) => {
    const next = nextTabIndex(tabs.indexOf(tab), tabs.length, event.key);
    const target = next === null ? undefined : tabs[next];
    if (target) {
      event.preventDefault();
      setTab(target);
      document.getElementById(tabId(target))?.focus();
    }
  };

  const tabLabel = (name: TabName) => {
    if (name === 'details') {
      return 'Details';
    }
    return 'Workout';
  };

  return (
    <Panel className="panel-fill">
      {hasSets ? (
        <div className="title-row">
          {title}
          <span className="title-divider" aria-hidden="true" />
          <div className="tabs" role="tablist" onKeyDown={onKeyDown}>
            {tabs.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                className="tab"
                id={tabId(name)}
                aria-selected={tab === name}
                aria-controls={panelId(name)}
                tabIndex={tab === name ? 0 : -1}
                onClick={() => setTab(name)}
              >
                {tabLabel(name)}
              </button>
            ))}
          </div>
          {/* The region stays mounted, because a screen reader announces changes inside it and not a new one. */}
          <div className="status-region" role="status" aria-live="polite">
            <span
              className={workout.status.className}
              role={workout.status.isUrgent ? 'alert' : undefined}
              key={workout.status.key}
            >
              {workout.status.text}
            </span>
          </div>
        </div>
      ) : (
        title
      )}
      {tab === 'workout' && hasSets ? (
        <WorkoutTab controller={workout} panelId={panelId('workout')} tabId={tabId('workout')} />
      ) : (
        <div
          className="details-scroll"
          role={hasSets ? 'tabpanel' : undefined}
          id={hasSets ? panelId('details') : undefined}
          aria-labelledby={hasSets ? tabId('details') : undefined}
        >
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
      )}
    </Panel>
  );
}

export function ActivityDetailsPage() {
  const { id = '' } = useParams();
  const { userId, isLoading: isLoadingUser } = useCurrentUser();
  const { data, error, isPending } = useActivity(id);
  // Held here, so Previous and Next keep the chosen tab. Leaving the page resets it.
  const [tab, setTab] = useState<TabName>('details');

  if (!isLoadingUser && userId === null) {
    return (
      <Panel className="panel-fill">
        <NoUserPicked />
      </Panel>
    );
  }
  if (isLoadingUser || isPending) {
    return (
      <Panel className="panel-fill">
        <p className="empty-state">Loading...</p>
      </Panel>
    );
  }
  // The error toast tells the user. The page stays empty.
  if (error) {
    return <Panel className="panel-fill">{null}</Panel>;
  }

  // The key gives each activity a fresh panel, while the tab stays as chosen.
  return <DetailsPanel key={data.id} data={data} tab={tab} setTab={setTab} />;
}
