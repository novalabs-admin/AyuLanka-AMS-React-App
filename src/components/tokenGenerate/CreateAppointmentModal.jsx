import React from "react";
import Modal from "react-modal";
import CreatableSelect from "react-select/creatable";
import { Autocomplete, TextField } from "@mui/material";
import moment from "moment";
import {
  treatmentLabel,
  SectionCard,
  SegmentedControl,
  RequiredMark,
  ButtonSpinner,
  EstimatedFee,
  EstimatedEndTime,
  formatActionType,
  formatEmployeeName,
  getTimelineMeta,
  formatRescheduleDetail,
  formatLogOrigin,
  activeChildAppointments,
} from "./tokenGenerateHelpers.jsx";

// The "Create / Edit Appointment" modal: Location Type, customer/treatment/schedule fields,
// Time Line history, the Reschedule panel, and the footer actions (Delete/Reschedule/Next
// Appointment/Issue Token/Create|Update).
const CreateAppointmentModal = ({
  isOpen,
  closeModalAndReset,
  appointmentData,
  setAppointmentData,
  backendErrors,
  handleTokenNumberChange,
  locationType,
  setLocationType,
  handleSubmit,
  handleInputChange,
  eliteAppointments,
  selectedEliteAppointment,
  setSelectedEliteAppointment,
  setStartTime,
  setEndTime,
  setSelectedEventId,
  formErrors,
  isLoadingPatients,
  patientOptions,
  handlePatientSearch,
  setNewCustomerName,
  setNewCustomerPhone,
  setNewCustomerCity,
  setNewCustomerRemark,
  setNewCustomerCountry,
  setNewCustomerIsForeigner,
  setShowCreateModal,
  treatmentTypes,
  handleMultipleTreatmentTypeChange,
  estimatedFee,
  employeeClashError,
  employees,
  startTime,
  endTime,
  handleTimeChange,
  dateToTimeValue,
  timeValueToDate,
  contactReasons,
  appointmentLogs,
  isRescheduleSectionOpen,
  setIsRescheduleSectionOpen,
  rescheduleData,
  setRescheduleData,
  showRescheduleTokenError,
  rescheduleTokenError,
  rescheduleError,
  isSubmittingReschedule,
  handleConfirmReschedule,
  handleCancelReschedule,
  closeModal,
  isClickedHandleSubmit,
  openNextAppointmentModal,
  setIsConfirmIssueOpen,
}) => (
  <Modal
    isOpen={isOpen}
    onRequestClose={closeModalAndReset}
    className="Modal custom-modal rounded-4"
    closeTimeoutMS={300}
    overlayClassName="Overlay"
    contentLabel={appointmentData.id ? "Edit Appointment" : "Create Appointment"}
  >
    <div className="modal-dialog modal-lg m-0 mw-100">
      <div
        className="modal-content custom-modal-content d-flex flex-column w-100 p-0 border-0 overflow-hidden text-start"
        style={{ maxHeight: "90vh" }}
      >
        <div className="modal-header custom-modal-header d-flex flex-wrap align-items-center gap-2 flex-shrink-0 px-3 py-3">
          <h5 className="modal-title m-0 fs-5 fw-semibold text-nowrap">
            {appointmentData.id ? "Edit Appointment" : "Create Appointment"}
          </h5>
          {appointmentData.chitNo != null && (
            <span className="badge rounded-pill text-bg-success">
              Chit No: {appointmentData.chitNo}
            </span>
          )}
          <div className="ms-auto">
            <div className="input-group">
              <label
                htmlFor="tokenNo"
                className="input-group-text bg-warning border-warning fw-semibold"
              >
                <i
                  className="bi bi-ticket-perforated me-2"
                  aria-hidden="true"
                ></i>
                Token
              </label>
              <input
                className={`form-control text-center fs-5 fw-bold flex-grow-0 ${backendErrors.tokenNo ? "is-invalid" : "border-warning"}`}
                style={{ width: "6rem" }}
                type="text"
                id="tokenNo"
                name="tokenNo"
                value={appointmentData.tokenNo}
                onChange={handleTokenNumberChange}
              />
            </div>
            {backendErrors.tokenNo && (
              <div className="text-danger small mt-1">
                {backendErrors.tokenNo}
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-light btn-sm rounded-circle d-flex align-items-center justify-content-center ms-2 p-0 flex-shrink-0"
            style={{ width: "2rem", height: "2rem" }}
            aria-label="Close"
            onClick={closeModalAndReset}
          >
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>

        <div className="px-3 py-3 border-bottom flex-shrink-0">
          <div className="form-label">
            Location Type <RequiredMark />
          </div>
          <div className="d-flex flex-column flex-md-row gap-2">
            <SegmentedControl
              name="locationType"
              label="Location Type"
              options={[
                { value: "1", label: "Prime Care" },
                { value: "2", label: "Elite Care (Existing)" },
                { value: "3", label: "Elite Care (New)" },
              ]}
              value={locationType}
              disabled={!!appointmentData.id}
              onChange={setLocationType}
            />
            {appointmentData.id && (
              <button
                type="button"
                onClick={(e) => handleSubmit(e, false, true)}
                className="btn btn-outline-secondary w-auto text-nowrap"
                disabled={appointmentData.chitNo == null}
              >
                <i className="bi bi-geo-alt me-2" aria-hidden="true"></i>
                Change Location
              </button>
            )}
          </div>

          {locationType == "2" && !appointmentData.id && (
            <div className="mt-3">
              <label htmlFor="eliteAppointments" className="form-label">
                Select Existing Appointment <RequiredMark />
              </label>
              <select
                id="eliteAppointments"
                className="form-select"
                value={selectedEliteAppointment?.id || ""}
                onChange={(e) => {
                  const appt = eliteAppointments.find(
                    (a) => a.id === parseInt(e.target.value),
                  );
                  setSelectedEliteAppointment(appt);
                  if (appt) {
                    // auto-fill appointment form
                    if (appt) {
                      let startTime = null;
                      if (appt.fromTime) {
                        const [h, m, s] = appt.fromTime
                          .split(":")
                          .map(Number);
                        startTime = new Date(appt.scheduleDate);
                        startTime.setHours(h, m, s, 0);
                      }

                      let endTime = null;
                      if (appt.toTime) {
                        const [h, m, s] = appt.toTime.split(":").map(Number);
                        endTime = new Date(appt.scheduleDate);
                        endTime.setHours(h, m, s, 0);
                      }
                      setAppointmentData({
                        ...appointmentData,
                        id: appt.id,
                        customerName: appt.customerName,
                        customerId: appt.customerId,
                        contactNo: appt.contactNo,
                        scheduleDate: new Date(appt.scheduleDate),
                        startTime: startTime,
                        endTime: endTime,
                        locationId: appt.locationId,
                        actualStartTime: appt.actualFromTime,
                        actualEndTime: appt.actualToTime,
                        actualSecondStartTime: appt.actualFromTimeSecond,
                        actualSecondEndTime: appt.actualToTimeSecond,
                        employeeId: appt.employeeId
                          ? appt.employeeId.toString()
                          : 0,
                        secondaryEmployeeId: appt.secondaryEmployeeId
                          ? appt.secondaryEmployeeId.toString()
                          : 0,
                        doctorEmployeeId: appt.doctorEmployeeId
                          ? appt.doctorEmployeeId.toString()
                          : 0,
                        remarks: appt.remarks,
                        treatmentTypeId: appt.appointmentTreatments
                          ? appt.appointmentTreatments.map(
                              (t) => t.treatmentTypeId,
                            )
                          : [],
                        appoinmentTreatments: appt.appointmentTreatments || [],
                        childAppointments: activeChildAppointments(
                          appt.childAppointments,
                        ),
                        IsNeededToFollowUp: appt.isNeededToFollowUp,
                        isPatientContacted: appt.isPatientContacted,
                      });
                      setStartTime(startTime);
                      setEndTime(endTime);
                      setSelectedEventId(appt.id);
                    }
                  }
                }}
              >
                <option value="">-- Select Appointment --</option>
                {eliteAppointments.map((appt) => (
                  <option key={appt.id} value={appt.id}>
                    {appt.customerName} - {appt.scheduleDate}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {(locationType == "1" ||
          locationType == "3" ||
          (locationType == "2" && selectedEliteAppointment)) && (
          <form
            onSubmit={handleSubmit}
            className="d-flex flex-column flex-grow-1 overflow-hidden"
          >
            <div className="flex-grow-1 overflow-auto bg-light px-3 pt-3">
              <SectionCard icon="bi-person" title="Customer">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label htmlFor="customerName" className="form-label">
                      Customer Name <RequiredMark />
                    </label>
                    <CreatableSelect
                      inputId="customerName"
                      placeholder="Search or create customer..."
                      isClearable
                      isLoading={isLoadingPatients}
                      options={patientOptions}
                      value={
                        appointmentData.customerId
                          ? {
                              value: appointmentData.customerId,
                              label: `${appointmentData.customerName}`,
                            }
                          : null
                      }
                      onInputChange={(value) => {
                        handlePatientSearch(value);
                        return value;
                      }}
                      formatCreateLabel={(input) =>
                        `➕ Create customer "${input}"`
                      }
                      onChange={(selected) => {
                        if (!selected) {
                          console.log("selectedddddddd", selected);
                          setAppointmentData((prev) => ({
                            ...prev,
                            customerName: "",
                            customerId: "",
                            contactNo: "",
                          }));
                          return;
                        }

                        // NEW CUSTOMER → open modal
                        if (selected.__isNew__) {
                          setNewCustomerName(selected.label);
                          setNewCustomerPhone("");
                          setNewCustomerCity(null);
                          setNewCustomerRemark("");
                          setNewCustomerCountry(null);
                          setNewCustomerIsForeigner(false);
                          setShowCreateModal(true);
                          return;
                        }

                        // EXISTING CUSTOMER
                        setAppointmentData((prev) => ({
                          ...prev,
                          customerName: selected.customerName,
                          customerId: selected.customerId,
                          contactNo: selected.contactNo,
                        }));
                      }}
                      classNamePrefix="react-select"
                    />
                    {formErrors.customerName && (
                      <div className="text-danger small mt-1">
                        Customer name is required
                      </div>
                    )}
                  </div>

                  <div className="col-md-6">
                    <label htmlFor="contactNo" className="form-label">
                      Contact Number <RequiredMark />
                    </label>
                    <div className="input-group">
                      <span className="input-group-text bg-white">
                        <i
                          className="bi bi-telephone text-muted"
                          aria-hidden="true"
                        ></i>
                      </span>
                      <input
                        className={`form-control ${formErrors.contactNo ? "is-invalid" : ""}`}
                        type="text"
                        id="contactNo"
                        name="contactNo"
                        value={appointmentData.contactNo}
                        onChange={handleInputChange}
                        required
                      />
                    </div>
                    {formErrors.contactNo && (
                      <div className="text-danger small mt-1">
                        Contact number is not valid
                      </div>
                    )}
                  </div>
                </div>
              </SectionCard>

              <SectionCard icon="bi-heart-pulse" title="Treatment">
                <label htmlFor="treatmentTypeId" className="form-label">
                  Treatment Type(s) <RequiredMark />
                </label>
                <Autocomplete
                  multiple
                  id="treatmentTypeId"
                  size="small"
                  // login.css sets `button { width: 100% }`, which stacks these icons
                  slotProps={{
                    clearIndicator: { className: "w-auto" },
                    popupIndicator: { className: "w-auto" },
                  }}
                  options={treatmentTypes}
                  getOptionLabel={treatmentLabel}
                  value={treatmentTypes.filter((type) =>
                    appointmentData.treatmentTypeId.includes(type.id),
                  )} // Selected values
                  onChange={(event, value) =>
                    handleMultipleTreatmentTypeChange(event, value)
                  } // Pass the selected values directly
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      variant="outlined"
                      placeholder={
                        appointmentData.treatmentTypeId.length
                          ? ""
                          : "Select treatment type(s)"
                      }
                      error={!!formErrors.treatmentTypeId}
                      required
                    />
                  )}
                />
                {formErrors.treatmentTypeId && (
                  <div className="text-danger small mt-1">
                    Select at least one treatment type
                  </div>
                )}
                {appointmentData.treatmentTypeId.length > 0 && (
                  <EstimatedFee amount={estimatedFee} />
                )}
              </SectionCard>

              <SectionCard icon="bi-calendar-event" title="Schedule">
                <div className="row g-3">
                  <div className="col-12">
                    <label htmlFor="employeeId" className="form-label">
                      Employee
                    </label>
                    <div className="input-group">
                      <select
                        className={`form-select ${employeeClashError ? "is-invalid" : ""}`}
                        id="employeeId"
                        name="employeeId"
                        value={appointmentData.employeeId}
                        onChange={handleInputChange}
                        required
                      >
                        <option value="">Select an Employee</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.employeeNumber} - {emp.callingName}
                          </option>
                        ))}
                      </select>
                      {appointmentData.employeeId && (
                        <button
                          type="button"
                          className="btn btn-outline-danger"
                          title="Detach employee"
                          onClick={() =>
                            setAppointmentData({
                              ...appointmentData,
                              employeeId: "",
                            })
                          }
                        >
                          <i
                            className="bi bi-person-dash"
                            aria-hidden="true"
                          ></i>{" "}
                          Detach
                        </button>
                      )}
                    </div>
                    {employeeClashError && (
                      <div className="visually-hidden" role="alert">
                        {employeeClashError}
                      </div>
                    )}
                  </div>
                  <div className="col-md-4">
                    <label htmlFor="scheduleDate" className="form-label">
                      Schedule Date <RequiredMark />
                    </label>
                    <div className="input-group">
                      <span className="input-group-text bg-white">
                        <i className="bi bi-calendar3" aria-hidden="true"></i>
                      </span>
                      <input
                        type="date"
                        id="scheduleDate"
                        className={`form-control ${formErrors.scheduleDate ? "is-invalid" : ""}`}
                        value={
                          appointmentData.scheduleDate
                            ? moment(appointmentData.scheduleDate).format(
                                "YYYY-MM-DD",
                              )
                            : ""
                        }
                        onChange={(e) => {
                          const date = e.target.value
                            ? moment(e.target.value, "YYYY-MM-DD").toDate()
                            : null;
                          setAppointmentData({
                            ...appointmentData,
                            scheduleDate: date,
                            startTime: null,
                            endTime: null,
                          });
                          setStartTime(null);
                          setEndTime(null);
                        }}
                        // Changing the date/time of an existing appointment must go through
                        // Reschedule (frees the old token, requires a reason, logs the move) —
                        // not a silent Update that leaves no trail.
                        disabled={appointmentData.id != null}
                      />
                    </div>
                    {formErrors.scheduleDate && (
                      <div className="text-danger small mt-1">
                        Schedule Date is invalid
                      </div>
                    )}
                  </div>
                  <div className="col-md-4">
                    <label htmlFor="startTime" className="form-label">
                      Start Time <RequiredMark />
                    </label>
                    <input
                      type="time"
                      id="startTime"
                      className={`form-control ${formErrors.startTime ? "is-invalid" : ""}`}
                      value={dateToTimeValue(startTime)}
                      onChange={(e) =>
                        handleTimeChange(
                          timeValueToDate(
                            e.target.value,
                            appointmentData.scheduleDate,
                          ),
                          "startTime",
                        )
                      }
                      disabled={appointmentData.id != null}
                    />
                    {formErrors.startTime && (
                      <div className="text-danger small mt-1">
                        Start Time is invalid
                      </div>
                    )}
                  </div>
                  <div className="col-md-4">
                    <EstimatedEndTime
                      id="endTime"
                      start={appointmentData.startTime}
                      end={appointmentData.endTime}
                      hasTreatments={
                        appointmentData.treatmentTypeId?.length > 0
                      }
                    />
                  </div>
                </div>
              </SectionCard>

              <SectionCard icon="bi-chat-left-text" title="Other">
                <div className="row g-3">
                  <div className="col-12">
                    <label htmlFor="contactReasonId" className="form-label">
                      Contact Reason
                    </label>
                    <select
                      className="form-select"
                      id="contactReasonId"
                      name="contactReasonId"
                      value={appointmentData.contactReasonId || ""}
                      onChange={(e) =>
                        setAppointmentData({
                          ...appointmentData,
                          contactReasonId: e.target.value
                            ? parseInt(e.target.value, 10)
                            : null,
                        })
                      }
                    >
                      <option value="">
                        Select if this save follows a patient call
                      </option>
                      {contactReasons.map((reason) => (
                        <option key={reason.id} value={reason.id}>
                          {reason.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-12">
                    <label htmlFor="remarks" className="form-label">
                      Remarks
                    </label>
                    <textarea
                      className="form-control"
                      id="remarks"
                      name="remarks"
                      value={appointmentData.remarks}
                      onChange={handleInputChange}
                      rows="2" // Number of visible rows in textarea
                      placeholder="Enter any remarks or additional information"
                    />
                  </div>
                  <div className="col-12">
                    <div className="form-check form-switch mb-0">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        role="switch"
                        id="isPatientContacted"
                        checked={appointmentData.isPatientContacted}
                        onChange={(e) =>
                          setAppointmentData({
                            ...appointmentData,
                            isPatientContacted: e.target.checked,
                          })
                        }
                      />
                      <label
                        className="form-check-label fw-semibold"
                        htmlFor="isPatientContacted"
                      >
                        Patient Contacted
                      </label>
                    </div>
                  </div>
                </div>
              </SectionCard>

              {appointmentData.id && appointmentLogs.length > 0 && (
                <SectionCard icon="bi-clock-history" title="Time Line">
                  {[...appointmentLogs].reverse().map((log, index) => {
                    const meta = getTimelineMeta(log.actionType);
                    const origin = formatLogOrigin(log, appointmentData.id);
                    const isLast = index === appointmentLogs.length - 1;
                    return (
                      <div key={log.id} className="d-flex gap-3">
                        <div className="d-flex flex-column flex-shrink-0">
                          <span
                            className={`badge rounded-circle p-2 ${meta.color}`}
                          >
                            <i
                              className={`bi ${meta.icon}`}
                              aria-hidden="true"
                            ></i>
                          </span>
                          {!isLast && (
                            <span className="vr flex-grow-1 mx-auto"></span>
                          )}
                        </div>
                        <div className={`small ${isLast ? "" : "pb-3"}`}>
                          <div>
                            <strong>
                              {formatEmployeeName(log.performedByEmployee)}
                            </strong>
                            {" - "}
                            {formatActionType(log.actionType)}
                            {log.contactReason
                              ? `: ${log.contactReason.name}`
                              : ""}
                            {log.remark ? ` (${log.remark})` : ""}
                            {formatRescheduleDetail(log, appointmentData.id)}
                            {origin && (
                              <span className="badge rounded-pill bg-light text-secondary border fw-normal ms-2">
                                {origin}
                              </span>
                            )}
                          </div>
                          <div className="text-muted">
                            {moment(log.performedDate).format(
                              "YYYY-MM-DD h:mm A",
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </SectionCard>
              )}
            </div>

            {isRescheduleSectionOpen && (
              <div className="px-3 py-3 border-top border-warning border-2 flex-shrink-0">
                <h6 className="d-flex align-items-center gap-2 fw-semibold mb-3">
                  <i className="bi bi-arrow-repeat" aria-hidden="true"></i>
                  Reschedule to a New Slot
                </h6>
                <div className="row g-3">
                  <div className="col-md-4">
                    <label htmlFor="rescheduleDate" className="form-label">
                      New Date
                    </label>
                    <div className="input-group">
                      <span className="input-group-text bg-white">
                        <i className="bi bi-calendar3" aria-hidden="true"></i>
                      </span>
                      <input
                        type="date"
                        id="rescheduleDate"
                        className="form-control"
                        value={
                          rescheduleData.scheduleDate
                            ? moment(rescheduleData.scheduleDate).format(
                                "YYYY-MM-DD",
                              )
                            : ""
                        }
                        onChange={(e) =>
                          setRescheduleData((prev) => ({
                            ...prev,
                            scheduleDate: e.target.value
                              ? moment(e.target.value, "YYYY-MM-DD").toDate()
                              : null,
                            startTime: null,
                            tokenNo: "",
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <label
                      htmlFor="rescheduleStartTime"
                      className="form-label"
                    >
                      New Start Time
                    </label>
                    <input
                      type="time"
                      id="rescheduleStartTime"
                      className="form-control"
                      value={dateToTimeValue(rescheduleData.startTime)}
                      onChange={(e) =>
                        setRescheduleData((prev) => ({
                          ...prev,
                          startTime: timeValueToDate(
                            e.target.value,
                            prev.scheduleDate,
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="col-md-4">
                    <label htmlFor="rescheduleTokenNo" className="form-label">
                      New Token No
                    </label>
                    <input
                      type="text"
                      id="rescheduleTokenNo"
                      className={`form-control ${showRescheduleTokenError ? "is-invalid" : ""}`}
                      value={rescheduleData.tokenNo}
                      onChange={(e) =>
                        setRescheduleData((prev) => ({
                          ...prev,
                          tokenNo: e.target.value,
                        }))
                      }
                    />
                    {showRescheduleTokenError && (
                      <div className="text-danger small mt-1">
                        {rescheduleTokenError}
                      </div>
                    )}
                  </div>
                </div>
                {rescheduleError && (
                  <div
                    className="alert alert-danger py-2 small mt-3 mb-0"
                    role="alert"
                  >
                    {rescheduleError}
                  </div>
                )}
                <div className="d-flex flex-wrap gap-2 mt-3">
                  <button
                    type="button"
                    className="btn btn-warning w-auto"
                    disabled={isSubmittingReschedule}
                    onClick={handleConfirmReschedule}
                  >
                    {isSubmittingReschedule && <ButtonSpinner />}
                    Confirm Reschedule
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-danger w-auto"
                    onClick={handleCancelReschedule}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="d-flex flex-wrap align-items-center justify-content-end gap-2 px-3 py-3 border-top flex-shrink-0">
              {/* These only apply to a saved appointment */}
              {appointmentData.id && (
                <>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="btn btn-outline-danger w-auto me-auto"
                    disabled={
                      !appointmentData.id ||
                      appointmentData.chitNo != null ||
                      isClickedHandleSubmit ||
                      isRescheduleSectionOpen
                    }
                  >
                    <i className="bi bi-trash me-2" aria-hidden="true"></i>
                    Delete
                  </button>
                  <button
                    type="button"
                    className={`btn btn-warning w-auto ${isRescheduleSectionOpen ? "active" : ""}`}
                    aria-expanded={isRescheduleSectionOpen}
                    disabled={
                      !appointmentData.id ||
                      appointmentData.chitNo != null ||
                      isRescheduleSectionOpen
                    }
                    onClick={() => setIsRescheduleSectionOpen((open) => !open)}
                  >
                    <i className="bi bi-arrow-repeat me-2" aria-hidden="true"></i>
                    Reschedule
                  </button>
                  <button
                    type="button"
                    className="btn btn-info w-auto"
                    disabled={
                      appointmentData.chitNo == null ||
                      appointmentData.childAppointments?.length > 0 ||
                      isRescheduleSectionOpen
                    }
                    onClick={() => openNextAppointmentModal()}
                  >
                    <i
                      className="bi bi-calendar-plus me-2"
                      aria-hidden="true"
                    ></i>
                    Next Appointment
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsConfirmIssueOpen(true)}
                    className="btn btn-primary w-auto fw-semibold"
                    disabled={
                      !appointmentData.id ||
                      appointmentData.chitNo != null ||
                      isClickedHandleSubmit ||
                      isRescheduleSectionOpen
                    }
                  >
                    <i
                      className="bi bi-ticket-perforated me-2"
                      aria-hidden="true"
                    ></i>
                    Issue Token
                  </button>
                </>
              )}
              <button
                onClick={(e) => handleSubmit(e, false, false)}
                className="btn btn-success w-auto fw-semibold"
                disabled={isClickedHandleSubmit || isRescheduleSectionOpen}
              >
                {isClickedHandleSubmit ? (
                  <ButtonSpinner />
                ) : (
                  <i className="bi bi-check-lg me-2" aria-hidden="true"></i>
                )}
                {!appointmentData.id ? "Create" : "Update"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  </Modal>
);

export default CreateAppointmentModal;
