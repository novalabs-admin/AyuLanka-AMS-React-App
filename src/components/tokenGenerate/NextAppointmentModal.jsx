import React from "react";
import Modal from "react-modal";
import moment from "moment";
import { Autocomplete, TextField } from "@mui/material";
import { estimatedEndTime } from "../common/appointmentTimes";
import {
  treatmentLabel,
  SectionCard,
  SegmentedControl,
  RequiredMark,
  ButtonSpinner,
  EstimatedFee,
  EstimatedEndTime,
} from "./tokenGenerateHelpers.jsx";

// The "Create Next Appointment" modal, opened from the Create/Edit Appointment modal's
// "Next Appointment" button once the current appointment has a chit no.
const NextAppointmentModal = ({
  isOpen,
  setIsNextAppointmentModalOpen,
  nextAppointmentData,
  setNextAppointmentData,
  nextAppBackendErrors,
  setNextAppBackendErrors,
  nextTokenError,
  nextTokensStatus,
  nextFieldError,
  nextEmployeeError,
  treatmentTypes,
  nextEstimatedFee,
  availableLocations,
  employees,
  canSubmitNext,
  isSubmittingNext,
  handleNextAppointmentTimeChange,
  handleNextAppointmentSubmit,
  dateToTimeValue,
  timeValueToDate,
}) => (
  <Modal
    isOpen={isOpen}
    onRequestClose={() => setIsNextAppointmentModalOpen(false)}
    className="Modal custom-modal rounded-4"
    overlayClassName="Overlay"
    contentLabel="Create Next Appointment"
  >
    <div className="modal-dialog modal-lg m-0 mw-100">
      <div
        className="modal-content custom-modal-content d-flex flex-column w-100 p-0 border-0 overflow-hidden text-start"
        style={{ maxHeight: "90vh" }}
      >
        <div className="modal-header custom-modal-header d-flex flex-wrap align-items-start gap-3 flex-shrink-0 px-3 py-3">
          <div>
            <h5 className="modal-title m-0 fs-5 fw-semibold">
              Create Next Appointment
            </h5>
            <div className="d-flex flex-wrap text-muted small mt-1">
              <span className="me-3">
                <i className="bi bi-person me-1" aria-hidden="true"></i>
                {nextAppointmentData.customerName}
              </span>
              <span>
                <i className="bi bi-telephone me-1" aria-hidden="true"></i>
                {nextAppointmentData.contactNo}
              </span>
            </div>
          </div>
          <div className="ms-auto" style={{ width: "15rem" }}>
            <div className="input-group">
              <label
                htmlFor="nextTokenNo"
                className="input-group-text bg-warning border-warning fw-semibold"
              >
                <i
                  className="bi bi-ticket-perforated me-2"
                  aria-hidden="true"
                ></i>
                Token
              </label>
              <input
                className={`form-control text-center fw-bold ${
                  nextTokenError || nextAppBackendErrors.tokenNo
                    ? "is-invalid"
                    : "border-warning"
                }`}
                type="text"
                inputMode="numeric"
                id="nextTokenNo"
                placeholder={
                  nextTokensStatus === "loading"
                    ? "Checking..."
                    : nextTokensStatus === "idle"
                      ? "Pick a time"
                      : "No free token"
                }
                value={nextAppointmentData.tokenNo ?? ""}
                onChange={(e) => {
                  setNextAppBackendErrors({});
                  setNextAppointmentData({
                    ...nextAppointmentData,
                    tokenNo: e.target.value.replace(/\D/g, ""),
                  });
                }}
              />
            </div>
            {(nextTokenError || nextAppBackendErrors.tokenNo) && (
              <div className="text-danger small mt-1">
                {nextTokenError || nextAppBackendErrors.tokenNo}
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-light btn-sm rounded-circle d-flex align-items-center justify-content-center ms-2 mt-1 p-0 flex-shrink-0"
            style={{ width: "2rem", height: "2rem" }}
            aria-label="Close"
            onClick={() => setIsNextAppointmentModalOpen(false)}
          >
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>

        <div className="flex-grow-1 overflow-auto bg-light px-3 pt-3">
          <SectionCard icon="bi-heart-pulse" title="Treatment">
            <label htmlFor="nextTreatmentTypeId" className="form-label">
              Treatment Type(s) <RequiredMark />
            </label>
            <Autocomplete
              multiple
              id="nextTreatmentTypeId"
              size="small"
              // login.css sets `button { width: 100% }`, which stacks these icons
              slotProps={{
                clearIndicator: { className: "w-auto" },
                popupIndicator: { className: "w-auto" },
              }}
              options={treatmentTypes}
              getOptionLabel={treatmentLabel}
              value={treatmentTypes.filter((type) =>
                nextAppointmentData.treatmentTypeId.includes(type.id),
              )}
              onChange={(event, value) => {
                const ids = value.map((v) => v.id);
                setNextAppointmentData({
                  ...nextAppointmentData,
                  treatmentTypeId: ids,
                  endTime: estimatedEndTime(
                    nextAppointmentData.startTime,
                    treatmentTypes,
                    ids,
                  ),
                });
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  variant="outlined"
                  error={!!nextFieldError("treatmentTypeId")}
                  placeholder={
                    nextAppointmentData.treatmentTypeId.length
                      ? ""
                      : "Select treatment type(s)"
                  }
                />
              )}
            />
            {nextFieldError("treatmentTypeId") && (
              <div className="next-field-error text-danger small mt-1">
                {nextFieldError("treatmentTypeId")}
              </div>
            )}
            {nextAppointmentData.treatmentTypeId.length > 0 && (
              <EstimatedFee amount={nextEstimatedFee} />
            )}
          </SectionCard>

          <SectionCard icon="bi-calendar-event" title="Date &amp; Time">
            <div className="row g-3">
              <div className="col-md-4">
                <label htmlFor="nextScheduleDate" className="form-label">
                  Schedule Date <RequiredMark />
                </label>
                <div className="input-group">
                  <span className="input-group-text bg-white">
                    <i className="bi bi-calendar3" aria-hidden="true"></i>
                  </span>
                  <input
                    type="date"
                    id="nextScheduleDate"
                    className={`form-control ${nextFieldError("scheduleDate") ? "is-invalid" : ""}`}
                    value={
                      nextAppointmentData.scheduleDate
                        ? moment(nextAppointmentData.scheduleDate).format(
                            "YYYY-MM-DD",
                          )
                        : ""
                    }
                    onChange={(e) =>
                      setNextAppointmentData({
                        ...nextAppointmentData,
                        scheduleDate: e.target.value
                          ? moment(e.target.value, "YYYY-MM-DD").toDate()
                          : null,
                      })
                    }
                  />
                </div>
                {nextFieldError("scheduleDate") && (
                  <div className="next-field-error text-danger small mt-1">
                    {nextFieldError("scheduleDate")}
                  </div>
                )}
              </div>
              <div className="col-md-4">
                <label htmlFor="nextStartTime" className="form-label">
                  Start Time <RequiredMark />
                </label>
                <input
                  type="time"
                  id="nextStartTime"
                  className={`form-control ${nextFieldError("startTime") ? "is-invalid" : ""}`}
                  value={dateToTimeValue(nextAppointmentData.startTime)}
                  onChange={(e) =>
                    handleNextAppointmentTimeChange(
                      timeValueToDate(
                        e.target.value,
                        nextAppointmentData.scheduleDate,
                      ),
                      "startTime",
                    )
                  }
                  required
                />
                {nextFieldError("startTime") && (
                  <div className="next-field-error text-danger small mt-1">
                    {nextFieldError("startTime")}
                  </div>
                )}
              </div>
              <div className="col-md-4">
                <EstimatedEndTime
                  id="nextEndTime"
                  start={nextAppointmentData.startTime}
                  end={nextAppointmentData.endTime}
                  hasTreatments={
                    nextAppointmentData.treatmentTypeId.length > 0
                  }
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard icon="bi-geo-alt" title="Location &amp; Staff">
            <div className="row g-3">
              <div className="col-md-6">
                <div className="form-label">Location Type</div>
                <SegmentedControl
                  name="nextLocationType"
                  label="Location Type"
                  options={[
                    { value: "1", label: "Prime Care" },
                    { value: "2", label: "Elite Care" },
                  ]}
                  value={nextAppointmentData.locationType}
                  onChange={(value) =>
                    setNextAppointmentData({
                      ...nextAppointmentData,
                      locationType: value,
                    })
                  }
                />
              </div>
              {nextAppointmentData.locationType == "2" && (
                <div className="col-md-6">
                  <label htmlFor="nextLocationId" className="form-label">
                    Treatment Location
                  </label>
                  <select
                    id="nextLocationId"
                    className="form-select"
                    value={nextAppointmentData.locationId}
                    onChange={(e) =>
                      setNextAppointmentData({
                        ...nextAppointmentData,
                        locationId: e.target.value,
                      })
                    }
                  >
                    <option value="">Select Treatment Location</option>
                    {availableLocations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div
                className={
                  nextAppointmentData.locationType == "2"
                    ? "col-12"
                    : "col-md-6"
                }
              >
                <label htmlFor="nextEmployeeId" className="form-label">
                  Employee
                </label>
                <select
                  className={`form-select ${nextEmployeeError ? "is-invalid" : ""}`}
                  id="nextEmployeeId"
                  value={nextAppointmentData.employeeId}
                  onChange={(e) =>
                    setNextAppointmentData({
                      ...nextAppointmentData,
                      employeeId: e.target.value,
                    })
                  }
                  required
                >
                  <option value="">Select an Employee</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employeeNumber} - {emp.callingName}
                    </option>
                  ))}
                </select>
                {nextEmployeeError && (
                  // shown as a toast; this copy is for screen readers, which skip
                  // everything behind an open window
                  <div className="visually-hidden" role="alert">
                    {nextEmployeeError}
                  </div>
                )}
              </div>
              <div className="col-12">
                <div className="form-check form-switch mb-0">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    role="switch"
                    id="followUpNeed"
                    checked={nextAppointmentData.isNeededToFollowUp}
                    onChange={(e) =>
                      setNextAppointmentData({
                        ...nextAppointmentData,
                        isNeededToFollowUp: e.target.checked,
                      })
                    }
                  />
                  <label
                    className="form-check-label fw-semibold text-danger"
                    htmlFor="followUpNeed"
                  >
                    Follow Up Need
                  </label>
                </div>
              </div>
            </div>
          </SectionCard>
        </div>

        <div className="d-flex justify-content-end gap-2 px-3 py-3 border-top flex-shrink-0">
          <button
            type="button"
            className="btn btn-outline-secondary w-auto"
            onClick={() => setIsNextAppointmentModalOpen(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-success w-auto fw-semibold"
            onClick={handleNextAppointmentSubmit}
            disabled={!canSubmitNext}
          >
            {isSubmittingNext ? (
              <ButtonSpinner />
            ) : (
              <i className="bi bi-check-lg me-2" aria-hidden="true"></i>
            )}
            Create Next Appointment
          </button>
        </div>
      </div>
    </div>
  </Modal>
);

export default NextAppointmentModal;
