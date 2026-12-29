// Look and behaviour shared by the three appointment schedulers (Elite Care, Prime Care, Channeling)
import React from "react";
import { isWithinWorkingHours } from "./appointmentTimes";
import "./schedulerCalendar.css";

export const STATUS_COLORS = {
  unassigned: "#5f6b7a",
  noEmployee: "#c62828",
  noToken: "#c45c00",
  booked: "#1565c0",
  completed: "#1b7f3b",
};

const LEGEND = [
  [STATUS_COLORS.unassigned, "No token, no employee"],
  [STATUS_COLORS.noEmployee, "Token, no employee"],
  [STATUS_COLORS.noToken, "Employee, no token"],
  [STATUS_COLORS.booked, "Token and employee"],
  [STATUS_COLORS.completed, "Completed"],
];

export const schedulerCalendarProps = {
  slotMinTime: "07:00:00",
  slotMaxTime: "23:00:00",
  slotDuration: "00:15:00",
  slotLabelInterval: "01:00",
  slotEventOverlap: false, // overlapping appointments sit side by side instead of covering each other
  eventMaxStack: 2, // more than 2 at once collapse into a "+N" list, so each card stays readable
  eventMinHeight: 22, // room for the name line; taller cards show more (see the CSS)
  defaultTimedEventDuration: "00:15:00",
  eventDurationEditable: false, // resizing was never saved, so do not offer it
  eventTimeFormat: { hour: "numeric", minute: "2-digit", hour12: true },
  height: "auto", // the whole day is laid out on the page (no inner scrollbars); room names stick to the top
  nowIndicator: true,
  eventAllow: (dropInfo) =>
    isWithinWorkingHours(dropInfo.start) && isWithinWorkingHours(dropInfo.end),
};

export const SchedulerLegend = () => (
  <div className="scheduler-legend">
    {LEGEND.map(([color, label]) => (
      <span key={label}>
        <i style={{ background: color }} />
        {label}
      </span>
    ))}
  </div>
);

// Announced while refreshAppointments/handleDatesSet is reloading events. The visual shimmer
// itself is pure CSS (.scheduler-grid--loading .fc-timegrid-body::after in schedulerCalendar.css),
// scoped to FullCalendar's own grid-body element so it can never cover the toolbar or room-name
// header above it.
export const SchedulerSkeleton = () => (
  <span className="visually-hidden" role="status">
    Loading appointments...
  </span>
);

export function SchedulerEvent({ event, timeText }) {
  const { tokenNo, employeeName, treatmentTypes, contactNo } = event.extendedProps;
  // Plain text (not HTML): these values are typed by users
  const details = [
    event.title,
    timeText,
    tokenNo && `Token: ${tokenNo}`,
    contactNo && `Contact: ${contactNo}`,
    employeeName && `Employee: ${employeeName}`,
    treatmentTypes && `Treatments: ${treatmentTypes}`,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div className="scheduler-event" data-tooltip-id="eventTooltip" data-tooltip-content={details}>
      <div className="scheduler-event-title">
        {tokenNo ? <span className="scheduler-event-token">{tokenNo}</span> : null}
        {event.title}
      </div>
      <div className="scheduler-event-line">
        {timeText}
        {employeeName ? ` · ${employeeName}` : ""}
      </div>
      {treatmentTypes ? <div className="scheduler-event-line">{treatmentTypes}</div> : null}
    </div>
  );
}
