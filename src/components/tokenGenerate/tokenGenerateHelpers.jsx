import React from "react";
import moment from "moment";

// "Name - CODE - Rs. 1400" label for a treatment type option
export const treatmentLabel = (option) =>
  [
    option.name,
    option.treatmentShortCode,
    option.unitPrice != null && option.unitPrice !== ""
      ? `Rs. ${option.unitPrice}`
      : null,
  ]
    .filter(Boolean)
    .join(" - ");

// Insert a space before each inner capital, e.g. "ContactAttempt" -> "Contact Attempt"
export const formatActionType = (actionType) =>
  actionType?.replace(/([a-z])([A-Z])/g, "$1 $2") || actionType;

// Calling Name, else Username, else Full Name
export const formatEmployeeName = (employee) =>
  employee?.callingName ||
  employee?.username ||
  employee?.fullName ||
  "Someone";

// Icon + Bootstrap color for each log actionType, shown as the timeline's dot
const TIMELINE_META = {
  Created: { icon: "bi-plus-lg", color: "text-bg-success" },
  Updated: { icon: "bi-pencil", color: "text-bg-primary" },
  ContactAttempt: { icon: "bi-telephone", color: "text-bg-warning" },
  TokenIssued: { icon: "bi-ticket-perforated", color: "text-bg-dark" },
  Rescheduled: { icon: "bi-arrow-repeat", color: "text-bg-info" },
  Deleted: { icon: "bi-trash", color: "text-bg-danger" },
  EmployeeAssigned: { icon: "bi-person-check", color: "text-bg-success" },
  EmployeeDetached: { icon: "bi-person-dash", color: "text-bg-secondary" },
  SecondaryEmployeeAssigned: {
    icon: "bi-person-plus",
    color: "text-bg-success",
  },
  ActualTimeRecorded: { icon: "bi-clock", color: "text-bg-primary" },
  SecondaryActualTimeRecorded: { icon: "bi-clock", color: "text-bg-primary" },
  RoomChanged: { icon: "bi-door-open", color: "text-bg-warning" },
};
export const getTimelineMeta = (actionType) =>
  TIMELINE_META[actionType] || {
    icon: "bi-clock-history",
    color: "text-bg-secondary",
  };

// Look of each token status, shared by the grid and the summary cards above it
export const TOKEN_STATUS = {
  free: {
    label: "Available",
    btn: "btn-light border text-secondary",
    icon: "bi-ticket-perforated",
    iconColor: "bg-light text-secondary border",
  },
  booked: {
    label: "Booked",
    btn: "btn-warning",
    icon: "bi-calendar-check",
    iconColor: "text-bg-warning",
  },
  issued: {
    label: "Token Issued",
    btn: "btn-success",
    icon: "bi-check2-circle",
    iconColor: "text-bg-success",
  },
  followUp: {
    label: "Follow Up",
    btn: "btn-danger",
    icon: "bi-flag",
    iconColor: "text-bg-danger",
  },
};
export const getTokenStatus = (booked) => {
  if (!booked) return "free";
  if (booked.chitNo) return "issued";
  return booked.isNeededToFollowUp == true ? "followUp" : "booked";
};

// White card with an icon heading, one per group of fields in the modals
export const SectionCard = ({ icon, title, children }) => (
  <section className="card border-0 shadow-sm mb-3">
    <div className="card-body">
      <h6 className="d-flex align-items-center gap-2 fw-semibold mb-3">
        <i className={`bi ${icon} text-primary`} aria-hidden="true"></i>
        {title}
      </h6>
      {children}
    </div>
  </section>
);

// Segmented radio buttons; `value` may be a number or a string
export const SegmentedControl = ({
  name,
  label,
  options,
  value,
  disabled,
  onChange,
}) => (
  <div className="btn-group w-100" role="group" aria-label={label}>
    {options.map((option) => (
      <React.Fragment key={option.value}>
        <input
          type="radio"
          className="btn-check"
          name={name}
          id={`${name}-${option.value}`}
          value={option.value}
          checked={String(value) === option.value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
        <label
          className="btn btn-outline-primary d-flex align-items-center justify-content-center"
          htmlFor={`${name}-${option.value}`}
        >
          {option.label}
        </label>
      </React.Fragment>
    ))}
  </div>
);

export const RequiredMark = () => <span className="text-danger">*</span>;

// spinner-grow, because TokenGenerate.css forces its own colors on .spinner-border
export const ButtonSpinner = () => (
  <span className="spinner-grow spinner-grow-sm me-2" aria-hidden="true"></span>
);

// For a "Rescheduled" log entry, name the other side of the move relative to whichever
// appointment is currently being viewed: where it went (viewing the old slot) or where it
// came from (viewing the new one).
export const formatRescheduleDetail = (log, viewedAppointmentId) => {
  if (log.actionType !== "Rescheduled" || viewedAppointmentId == null)
    return "";
  const viewedId = parseInt(viewedAppointmentId, 10);
  if (log.appointmentScheduleId === viewedId && log.relatedTokenNo != null) {
    return ` \u2192 Token ${log.relatedTokenNo} on ${moment(log.relatedScheduleDate).format("YYYY-MM-DD")}`;
  }
  if (
    log.relatedAppointmentScheduleId === viewedId &&
    log.fromTokenNo != null
  ) {
    return ` \u2190 Token ${log.fromTokenNo} on ${moment(log.fromScheduleDate).format("YYYY-MM-DD")}`;
  }
  return "";
};

// For any other entry (not the "Rescheduled" bridge itself), names the appointment it actually
// belongs to when that isn't the one being viewed - i.e. it was carried over from an older,
// now-rescheduled-away appointment earlier in the chain.
export const formatLogOrigin = (log, viewedAppointmentId) => {
  if (log.actionType === "Rescheduled" || viewedAppointmentId == null)
    return null;
  const viewedId = parseInt(viewedAppointmentId, 10);
  if (log.appointmentScheduleId === viewedId || log.fromTokenNo == null)
    return null;
  return `Token ${log.fromTokenNo} on ${moment(log.fromScheduleDate).format("YYYY-MM-DD")}`;
};

export const EstimatedFee = ({ amount }) => (
  <div className="d-flex justify-content-between align-items-center mt-3 px-3 py-2 bg-success bg-opacity-10 border border-success border-opacity-25 rounded-3">
    <span>
      <i className="bi bi-cash-coin text-success me-2" aria-hidden="true"></i>
      Estimated Fee <small className="text-muted">(may vary)</small>
    </span>
    <strong className="text-success">
      Rs.{" "}
      {amount.toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}
    </strong>
  </div>
);

// Read-only end of the booking: what will be saved, worked out from the start time and the treatments
export const EstimatedEndTime = ({ id, start, end, hasTreatments }) => {
  const show = !!end && hasTreatments;
  const minutes = show ? Math.round((end - start) / 60000) : 0;
  const duration = [
    minutes >= 60 && `${Math.floor(minutes / 60)} h`,
    minutes % 60 > 0 && `${minutes % 60} min`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <label htmlFor={id} className="form-label">
        Estimated End Time
      </label>
      <input
        type="text"
        id={id}
        className="form-control bg-light fw-semibold"
        value={show ? moment(end).format("h:mm A") : ""}
        placeholder="--:-- --"
        readOnly
      />
      {duration && <div className="form-text">Duration {duration}</div>}
    </>
  );
};

// The API returns soft-deleted children too; a deleted next appointment must not block creating a new one.
export const activeChildAppointments = (children) =>
  (children || []).filter((c) => c.isDeleted !== true);

// Fresh "Create Next Appointment" form; a function so scheduleDate is today at the time of use
export const emptyNextAppointment = () => ({
  customerName: "",
  customerId: "",
  contactNo: "",
  locationType: "1",
  locationId: "",
  treatmentTypeId: [],
  scheduleDate: new Date(),
  employeeId: "",
  startTime: null,
  endTime: null,
  isNeededToFollowUp: false,
});
