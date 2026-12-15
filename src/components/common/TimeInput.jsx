import React from "react";
import { formatSuggestion, suggestedMinutes, workingHoursError } from "./appointmentTimes";

// Native <input type="time">: clock popup plus typing, any minute (not just 15-min steps).
// Takes and returns Date objects (only the time part matters) like the react-datepicker it replaces.
// A time outside working hours is flagged under the field, with a one-click fix for AM typed instead of PM.
const toValue = (d) =>
  d
    ? `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
    : "";

function TimeInput({ value, onChange, baseDate, allowClear = false, className = "form-control", ...rest }) {
  const setTime = (h, m) => {
    const d = new Date(value || baseDate || new Date());
    d.setHours(h, m, 0, 0);
    onChange(d);
  };

  const handleChange = (e) => {
    if (!e.target.value) {
      // Required times (start/end) ignore a cleared field; optional "actual" times may be emptied
      if (allowClear) onChange(null);
      return;
    }
    const [h, m] = e.target.value.split(":").map(Number);
    setTime(h, m);
  };

  // Older records may hand over an "HH:mm:ss" string instead of a Date
  const dateValue = typeof value === "string" && value ? new Date(`1970-01-01T${value}`) : value;
  const error = workingHoursError(dateValue);
  const suggestion = suggestedMinutes(dateValue);

  return (
    <>
      <input
        type="time"
        className={`${className}${error ? " is-invalid" : ""}`}
        value={toValue(dateValue)}
        onChange={handleChange}
        min="07:00"
        max="23:00"
        {...rest}
      />
      {error && (
        <div className="invalid-feedback d-block" role="alert">
          {error}
          {suggestion !== null && !rest.disabled && (
            <button
              type="button"
              className="btn btn-link btn-sm p-0 ms-1 w-auto align-baseline"
              onClick={() => setTime(Math.floor(suggestion / 60), suggestion % 60)}
            >
              Use {formatSuggestion(suggestion)}
            </button>
          )}
        </div>
      )}
    </>
  );
}

export default TimeInput;
