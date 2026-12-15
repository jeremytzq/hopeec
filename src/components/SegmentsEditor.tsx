import type { Segment, TeamAssignment } from "../types";
import { uid } from "../types";
import { chainSecondServiceTimes, chainTimes, displayTime } from "../utils/time";
import { RichTextEditor } from "./RichTextEditor";

type Props = {
  segments: Segment[];
  startTime: string;
  secondStartTime?: string;
  twoServices: boolean;
  teams: string[];
  onChange: (segments: Segment[]) => void;
  onStartTimeChange: (t: string) => void;
  onSecondStartTimeChange: (t: string) => void;
  onTwoServicesChange: (two: boolean) => void;
};

export default function SegmentsEditor({
  segments,
  startTime,
  secondStartTime,
  twoServices,
  teams,
  onChange,
  onStartTimeChange,
  onSecondStartTimeChange,
  onTwoServicesChange,
}: Props) {
  const { times, endTime } = chainTimes(startTime, segments);
  const second = twoServices ? chainSecondServiceTimes(secondStartTime, segments) : null;
  const totalMin = segments.reduce((s, seg) => s + seg.durationMin, 0);

  function update(id: string, patch: Partial<Segment>) {
    onChange(segments.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function move(index: number, dir: -1 | 1) {
    const next = [...segments];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  function remove(id: string) {
    onChange(segments.filter((s) => s.id !== id));
  }

  function addSegment() {
    onChange([...segments, { id: uid(), program: "", durationMin: 5, assignments: [] }]);
  }

  function addAssignment(segId: string) {
    const seg = segments.find((s) => s.id === segId);
    if (!seg) return;
    const assignment: TeamAssignment = { id: uid(), team: teams[0] || "", action: "" };
    update(segId, { assignments: [...seg.assignments, assignment] });
  }

  function updateAssignment(segId: string, assignmentId: string, patch: Partial<TeamAssignment>) {
    const seg = segments.find((s) => s.id === segId);
    if (!seg) return;
    update(segId, {
      assignments: seg.assignments.map((a) => (a.id === assignmentId ? { ...a, ...patch } : a)),
    });
  }

  function removeAssignment(segId: string, assignmentId: string) {
    const seg = segments.find((s) => s.id === segId);
    if (!seg) return;
    update(segId, { assignments: seg.assignments.filter((a) => a.id !== assignmentId) });
  }

  return (
    <div className="editor-block">
      <div className="row wrap">
        <div className="service-count-field">
          <span>Services</span>
          <div className="service-count" role="group" aria-label="Number of services">
            <button type="button" className={twoServices ? "" : "active"} aria-pressed={!twoServices} onClick={() => onTwoServicesChange(false)}>
              1 service
            </button>
            <button type="button" className={twoServices ? "active" : ""} aria-pressed={twoServices} onClick={() => onTwoServicesChange(true)}>
              2 services
            </button>
          </div>
        </div>
        <label>
          Service start time
          <input type="time" value={startTime} onChange={(e) => onStartTimeChange(e.target.value)} />
        </label>
        {twoServices && (
          <label>
            <span className="caption-row">
              Second service start
              {second && (
                <button type="button" className="link small" onClick={() => onSecondStartTimeChange("")}>
                  Clear
                </button>
              )}
            </span>
            <input
              type="time"
              value={secondStartTime ?? ""}
              onChange={(e) => onSecondStartTimeChange(e.target.value)}
            />
          </label>
        )}
        <span className="muted">
          Ends {displayTime(endTime)}
          {second ? <> · Second service ends {displayTime(second.endTime)}</> : null}
          {" "}· {totalMin} min total
        </span>
      </div>

      <div className="table-scroll">
        <table className="simple-table segments-table">
          <thead>
            <tr>
              <th className="col-time">1st Svc</th>
              {second && <th className="col-time-2">2nd Svc</th>}
              <th className="col-min">Min</th>
              <th className="col-program">Programme</th>
              <th className="col-assign">Team assignments</th>
              <th className="col-actions"></th>
            </tr>
          </thead>
          <tbody>
            {segments.map((seg, i) => (
              <tr key={seg.id}>
                <td className="time-cell col-time">{displayTime(times[i])}</td>
                {second && <td className="time-cell col-time-2">{displayTime(second.times[i])}</td>}
                <td className="col-min">
                  <input
                    className="duration-input"
                    type="number"
                    min={0}
                    value={seg.durationMin}
                    onChange={(e) => update(seg.id, { durationMin: parseInt(e.target.value, 10) || 0 })}
                  />
                </td>
                <td className="col-program">
                  <input
                    className="program-input"
                    placeholder="e.g. Praise & Worship (Live)"
                    value={seg.program}
                    onChange={(e) => update(seg.id, { program: e.target.value })}
                  />
                </td>
                <td className="col-assign">
                  {seg.assignments.map((a) => (
                    <div className="assignment-row" key={a.id}>
                      <select value={a.team} onChange={(e) => updateAssignment(seg.id, a.id, { team: e.target.value })}>
                        {teams.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                      <RichTextEditor
                        compact
                        placeholder="Action required"
                        value={a.action}
                        onChange={(html) => updateAssignment(seg.id, a.id, { action: html })}
                      />
                      <button type="button" className="danger small" onClick={() => removeAssignment(seg.id, a.id)}>✕</button>
                    </div>
                  ))}
                  <button type="button" className="link small" onClick={() => addAssignment(seg.id)}>+ assign a team</button>
                </td>
                <td className="actions-cell col-actions">
                  <div className="row-actions">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === segments.length - 1}>↓</button>
                    <button type="button" className="danger small" onClick={() => remove(seg.id)}>✕</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={addSegment}>+ Add programme item</button>
    </div>
  );
}
