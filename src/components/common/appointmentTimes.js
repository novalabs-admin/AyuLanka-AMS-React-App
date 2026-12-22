// Clinic working hours, the schedulers' time axis. No appointment or actual time may fall outside them.
export const DAY_START_MINUTES = 7 * 60; // 7:00 AM
export const DAY_END_MINUTES = 23 * 60; // 11:00 PM

// Minutes after midnight of a Date or an "HH:mm[:ss]" string (both are used in the appointment forms)
const toMinutes = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value.getHours() * 60 + value.getMinutes();
  const [hours, minutes] = String(value).split(":").map(Number);
  return hours * 60 + minutes;
};

const to12h = (minutes) => {
  const hours = Math.floor(minutes / 60);
  return `${((hours + 11) % 12) + 1}:${String(minutes % 60).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
};

const inHours = (minutes) => minutes >= DAY_START_MINUTES && minutes <= DAY_END_MINUTES;

export const isWithinWorkingHours = (value) => {
  const minutes = toMinutes(value);
  return minutes === null || inHours(minutes);
};

// The usual mistake is AM for PM (12:10 AM typed for noon): the same clock time 12 hours away, if that one is valid
export const suggestedMinutes = (value) => {
  const minutes = toMinutes(value);
  if (minutes === null || inHours(minutes)) return null;
  const flipped = (minutes + 12 * 60) % (24 * 60);
  return inHours(flipped) ? flipped : null;
};

export const workingHoursError = (value) => {
  if (isWithinWorkingHours(value)) return null;
  const suggestion = suggestedMinutes(value);
  return (
    `${to12h(toMinutes(value))} is outside working hours (7:00 AM - 11:00 PM).` +
    (suggestion === null ? "" : ` Did you mean ${to12h(suggestion)}?`)
  );
};

export const formatSuggestion = to12h;

const SESSIONS = [
  ["startTime", "Start Time", "endTime", "End Time"],
  ["actualStartTime", "Actual Start Time", "actualEndTime", "Actual End Time"],
  ["actualSecondStartTime", "Second Actual Start Time", "actualSecondEndTime", "Second Actual End Time"],
];

// Every problem with the times of an appointment form, as messages (empty when it can be saved)
export const appointmentTimeErrors = (data) => {
  const errors = [];
  SESSIONS.forEach(([startKey, startLabel, endKey, endLabel]) => {
    const problems = [
      [startLabel, workingHoursError(data[startKey])],
      [endLabel, workingHoursError(data[endKey])],
    ].filter(([, problem]) => problem);
    problems.forEach(([label, problem]) => errors.push(`${label}: ${problem}`));

    // Equal times are allowed: a treatment type may have no duration
    const start = toMinutes(data[startKey]);
    const end = toMinutes(data[endKey]);
    if (!problems.length && start !== null && end !== null && end < start) {
      errors.push(`${endLabel} is earlier than ${startLabel}.`);
    }
  });
  return errors;
};

// Where an appointment's card sits: the actual times when entered, the booked ones otherwise. It ends
// when the secondary employee finished, or with the primary session when there is no secondary time.
export const cardTimes = (appointment) => {
  const day = appointment.scheduleDate.split("T")[0];
  const at = (time) => new Date(`${day}T${time}`);
  const start = at(appointment.actualFromTime || appointment.fromTime);
  let primary = at(appointment.actualToTime || appointment.toTime);
  if (!appointment.actualToTime && appointment.actualFromTime) {
    // started but not finished: assume the booked length
    primary = new Date(start.getTime() + (at(appointment.toTime) - at(appointment.fromTime)));
  }
  const secondary = appointment.actualToTimeSecond && at(appointment.actualToTimeSecond);
  return { start, end: secondary > start ? secondary : primary, primaryMs: primary - start };
};

// End of the primary session of a card. A drag saves this as the booked end, never the secondary's time.
export const primaryEnd = (event) => new Date(event.start.getTime() + event.extendedProps.primaryMs);

// Booked end of a new appointment: the start plus the selected treatments' durations
export const estimatedEndTime = (start, treatmentTypes, selectedIds) => {
  if (!start) return null;
  const minutes = treatmentTypes
    .filter((type) => selectedIds.includes(type.id))
    .reduce((sum, type) => sum + (type.durationHours || 0) * 60 + (type.durationMinutes || 0), 0);
  return new Date(start.getTime() + minutes * 60000);
};
