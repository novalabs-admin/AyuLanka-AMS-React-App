import React, { useState, useEffect, useCallback, useRef } from "react";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import Modal from "react-modal";
import "react-datepicker/dist/react-datepicker.css";
import "bootstrap/dist/css/bootstrap.min.css";
import "./TokenGenerate.css"; // Ensure this file contains your custom styles
import {
  searchPatients,
  createCustomer,
  fetchAppointmentsByDateRange,
  fetchTokensByDate,
  deleteAppointment,
  fetchEmployees,
  fetchPrimeCareTreatmentLocations,
  fetchEliteCareTreatmentLocations,
  addAppointment,
  fetchTreatmentTypesByLocation,
  fetchContactReasons,
  fetchAppointmentLogs,
  rescheduleAppointment,
} from "../../services/appointmentSchedulerApi.js";
import { ConfirmationModal } from "../confirmationModal/confirmationModal.jsx";
import AppointmentModalComponent from "../appointmentModalComponent/appointmentModalComponent.jsx";
import moment from "moment";
import toast from "react-hot-toast";
import { ConfirmationModalForValidation } from "../confirmationModalForValidation/confirmationModalForValidation.jsx";
import CreateCustomerModal, {
  LOCAL_COUNTRY_ID,
} from "../modalComponent/createCustomerModal.jsx";
import {
  appointmentTimeErrors,
  estimatedEndTime,
} from "../common/appointmentTimes";
import {
  TOKEN_STATUS,
  getTokenStatus,
  activeChildAppointments,
  emptyNextAppointment,
} from "./tokenGenerateHelpers.jsx";
import TokenBoard from "./TokenBoard.jsx";
import NextAppointmentModal from "./NextAppointmentModal.jsx";
import CreateAppointmentModal from "./CreateAppointmentModal.jsx";
import SummaryTokensModal from "./SummaryTokensModal.jsx";

Modal.setAppElement("#root");

function TokenGenerate() {
  const [currentEvents, setCurrentEvents] = useState([]);
  const [dropEvent, setDropEvent] = useState([]);
  const [modalIsOpen, setModalIsOpen] = useState(false);
  const [selectedResource, setSelectedResource] = useState({});
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isConfirmIssueOpen, setIsConfirmIssueOpen] = useState(false);
  const [nextWarning, setNextWarning] = useState(""); // what the backend asks the user to confirm
  const [showModal, setShowModal] = useState(false);
  const [modalContent, setModalContent] = useState({ type: "", message: "" });
  const [appointmentData, setAppointmentData] = useState({
    scheduleDate: new Date(),
    employeeId: "",
    secondaryEmployeeId: "",
    doctorEmployeeId: "",
    customerName: "",
    customerId: "",
    contactNo: "",
    tokenNo: "",
    tokenIssueTime: new Date(),
    resourceId: "",
    remarks: "",
    locationId: "",
    mainTreatmentArea: "",
    isTokenIssued: false,
    isPatientContacted: false,
    treatmentTypeId: [], // Store selected treatment type IDs as an array
    appoinmentTreatments: [], // Initialize appoinmentTreatments as an empty array
  });
  const [employees, setEmployees] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [treatmentTypes, setTreatmentTypes] = useState([]);
  const [resources, setResources] = useState([]);
  const [eliteCareTreatmentLocations, setEliteCareTreatmentLocations] =
    useState([]);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [formErrors, setFormErrors] = useState({
    customerName: false,
    contactNo: false,
    treatmentTypeId: false,
    // employeeId: false,
    scheduleDate: false,
  });
  const [startTime, setStartTime] = useState(new Date());
  const [endTime, setEndTime] = useState(new Date());
  const [actualStartTime, setActualStartTime] = useState(null);
  const [actualEndTime, setActualEndTime] = useState(null);
  const [actualSecondStartTime, setActualSecondStartTime] = useState(null);
  const [actualSecondEndTime, setActualSecondEndTime] = useState(null);
  const [isClickedHandleSubmit, setIsClickedHandleSubmit] = useState(false);

  // Drop stale customer/contact errors once the user picks a customer or edits the number
  useEffect(() => {
    setFormErrors((prev) =>
      prev.customerName || prev.contactNo
        ? { ...prev, customerName: false, contactNo: false }
        : prev,
    );
  }, [appointmentData.customerId, appointmentData.contactNo]);

  const [selectedDate, setSelectedDate] = useState(
    moment().format("YYYY-MM-DD"),
  );
  const [bookedTokens, setBookedTokens] = useState([]);
  const [locationType, setLocationType] = useState("1");
  const [eliteAppointments, setEliteAppointments] = useState([]);
  const [selectedEliteAppointment, setSelectedEliteAppointment] =
    useState(null);
  const [selectedTokenNo, setSelectedTokenNo] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isNextAppointmentModalOpen, setIsNextAppointmentModalOpen] =
    useState(false);
  const [nextAppointmentData, setNextAppointmentData] =
    useState(emptyNextAppointment);
  const [availableLocations, setAvailableLocations] = useState([]);
  const [nextClash, setNextClash] = useState(null);
  const [loadingTokens, setLoadingTokens] = useState(false);

  const [patientOptions, setPatientOptions] = useState([]);
  const [isLoadingPatients, setIsLoadingPatients] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerCity, setNewCustomerCity] = useState(null);
  const [newCustomerRemark, setNewCustomerRemark] = useState("");
  const [newCustomerCountry, setNewCustomerCountry] = useState(null);
  const [newCustomerIsForeigner, setNewCustomerIsForeigner] = useState(false);
  const [isCreatingCustomer, setIsCreatingCustomer] = useState(false);
  const [backendErrors, setBackendErrors] = useState({});
  // Employee double-booking for Create Appointment, keyed by slot so it clears on its own
  // once the employee, date or time changes, same as nextClash does for Create Next Appointment.
  const [employeeClash, setEmployeeClash] = useState(null);
  const [nextAppBackendErrors, setNextAppBackendErrors] = useState({});
  // Tokens already booked on the Next Appointment date, and whether that list is usable.
  // The token badge is validated against it, so a full hour / taken number disables saving.
  const [nextTakenTokens, setNextTakenTokens] = useState([]);
  const [nextTokensStatus, setNextTokensStatus] = useState("idle"); // idle | loading | ready | error
  const [isSubmittingNext, setIsSubmittingNext] = useState(false);
  // Required-field messages stay hidden until the first save attempt, then update live.
  const [showNextFieldErrors, setShowNextFieldErrors] = useState(false);

  const [contactReasons, setContactReasons] = useState([]);
  const [appointmentLogs, setAppointmentLogs] = useState([]);
  // Keyed by appointment id: undefined = not fetched, "loading", or the logs array.
  const [tokenHistoryCache, setTokenHistoryCache] = useState({});
  // bookedTokens changing means some appointment's data (and so its log history) may have
  // changed, so drop cached history rather than show a stale tooltip.
  useEffect(() => {
    setTokenHistoryCache({});
  }, [bookedTokens]);
  // Which summary card's token list the popup shows. Kept after closing, so the popup does not
  // go blank during its closing delay.
  const [summaryModalCategory, setSummaryModalCategory] = useState(null);
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [isRescheduleSectionOpen, setIsRescheduleSectionOpen] = useState(false);
  const [rescheduleData, setRescheduleData] = useState({
    scheduleDate: null,
    startTime: null,
    tokenNo: "",
  });
  const [rescheduleTakenTokens, setRescheduleTakenTokens] = useState([]);
  const [rescheduleTokensStatus, setRescheduleTokensStatus] = useState("idle"); // idle | loading | ready | error
  const [isSubmittingReschedule, setIsSubmittingReschedule] = useState(false);
  const [rescheduleError, setRescheduleError] = useState(null);

  // Read values from env
  const rows = Number(process.env.REACT_APP_TOTAL_ROWS) || 17;
  const cols = Number(process.env.REACT_APP_TOKENS_PER_ROW) || 10;
  const startHour = Number(process.env.REACT_APP_APPOINTMENT_START_HOUR) || 7; // 7 AM
  const totalTokens = rows * cols;

  // First token not yet booked in the hour block of `startTime` (hour N holds tokens N*cols+1..),
  // or null if the hour is full or outside the grid. Doctor-channeling tokens are numbered separately.
  const takenTokenNumbers = (tokens) =>
    tokens
      .filter((t) => t.doctorSessionId == null)
      .map((t) => parseInt(t.tokenNo, 10));

  const firstFreeTokenInHour = (tokens, startTime) => {
    const hourIndex = new Date(startTime).getHours() - startHour;
    if (hourIndex < 0 || hourIndex >= rows) return null;
    const first = hourIndex * cols + 1;
    const taken = new Set(takenTokenNumbers(tokens));
    for (let n = first; n < first + cols; n++) {
      if (!taken.has(n)) return n;
    }
    return null;
  };

  // Why `tokenNo` cannot be saved for a Next Appointment, or null when it is fine.
  // Any free token 1..totalTokens is allowed (not only the start hour's block).
  const getNextTokenError = (tokenNo, taken, scheduleDate) => {
    const text = String(tokenNo ?? "").trim();
    if (!text) {
      return "No free token in this time slot. Pick another time or enter a free token.";
    }
    const n = Number(text);
    if (!/^\d+$/.test(text) || n < 1 || n > totalTokens) {
      return `Token must be a number between 1 and ${totalTokens}.`;
    }
    if (taken.includes(n)) {
      return `Token ${n} is already booked for ${moment(scheduleDate).format("YYYY-MM-DD")}.`;
    }
    return null;
  };

  // Live state of the badge. No message while loading; the save button is blocked until "ready".
  const nextTokenError =
    nextTokensStatus === "ready"
      ? getNextTokenError(
          nextAppointmentData.tokenNo,
          nextTakenTokens,
          nextAppointmentData.scheduleDate,
        )
      : nextTokensStatus === "error"
        ? "Could not check token availability. Re-select the date or time to retry."
        : null;
  // Required fields; the save button stays clickable so a click reveals what is missing.
  const nextFieldErrors = {};
  if (!nextAppointmentData.treatmentTypeId.length) {
    nextFieldErrors.treatmentTypeId = "Select at least one treatment type.";
  }
  if (!nextAppointmentData.scheduleDate) {
    nextFieldErrors.scheduleDate = "Select a schedule date.";
  }
  if (!nextAppointmentData.startTime) {
    nextFieldErrors.startTime = "Select a start time.";
  } else {
    const [problem] = appointmentTimeErrors({
      startTime: nextAppointmentData.startTime,
      endTime: nextAppointmentData.endTime,
    });
    if (problem) nextFieldErrors.startTime = problem;
  }
  const nextFieldError = (field) =>
    showNextFieldErrors ? nextFieldErrors[field] : undefined;
  const nextSlotKey = [
    nextAppointmentData.employeeId,
    nextAppointmentData.scheduleDate,
    nextAppointmentData.startTime,
    nextAppointmentData.endTime,
  ].join("|");
  const nextEmployeeError =
    nextClash?.slot === nextSlotKey ? nextClash.message : null;
  // the toast goes away with the red dropdown: another employee, date or time, or the window closed
  useEffect(() => {
    if (!nextEmployeeError || !isNextAppointmentModalOpen) {
      toast.dismiss("next-employee-clash");
    }
  }, [nextEmployeeError, isNextAppointmentModalOpen]);
  // Same pattern for Create Appointment's own employee field
  const employeeSlotKey = [
    appointmentData.employeeId,
    appointmentData.scheduleDate,
    appointmentData.startTime,
    appointmentData.endTime,
  ].join("|");
  const employeeClashError =
    employeeClash?.slot === employeeSlotKey ? employeeClash.message : null;
  useEffect(() => {
    if (!employeeClashError || !modalIsOpen) {
      toast.dismiss("appointment-employee-clash");
    }
  }, [employeeClashError, modalIsOpen]);
  const canSubmitNext =
    nextTokensStatus === "ready" && !nextTokenError && !isSubmittingNext;

  // Booked tokens for the selected date. Kept as a function so a save/delete can refresh the grid
  // in place (refreshAppointments) instead of reloading the whole page.
  // Several places call this (the date picker, Refresh, every save/reschedule handler), so an
  // earlier-dispatched call can resolve after a later one. Only the latest call may commit its
  // response, or a slow stale response can overwrite fresher data (e.g. hide a just-set
  // RescheduledFromAppointmentScheduleId until the next manual refresh).
  const loadBookedTokensRequestIdRef = useRef(0);
  const loadBookedTokens = useCallback(async () => {
    const requestId = ++loadBookedTokensRequestIdRef.current;
    try {
      setLoadingTokens(true);
      const tokens = await fetchTokensByDate(selectedDate);
      if (requestId !== loadBookedTokensRequestIdRef.current) return;
      setBookedTokens(tokens.filter((t) => t.doctorSessionId == null));
      console.log("tokens:", tokens);
    } catch (err) {
      if (requestId !== loadBookedTokensRequestIdRef.current) return;
      console.error("Failed to fetch tokens:", err);
      toast.error("Could not load the latest tokens.", { id: "tokens-load" });
    } finally {
      if (requestId === loadBookedTokensRequestIdRef.current)
        setLoadingTokens(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    loadBookedTokens();
  }, [loadBookedTokens]);

  // Elite Care appointments for the selected date (only used when locationType is "2").
  const loadEliteAppointments = useCallback(async () => {
    try {
      const appointments = await fetchAppointmentsByDateRange(
        selectedDate,
        selectedDate,
      );
      console.log("setEliteAppointments", appointments);
      setEliteAppointments(appointments); // Format as needed for FullCalendar
    } catch (error) {
      console.error("Error fetching events for date range:", error);
    }
  }, [selectedDate]);

  useEffect(() => {
    if (locationType === "2") {
      loadEliteAppointments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationType]);

  const handlePatientSearch = useCallback(async (inputValue) => {
    if (inputValue.length < 3) {
      setPatientOptions([]);
      return;
    }

    setIsLoadingPatients(true);
    try {
      const results = await searchPatients(inputValue);

      const options = results.map((p) => ({
        value: p.id,
        label: `${p.customerName} (${p.contactNo})`,
        customerName: p.customerName,
        customerId: p.id,
        contactNo: p.contactNo,
      }));
      console.log("optionssssss", options);
      setPatientOptions(options);
    } catch (error) {
      console.error("Patient search failed", error);
      setPatientOptions([]);
    } finally {
      setIsLoadingPatients(false);
    }
  }, []);

  // Fetch Employees and Treatment Types from API
  useEffect(() => {
    console.log("appointmentData scheduleDate", appointmentData);
    const loadData = async () => {
      try {
        const [
          empData,
          treatmentLocationData,
          eliteCareTreatmentLocationData,
          treatmentTypesbyLocations,
          contactReasonData,
        ] = await Promise.all([
          fetchEmployees(),
          fetchPrimeCareTreatmentLocations(),
          fetchEliteCareTreatmentLocations(),
          fetchTreatmentTypesByLocation(),
          fetchContactReasons(),
        ]);

        // Filter employees with designationCode 'MA'
        const filteredEmployees = empData.filter(
          (employee) => employee.designation?.designationCode === "MA",
        );
        const filteredDoctors = empData.filter(
          (employee) => employee.designation?.designationCode === "ADT",
        );

        setEmployees(filteredEmployees);
        setDoctors(filteredDoctors);
        setResources(treatmentLocationData);
        setEliteCareTreatmentLocations(eliteCareTreatmentLocationData);
        setTreatmentTypes(treatmentTypesbyLocations);
        setContactReasons(contactReasonData);

        setAppointmentData((prevState) => ({
          ...prevState,
          startTime: startTime,
        }));
      } catch (error) {
        console.error("Error loading data from API:", error);
      }
    };

    loadData();
  }, []);

  // Suggest the first free token in the chosen hour. The cleanup flag drops a slow response that
  // belongs to an older date/time so it cannot overwrite the newest suggestion.
  useEffect(() => {
    let cancelled = false;
    const { scheduleDate, startTime } = nextAppointmentData;

    const autoAssignNextToken = async () => {
      if (!scheduleDate || !startTime) {
        setNextTakenTokens([]);
        setNextTokensStatus("idle");
        setNextAppointmentData((prev) =>
          prev.tokenNo == null ? prev : { ...prev, tokenNo: null },
        );
        return;
      }

      // Until this date's tokens arrive the old list is for another date: block saving.
      setNextTokensStatus("loading");
      try {
        const allTokens = await fetchTokensByDate(scheduleDate);
        if (cancelled) return;
        setNextTakenTokens(takenTokenNumbers(allTokens));
        setNextTokensStatus("ready");
        setNextAppointmentData((prev) => ({
          ...prev,
          tokenNo: firstFreeTokenInHour(allTokens, startTime), // null if the hour is full
        }));
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to auto assign token:", err);
        setNextTakenTokens([]);
        setNextTokensStatus("error");
        // Never keep a token suggested for a different date/time
        setNextAppointmentData((prev) => ({ ...prev, tokenNo: null }));
      }
    };

    autoAssignNextToken();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextAppointmentData.scheduleDate, nextAppointmentData.startTime]);

  // Same auto-suggest, for the inline Reschedule subsection.
  useEffect(() => {
    if (!isRescheduleSectionOpen) return;
    let cancelled = false;
    const { scheduleDate, startTime } = rescheduleData;

    const autoAssignRescheduleToken = async () => {
      if (!scheduleDate || !startTime) {
        setRescheduleTakenTokens([]);
        setRescheduleTokensStatus("idle");
        return;
      }

      setRescheduleTokensStatus("loading");
      try {
        const allTokens = await fetchTokensByDate(scheduleDate);
        if (cancelled) return;
        setRescheduleTakenTokens(takenTokenNumbers(allTokens));
        setRescheduleTokensStatus("ready");
        setRescheduleData((prev) => ({
          ...prev,
          tokenNo: firstFreeTokenInHour(allTokens, startTime) ?? "",
        }));
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to auto assign reschedule token:", err);
        setRescheduleTakenTokens([]);
        setRescheduleTokensStatus("error");
      }
    };

    autoAssignRescheduleToken();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isRescheduleSectionOpen,
    rescheduleData.scheduleDate,
    rescheduleData.startTime,
  ]);

  useEffect(() => {
    const fetchAvailableLocations = async () => {
      if (nextAppointmentData.locationType !== "2") {
        setAvailableLocations([]); // Not Elite Care
        return;
      }

      const locations = await getAvailableTreatmentLocations();
      setAvailableLocations(locations || []);
    };

    fetchAvailableLocations();
  }, [
    nextAppointmentData.scheduleDate,
    nextAppointmentData.startTime,
    nextAppointmentData.endTime,
    nextAppointmentData.locationType,
  ]);

  // 🔹 Extract booked token numbers as integers
  const addedTokens = bookedTokens
    .map((a) => parseInt(a.tokenNo, 10))
    .filter((n) => !isNaN(n));

  const handleTokenHover = (appointmentId) => {
    if (!appointmentId || tokenHistoryCache[appointmentId]) return;
    setTokenHistoryCache((prev) => ({ ...prev, [appointmentId]: "loading" }));
    fetchAppointmentLogs(appointmentId)
      .then((logs) =>
        setTokenHistoryCache((prev) => ({ ...prev, [appointmentId]: logs })),
      )
      .catch(() =>
        setTokenHistoryCache((prev) => ({ ...prev, [appointmentId]: [] })),
      );
  };

  // First booking wins when a token number appears twice
  const bookedByNumber = new Map();
  bookedTokens.forEach((bt) => {
    const n = parseInt(bt.tokenNo, 10);
    if (!bookedByNumber.has(n)) bookedByNumber.set(n, bt);
  });

  const matchesSearch = (bt) =>
    bt.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bt.contactNo?.includes(searchTerm);
  const matchingTokens = bookedTokens.filter(matchesSearch);
  const matchingNumbers = new Set(
    matchingTokens.map((bt) => parseInt(bt.tokenNo, 10)),
  );

  // Counts (and the matching token list, for the summary card popup) using the same status
  // rule as the grid colors
  const statusCounts = {
    free: 0,
    booked: 0,
    issued: 0,
    followUp: 0,
    rescheduled: 0,
  };
  const summaryTokens = {
    free: [],
    booked: [],
    issued: [],
    followUp: [],
    rescheduled: [],
  };
  for (let n = 1; n <= totalTokens; n++) {
    const bt = bookedByNumber.get(n);
    const status = getTokenStatus(bt);
    statusCounts[status]++;
    // A free token has no booking, so only its number is set
    const summaryToken = {
      tokenNo: n,
      customerName: bt?.customerName,
      contactNo: bt?.contactNo,
      fromTime: bt?.fromTime,
      chitNo: bt?.chitNo,
    };
    summaryTokens[status].push(summaryToken);
    if (bt?.rescheduledFromAppointmentScheduleId != null) {
      statusCounts.rescheduled++;
      summaryTokens.rescheduled.push(summaryToken);
    }
  }
  // "Rescheduled" is not a token status, so it has no TOKEN_STATUS entry of its own
  const summaryCard = TOKEN_STATUS[summaryModalCategory] || {
    label: "Rescheduled",
    icon: "bi-arrow-repeat",
    iconColor: "text-bg-info",
  };

  const renderToken = (number) => {
    const booked = bookedByNumber.get(number);
    const status = TOKEN_STATUS[getTokenStatus(booked)];
    const isRescheduled = booked?.rescheduledFromAppointmentScheduleId != null;

    return (
      <button
        key={number}
        type="button"
        className={`btn ${status.btn} position-relative d-flex flex-column align-items-center justify-content-center p-1 rounded-3 fw-bold${isRescheduled ? " token-rescheduled" : ""}`}
        style={{ height: "4.5rem" }}
        aria-label={[
          `Token ${number}`,
          status.label,
          booked?.chitNo && `Chit ${booked.chitNo}`,
          booked?.isPatientContacted && "Patient contacted",
          isRescheduled && "Rescheduled",
        ]
          .filter(Boolean)
          .join(", ")}
        onClick={() => handleTokenClick(number)}
        {...(booked
          ? {
              "data-tooltip-id": "tokenHistoryTooltip",
              "data-appointment-id": booked.id,
              onMouseEnter: () => handleTokenHover(booked.id),
            }
          : {})}
      >
        <span className="fs-5 lh-1">{number}</span>

        {booked?.chitNo && (
          <span className="badge bg-dark bg-opacity-50 fw-normal mt-1">
            Chit: {booked.chitNo}
          </span>
        )}

        {isRescheduled && (
          <span className="position-absolute top-0 start-0 badge rounded-pill text-bg-info border border-white p-1 m-1">
            <i className="bi bi-arrow-repeat" aria-hidden="true"></i>
          </span>
        )}
        {booked?.isPatientContacted && (
          <span
            style={{
              position: "absolute",
              top: "-2px",
              right: "6px",
              color: "blue",
              fontSize: "20px",
            }}
            title="Patient Contacted"
          >
            ★
          </span>
        )}
      </button>
    );
  };

  // `cols` equal columns across the full width; wraps once a column would drop below 4.5rem
  const tokenColumns = `repeat(auto-fill, minmax(max(4.5rem, calc(100% / ${cols} - 0.5rem)), 1fr))`;

  const renderTokens = () => {
    if (searchTerm && matchingTokens.length === 0) {
      return (
        <div className="text-center text-muted py-5">
          <i className="bi bi-search fs-1 d-block mb-2" aria-hidden="true"></i>
          No tokens match &quot;{searchTerm}&quot;
        </div>
      );
    }

    return Array.from({ length: rows }, (_, r) => {
      const numbers = Array.from({ length: cols }, (_, c) => r * cols + c + 1);
      // While searching, show only the matching tokens and skip hours without any
      const visible = searchTerm
        ? numbers.filter((n) => matchingNumbers.has(n))
        : numbers;
      if (visible.length === 0) return null;

      const hour = (h) => `${h.toString().padStart(2, "0")}:00`;
      const bookedCount = numbers.filter((n) => bookedByNumber.has(n)).length;

      return (
        <div
          key={r}
          className="list-group-item d-flex flex-column flex-md-row align-items-md-center gap-2 gap-md-3 px-3 py-3"
        >
          <div className="flex-shrink-0" style={{ width: "7rem" }}>
            <div className="fw-semibold text-nowrap">
              {hour(startHour + r)} - {hour(startHour + r + 1)}
            </div>
            <small className="text-muted">
              {bookedCount} of {cols} booked
            </small>
          </div>
          <div
            className="d-grid gap-2 flex-grow-1"
            style={{ gridTemplateColumns: tokenColumns }}
          >
            {visible.map(renderToken)}
          </div>
        </div>
      );
    });
  };

  const handleTokenClick = (tokenNumber) => {
    setSelectedTokenNo(tokenNumber);
    // Check if this token is already booked
    const existing = bookedTokens.find(
      (a) => parseInt(a.tokenNo, 10) === tokenNumber,
    );

    console.log("existinggggggggggg", existing);

    if (existing) {
      let startTime = null;
      if (existing.fromTime) {
        const [h, m, s] = existing.fromTime.split(":").map(Number);
        startTime = new Date(existing.scheduleDate);
        startTime.setHours(h, m, s, 0);
      }

      let endTime = null;
      if (existing.toTime) {
        const [h, m, s] = existing.toTime.split(":").map(Number);
        endTime = new Date(existing.scheduleDate);
        endTime.setHours(h, m, s, 0);
      }

      // If token is booked, populate appointmentData with existing appointment
      console.log("existing.scheduleDate", existing.scheduleDate);
      console.log(
        "new Date(existing.scheduleDate)",
        new Date(existing.scheduleDate),
      );
      setAppointmentData({
        id: existing.id,
        scheduleDate: new Date(existing.scheduleDate),
        customerName: existing.customerName || "",
        customerId: existing.customerId || "",
        contactNo: existing.contactNo || "",
        tokenNo: tokenNumber,
        chitNo: existing.chitNo,
        startTime: startTime,
        endTime: endTime,
        actualStartTime: existing.actualFromTime,
        actualEndTime: existing.actualToTime,
        actualSecondStartTime: existing.actualFromTimeSecond,
        actualSecondEndTime: existing.actualToTimeSecond,
        locationId: existing.locationId,
        employeeId: existing.employeeId ? existing.employeeId.toString() : 0,
        secondaryEmployeeId: existing.secondaryEmployeeId
          ? existing.secondaryEmployeeId.toString()
          : 0,
        doctorEmployeeId: existing.doctorEmployeeId
          ? existing.doctorEmployeeId.toString()
          : 0,
        treatmentTypeId:
          existing.appointmentTreatments?.map((t) => t.treatmentTypeId) || [],
        remarks: existing.remarks,
        appoinmentTreatments: existing.appointmentTreatments || [],
        childAppointments: activeChildAppointments(existing.childAppointments),
        IsNeededToFollowUp: existing.isNeededToFollowUp,
        isPatientContacted: existing.isPatientContacted,
      });
      setStartTime(startTime);
      setEndTime(endTime);
      setSelectedEventId(existing.id);
      setLocationType(existing.mainTreatmentArea);

      if (existing.mainTreatmentArea == "2") {
        setSelectedEliteAppointment(appointmentData);
      }

      setAppointmentLogs([]);
      fetchAppointmentLogs(existing.id)
        .then(setAppointmentLogs)
        .catch((error) =>
          console.error("Error loading appointment logs:", error),
        );
    } else {
      // If token is free, populate tokenNo, date and default start time (now)
      const now = new Date();
      setAppointmentData((prevState) => ({
        ...prevState,
        tokenNo: tokenNumber,
        scheduleDate: selectedDate, // keep current selected date
        startTime: now,
        endTime: now,
        contactReasonId: null,
      }));
      setStartTime(now);
      setEndTime(now);
      setAppointmentLogs([]);
    }

    setIsRescheduleSectionOpen(false);
    setRescheduleData({ scheduleDate: null, startTime: null, tokenNo: "" });
    setRescheduleError(null);
    setModalIsOpen(true);
  };

  const handleTimeChange = (date, name) => {
    console.log("treatmentTypes", treatmentTypes);

    if (name === "startTime") {
      setFormErrors((prev) => ({ ...prev, startTime: !date }));
      setStartTime(date);

      // Cleared input: drop start/end so submit validation flags it
      if (!date) {
        setEndTime(null);
        setAppointmentData((prevState) => ({
          ...prevState,
          startTime: null,
          endTime: null,
        }));
        return;
      }

      let totalDurationMilliseconds = 0; // Initialize total duration for multiple treatments

      // Iterate over the selected treatment type IDs
      (appointmentData.treatmentTypeId || []).forEach((option) => {
        // Find the treatment that matches the selected treatmentTypeId inside the treatmentType object
        const selectedTreatment = treatmentTypes.find((t) => t.id == option);
        console.log(
          `Dropdown changed: treatmentTypeId = ${option}, selectedTreatment = `,
          selectedTreatment,
        ); // Debugging line

        if (selectedTreatment) {
          let durationMilliseconds = 0;

          const { durationHours, durationMinutes } = selectedTreatment; // Destructure duration fields

          if (durationHours || durationMinutes) {
            // Calculate duration in milliseconds
            durationMilliseconds =
              (durationHours * 3600 + (durationMinutes || 0) * 60) * 1000;

            // Accumulate total duration
            totalDurationMilliseconds += durationMilliseconds;
          }
        }
      });

      // Calculate new end time based on the total duration
      const newEndTime = new Date(date.getTime() + totalDurationMilliseconds);
      setEndTime(newEndTime);

      // Update the appointmentData state with the new startTime and calculated endTime
      setAppointmentData((prevState) => ({
        ...prevState,
        startTime: date,
        endTime: newEndTime,
      }));
    }

    if (name === "endTime") {
      setEndTime(date);
      // Update the appointmentData state with the new startTime and calculated endTime
      setAppointmentData((prevState) => ({
        ...prevState,
        endTime: date,
      }));
    }
  };

  const handleNextAppointmentTimeChange = (date, name) => {
    console.log("treatmentTypes", treatmentTypes);

    if (name === "startTime") {
      if (!date) {
        setNextAppointmentData((prevState) => ({
          ...prevState,
          startTime: null,
          endTime: null,
        }));
        return;
      }

      const newEndTime = estimatedEndTime(
        date,
        treatmentTypes,
        nextAppointmentData.treatmentTypeId,
      );
      setEndTime(newEndTime);

      // Update the appointmentData state with the new startTime and calculated endTime
      setNextAppointmentData((prevState) => ({
        ...prevState,
        startTime: date,
        endTime: newEndTime,
      }));
    }

    if (name === "endTime") {
      setEndTime(date);
      // Update the appointmentData state with the new startTime and calculated endTime
      setNextAppointmentData((prevState) => ({
        ...prevState,
        endTime: date,
      }));
    }
  };

  const handleInputChange = (event) => {
    const { name, value } = event.target;

    setAppointmentData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const handleTokenNumberChange = (event) => {
    const { name, value } = event.target;

    setAppointmentData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };
  // Handler for multiple treatment type selection
  const handleMultipleTreatmentTypeChange = (event, value) => {
    // Debugging logs
    console.log("Selected Value:", value);

    // Ensure value is an array
    if (!Array.isArray(value)) {
      console.error("No selected options found");
      return;
    }

    const selectedIds = value.map((option) => option.id); // Get IDs from selected options
    console.log("Selected IDs:", selectedIds); // Debugging line

    // Update appointmentData state with selected IDs
    setAppointmentData((prevState) => ({
      ...prevState,
      treatmentTypeId: selectedIds,
    }));

    // Proceed with the rest of your logic if needed
    if (appointmentData.startTime && selectedIds.length > 0) {
      let totalDurationMilliseconds = 0;

      selectedIds.forEach((id) => {
        const selectedTreatment = treatmentTypes.find((t) => t.id == id);
        if (selectedTreatment) {
          let durationMilliseconds =
            (selectedTreatment.durationHours * 3600 +
              (selectedTreatment.durationMinutes || 0) * 60) *
            1000;
          totalDurationMilliseconds += durationMilliseconds; // Accumulate total duration
        }
      });

      const newEndTime = new Date(
        appointmentData.startTime.getTime() + totalDurationMilliseconds,
      );
      setEndTime(newEndTime);

      setAppointmentData((prevState) => ({
        ...prevState,
        endTime: newEndTime,
      }));
    }
  };

  // <input type="time"> works in "HH:mm"; the rest of the form uses Date objects
  const dateToTimeValue = (d) =>
    d
      ? `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
      : "";
  const timeValueToDate = (value, baseDate) => {
    if (!value) return null;
    const [h, m] = value.split(":").map(Number);
    const d = new Date(baseDate || new Date());
    d.setHours(h, m, 0, 0);
    return d;
  };

  function formatTimeForCSharp(date) {
    console.log("formatTimeForCSharp", date);
    const hours = date.getHours().toString().padStart(2, "0");
    const minutes = date.getMinutes().toString().padStart(2, "0");
    const seconds = date.getSeconds().toString().padStart(2, "0");
    return `${hours}:${minutes}:${seconds}`;
  }

  const handleSubmit = async (
    event,
    isTokenIssue = false,
    isMainLocationChanged = false,
  ) => {
    console.log("handleSubmit appointmentData", appointmentData);

    // Start/end must be inside working hours (actual times are not edited on this screen)
    const timeProblems = appointmentTimeErrors({
      startTime: appointmentData.startTime,
      endTime: appointmentData.endTime,
    });
    if (timeProblems.length) {
      if (event) event.preventDefault();
      setModalContent({ type: "error", message: timeProblems.join(" ") });
      setShowModal(true);
      return;
    }

    setBackendErrors({});
    setIsClickedHandleSubmit(true);
    if (event) event.preventDefault();

    const isValidContactNo = (value) => /^(0\d{9}|\d{9})$/.test(value);

    const errors = {
      customerName: !appointmentData.customerName,
      contactNo:
        !appointmentData.contactNo ||
        !isValidContactNo(appointmentData.contactNo),
      treatmentTypeId:
        !appointmentData.treatmentTypeId ||
        appointmentData.treatmentTypeId.length === 0,
      scheduleDate: !appointmentData.scheduleDate,
      startTime: !appointmentData.startTime,
    };

    setFormErrors(errors);

    // If any field has an error, stop the form submission
    if (Object.values(errors).some((error) => error)) {
      console.log("Validation errors", errors);
      setIsClickedHandleSubmit(false); // re-enable the button after a failed validation
      return;
    }
    const userId = sessionStorage.getItem("userId");

    // Map treatment type IDs to AppoinmentTreatmentRequestModel
    const treatmentModels = appointmentData.treatmentTypeId.map(
      (treatmentTypeId) => ({
        Id: 0, // Assuming new appointment (you can set as needed)
        AppoinmentId: null, // Since it's a new appointment
        TreatmentTypeId: parseInt(treatmentTypeId, 10), // Convert to integer
      }),
    );

    const formatDateOnly = (date) => {
      const d = date instanceof Date ? date : new Date(date);
      return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")}`;
    };

    let changedLocation = locationType;
    if (isMainLocationChanged) {
      if (locationType == 1) {
        changedLocation = 3;
        setAppointmentData((prevState) => ({
          ...prevState,
          locationId: null,
        }));
      } else {
        changedLocation = 1;
      }
    }

    const appointmentDataToSend = {
      Id: appointmentData.id != 0 ? appointmentData.id : 0,
      ScheduleDate: formatDateOnly(appointmentData.scheduleDate),
      CustomerName: appointmentData.customerName,
      CustomerId: appointmentData.customerId,
      ContactNo: appointmentData.contactNo,
      EmployeeId:
        appointmentData.employeeId != "" ? appointmentData.employeeId : null,
      SecondaryEmployeeId:
        appointmentData.secondaryEmployeeId != ""
          ? appointmentData.secondaryEmployeeId
          : null,
      DoctorEmployeeId:
        appointmentData.doctorEmployeeId != ""
          ? appointmentData.doctorEmployeeId
          : null,
      ActualFromTime:
        appointmentData.actualStartTime != ""
          ? appointmentData.actualStartTime
          : null,
      ActualToTime:
        appointmentData.actualEndTime != ""
          ? appointmentData.actualEndTime
          : null,
      ActualFromTimeSecond:
        appointmentData.actualSecondStartTime != ""
          ? appointmentData.actualSecondStartTime
          : null,
      ActualToTimeSecond:
        appointmentData.actualSecondEndTime != ""
          ? appointmentData.actualSecondEndTime
          : null,
      Remarks: appointmentData.remarks,
      FromTime: formatTimeForCSharp(appointmentData.startTime),
      ToTime: formatTimeForCSharp(appointmentData.endTime),
      EnteredBy: userId,
      EnteredDate: new Date().toISOString(),
      TokenNo: appointmentData.tokenNo,
      LocationId:
        !isMainLocationChanged && appointmentData.locationId != ""
          ? appointmentData.locationId
          : null,
      IsTokenIssued: isTokenIssue ? true : false,
      MainTreatmentArea: changedLocation,
      appoinmentTreatments: treatmentModels,
      isPatientContacted: appointmentData.isPatientContacted,
      ContactReasonId: appointmentData.contactReasonId || null,
    };

    console.log("appointmentDataToSend", appointmentDataToSend);
    try {
      const createdAppointment = await addAppointment(appointmentDataToSend);
      console.log("Appointment created:", createdAppointment);
      if (appointmentData.id !== 0 && appointmentData.id !== undefined) {
        setModalContent({
          type: "success",
          message: "Appointment updated successfully!",
        });
      } else {
        setModalContent({
          type: "success",
          message: "Appointment created successfully!",
        });
      }
      setShowModal(true);
    } catch (error) {
      console.error("Failed to create appointment:", error);

      // 🔹 Backend validation error (400)
      if (error.response?.status == 400 && error.response.data) {
        const { message, field } = error.response.data;

        if (field === "employeeId") {
          setEmployeeClash({ slot: employeeSlotKey, message });
          toast.error(message, { id: "appointment-employee-clash" });
          setIsClickedHandleSubmit(false);
          return;
        }

        if (field) {
          setBackendErrors({ [field]: message });
          setIsClickedHandleSubmit(false);
          return; // stop further handling
        }

        setModalContent({ type: "error", message });
        setShowModal(true);
        setIsClickedHandleSubmit(false);
        return;
      }

      // 🔹 Fallback error
      setModalContent({
        type: "error",
        message: appointmentData.id
          ? "Failed to update appointment"
          : "Failed to create appointment",
      });
      setShowModal(true);
      setIsClickedHandleSubmit(false);
      return;
    }

    setIsClickedHandleSubmit(false);
    refreshAppointments(); // Fetch appointments again or adjust state directly
    setModalIsOpen(false);
    resetAppointmentForm({ keepResultModal: true }); // Clear the form but keep the success popup
    setSelectedResource({});
    // }
  };

  // The in-flight flag disables the button, so a double click cannot send two requests.
  const handleNextAppointmentSubmit = async (ignoreWarnings) => {
    if (isSubmittingNext) return;
    setIsSubmittingNext(true);
    try {
      // the button passes its click event here, so only an explicit true skips the warnings
      await submitNextAppointment(ignoreWarnings === true);
    } finally {
      setIsSubmittingNext(false);
    }
  };

  const submitNextAppointment = async (ignoreWarnings) => {
    const {
      scheduleDate,
      startTime,
      treatmentTypeId,
      locationType,
      customerName,
      customerId,
      contactNo,
    } = nextAppointmentData;

    // Required fields are reported inline under each field (nextFieldErrors), not in an alert.
    if (Object.keys(nextFieldErrors).length) {
      setShowNextFieldErrors(true);
      // Bring the first invalid field into view once the messages have rendered
      requestAnimationFrame(() =>
        document
          .querySelector(".next-field-error")
          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
      );
      return;
    }
    // Filled from the selected appointment, so only missing if that appointment is incomplete
    if (!locationType || !customerName || !customerId || !contactNo) {
      setModalContent({
        type: "error",
        message: "Customer details are missing for this appointment.",
      });
      setShowModal(true);
      return;
    }

    setNextAppBackendErrors({});

    // A token is mandatory, and another user may have taken it since it was shown: re-check against
    // the latest list. If that list cannot be read, stop rather than risk a duplicate or empty token.
    let latest;
    try {
      latest = await fetchTokensByDate(scheduleDate);
    } catch (err) {
      console.error("Token re-check failed:", err);
      setNextAppBackendErrors({
        tokenNo: "Could not verify the token. Please try again.",
      });
      return;
    }
    const latestTaken = takenTokenNumbers(latest);
    const tokenError = getNextTokenError(
      nextAppointmentData.tokenNo,
      latestTaken,
      scheduleDate,
    );
    if (tokenError) {
      setNextTakenTokens(latestTaken);
      setNextAppBackendErrors({ tokenNo: tokenError });
      setNextAppointmentData((prev) => ({
        ...prev,
        tokenNo: firstFreeTokenInHour(latest, startTime),
      }));
      return;
    }

    const userId = sessionStorage.getItem("userId");

    const treatmentModels = nextAppointmentData.treatmentTypeId.map(
      (treatmentTypeId) => ({
        Id: 0,
        AppoinmentId: null,
        TreatmentTypeId: parseInt(treatmentTypeId, 10),
      }),
    );

    const formatDateOnly = (date) => {
      const d = date instanceof Date ? date : new Date(date);
      return `${d.getFullYear()}-${(d.getMonth() + 1)
        .toString()
        .padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")}`;
    };

    const appointmentDataToSend = {
      Id: 0,
      ScheduleDate: formatDateOnly(nextAppointmentData.scheduleDate),
      CustomerName: nextAppointmentData.customerName,
      CustomerId: nextAppointmentData.customerId,
      ContactNo: nextAppointmentData.contactNo,
      FromTime: formatTimeForCSharp(nextAppointmentData.startTime),
      ToTime: formatTimeForCSharp(nextAppointmentData.endTime),
      EnteredBy: userId,
      EnteredDate: new Date().toISOString(),
      TokenNo: parseInt(nextAppointmentData.tokenNo, 10),
      LocationId:
        nextAppointmentData.locationId != ""
          ? nextAppointmentData.locationId
          : null,
      EmployeeId:
        nextAppointmentData.employeeId != ""
          ? nextAppointmentData.employeeId
          : null,
      IsTokenIssued: false,
      MainTreatmentArea: nextAppointmentData.locationType,
      appoinmentTreatments: treatmentModels,
      ParentAppointmentScheduleId: appointmentData.id, // link to current appointment
      IsNeededToFollowUp: nextAppointmentData.isNeededToFollowUp,
      IgnoreWarnings: ignoreWarnings,
    };

    try {
      const nextAppointment = await addAppointment(appointmentDataToSend);
      // Create Appointment stays open behind: record it there so the button disables at once
      setAppointmentData((prev) => ({
        ...prev,
        childAppointments: [...(prev.childAppointments || []), nextAppointment],
      }));
      setModalContent({
        type: "success",
        message: "Next appointment created successfully!",
      });
      setShowModal(true);
      setIsNextAppointmentModalOpen(false);
      refreshAppointments();
    } catch (error) {
      console.error("Failed to create appointment:", error);

      // Nothing was saved: the user may confirm and save anyway
      if (error.response?.status === 409 && error.response.data?.warning) {
        setNextWarning(error.response.data.message);
        return;
      }

      // 🔹 Backend validation error (400)
      if (error.response?.status == 400 && error.response.data) {
        const { message, field } = error.response.data;

        if (field === "employeeId") {
          setNextClash({ slot: nextSlotKey, message });
          toast.error(message, { id: "next-employee-clash" });
          return;
        }

        if (field) {
          setNextAppBackendErrors({ [field]: message });
          return; // stop further handling
        }

        setModalContent({ type: "error", message });
        setShowModal(true);
        return;
      }

      // 🔹 Fallback error
      setModalContent({
        type: "error",
        message: nextAppointmentData.id
          ? "Failed to update appointment"
          : "Failed to create appointment",
      });
      setShowModal(true);
      return;
    }
  };

  const ensureTimeString = (value) => {
    if (typeof value === "string") return value;
    if (value instanceof Date) return moment(value).format("HH:mm:ss");
    return null;
  };

  const combineDateAndTime = (date, timeString) => {
    const safeTime = ensureTimeString(timeString);

    if (!safeTime) {
      console.error("Invalid timeString:", timeString);
      return null;
    }

    const [hours, minutes, seconds] = safeTime.split(":").map(Number);
    const newDate = moment(date).toDate();
    newDate.setHours(hours, minutes, seconds || 0, 0);
    return newDate;
  };

  // Re-read what the screen shows after a save/delete, in place (no page reload).
  const refreshAppointments = async () => {
    await loadBookedTokens();
    if (locationType === "2") {
      await loadEliteAppointments();
    }
  };

  // keepResultModal: after a save the success popup must stay on screen. Without the page reload that
  // used to wipe it, this reset would otherwise hide it straight away.
  const resetAppointmentForm = ({ keepResultModal = false } = {}) => {
    setEmployeeClash(null);
    setAppointmentData({
      id: undefined,
      scheduleDate: new Date(),
      treatmentTypeId: [],
      employeeId: "",
      secondaryEmployeeId: "",
      doctorEmployeeId: "",
      customerName: "",
      customerId: "",
      contactNo: "",
      tokenNo: "",
      tokenIssueTime: new Date(),
      resourceId: "",
      remarks: "",
      locationId: "",
      isPatientContacted: false,
      appoinmentTreatments: [],
    });
    setSelectedEventId(null);
    setSelectedEmployee(null);
    setFormErrors({
      customerName: false,
      contactNo: false,
      treatmentTypeId: false,
      scheduleDate: false,
      startTime: false,
    });
    setCurrentEvents([]);
    setDropEvent([]);
    setModalIsOpen(false);
    setSelectedResource({});
    setIsConfirmModalOpen(false);
    if (!keepResultModal) {
      setShowModal(false);
      setModalContent({ type: "", message: "" });
    }
    setStartTime(new Date());
    setEndTime(new Date());
    setActualStartTime(null);
    setActualEndTime(null);
    setActualSecondStartTime(null);
    setActualSecondEndTime(null);
    setIsClickedHandleSubmit(false);
  };

  const handleDelete = async () => {
    try {
      console.log("appointment dataaaaaaaaa", appointmentData);

      if (!appointmentData.contactReasonId) {
        toast.error("Please select a contact reason before delete");
        return;
      }
      if (appointmentData.remarks == "") {
        toast.error("Please enter remark before delete");
        return;
      }
      const userId = sessionStorage.getItem("userId");
      await deleteAppointment(
        selectedEventId,
        userId,
        appointmentData.remarks,
        appointmentData.contactReasonId,
      );
      const updatedEvents = currentEvents.filter(
        (event) => event.id !== selectedEventId,
      );
      setCurrentEvents(updatedEvents);
      setSelectedEventId(null);

      refreshAppointments(); // Fetch appointments again or adjust state directly
      setModalIsOpen(false);
      resetAppointmentForm(); // Clear or reset the form state
      setSelectedResource({});
    } catch (error) {
      console.error("Failed to delete appointment:", error);
      toast.error("Could not delete the appointment. Please try again.");
    }
    setIsConfirmModalOpen(false); // Close the confirmation modal
    setModalIsOpen(false); // Close the main modal
  };

  const rescheduleTokenError = isRescheduleSectionOpen
    ? getNextTokenError(
        rescheduleData.tokenNo,
        rescheduleTakenTokens,
        rescheduleData.scheduleDate,
      )
    : null;
  // Stay quiet until a date and time are picked and their token list has loaded
  const showRescheduleTokenError =
    rescheduleTokensStatus === "ready" && !!rescheduleTokenError;

  const handleCancelReschedule = () => {
    setIsRescheduleSectionOpen(false);
    setRescheduleData({ scheduleDate: null, startTime: null, tokenNo: "" });
    setRescheduleError(null);
  };

  const handleConfirmReschedule = async () => {
    if (!appointmentData.contactReasonId) {
      setRescheduleError("Select a contact reason first.");
      return;
    }
    if (!rescheduleData.scheduleDate || !rescheduleData.startTime) {
      setRescheduleError("Pick a new date and start time.");
      return;
    }
    if (rescheduleTokenError || rescheduleTokensStatus !== "ready") {
      setRescheduleError(
        rescheduleTokenError || "Token list is still loading.",
      );
      return;
    }

    setRescheduleError(null);
    setIsSubmittingReschedule(true);
    try {
      const userId = sessionStorage.getItem("userId");
      const formatDateOnly = (date) => {
        const d = date instanceof Date ? date : new Date(date);
        return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")}`;
      };
      // Keep the original visit's duration, shifted onto the new start time.
      const durationMs =
        appointmentData.endTime.getTime() - appointmentData.startTime.getTime();
      const newEndTime = new Date(
        rescheduleData.startTime.getTime() + durationMs,
      );

      await rescheduleAppointment(appointmentData.id, {
        ScheduleDate: formatDateOnly(rescheduleData.scheduleDate),
        FromTime: formatTimeForCSharp(rescheduleData.startTime),
        ToTime: formatTimeForCSharp(newEndTime),
        TokenNo: parseInt(rescheduleData.tokenNo, 10),
        ContactReasonId: appointmentData.contactReasonId,
        Remark: appointmentData.remarks,
        PerformedBy: userId,
      });

      await refreshAppointments();
      setModalIsOpen(false);
      resetAppointmentForm();
      setSelectedResource({});
    } catch (error) {
      console.error("Failed to reschedule appointment:", error);
      setRescheduleError(
        error.response?.data?.message ||
          "Could not reschedule the appointment. Please try again.",
      );
    } finally {
      setIsSubmittingReschedule(false);
    }
  };

  // OK / X on the success-or-error popup. It used to share closeModal (which opens the delete
  // confirmation) and relied on the page reload to hide that again; now it only closes the popup.
  const closeResultModal = () => {
    setShowModal(false);
    setModalContent({ type: "", message: "" });
  };

  const closeModal = () => {
    console.log("Opening confirmation modal");
    setIsConfirmModalOpen(true); // This should trigger the modal to open
  };

  const closeModalAndReset = () => {
    // Closing/cancelling changes nothing on the server, so no refresh (and no page reload) is needed.
    resetAppointmentForm(); // Reset form and all necessary states
    setSelectedResource({}); // Reset selected resource
    setModalIsOpen(false); // Close the modal
  };

  useEffect(() => {
    console.log("appointment dataaaaaaaa:", appointmentData);
    console.log("locationTypeeeeeeeeeee", locationType);
  }, [appointmentData, locationType]);

  const openNextAppointmentModal = () => {
    // Start from a blank form every time so nothing from a previously closed/cancelled attempt
    // (treatments, location, employee, times, token, backend errors) carries over.
    setNextAppointmentData({
      ...emptyNextAppointment(),
      customerName: appointmentData.customerName,
      customerId: appointmentData.customerId,
      contactNo: appointmentData.contactNo,
    });
    setNextAppBackendErrors({});
    setNextTakenTokens([]);
    setNextTokensStatus("idle");
    setShowNextFieldErrors(false);
    setNextClash(null);
    setNextWarning("");
    setIsNextAppointmentModalOpen(true);
  };

  const getAvailableTreatmentLocations = async () => {
    // Make sure locations exist
    if (!Array.isArray(eliteCareTreatmentLocations)) return [];

    // If no date or time selected, return all locations
    if (!nextAppointmentData.startTime || !nextAppointmentData.scheduleDate) {
      return eliteCareTreatmentLocations;
    }

    const newStart = combineDateAndTime(
      nextAppointmentData.scheduleDate,
      ensureTimeString(nextAppointmentData.startTime),
    );
    const newEnd = combineDateAndTime(
      nextAppointmentData.scheduleDate,
      ensureTimeString(
        nextAppointmentData.endTime || nextAppointmentData.startTime,
      ),
    );

    const formatDateOnly = (date) => {
      const d = date instanceof Date ? date : new Date(date);
      return `${d.getFullYear()}-${(d.getMonth() + 1)
        .toString()
        .padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")}`;
    };

    const scheduleDateFormatted = formatDateOnly(
      nextAppointmentData.scheduleDate,
    );
    const existingAppointments = await fetchAppointmentsByDateRange(
      scheduleDateFormatted,
      scheduleDateFormatted,
    );
    console.log("existingAppointments", existingAppointments);

    // Filter out unavailable locations
    const unavailableLocationIds = (existingAppointments || [])
      .filter((event) => {
        if (event.mainTreatmentArea != "2") return false; // Only Elite Care
        const eventStart = combineDateAndTime(
          event.scheduleDate,
          ensureTimeString(event.fromTime),
        );
        const eventEnd = combineDateAndTime(
          event.scheduleDate,
          ensureTimeString(event.toTime),
        );

        const overlap =
          (newStart >= eventStart && newStart < eventEnd) ||
          (newEnd > eventStart && newEnd <= eventEnd) ||
          (eventStart >= newStart && eventEnd <= newEnd);

        return overlap;
      })
      .map((event) => event.locationId);

    console.log("unavailableLocationIds", unavailableLocationIds);

    // Return only available locations
    return eliteCareTreatmentLocations.filter(
      (loc) => !unavailableLocationIds.includes(loc.id),
    );
  };

  // Sum of the selected treatments' unit prices (an estimate; actual fee can vary)
  const calcEstimatedFee = (treatmentTypeIds) =>
    treatmentTypes
      .filter((type) => treatmentTypeIds.includes(type.id))
      .reduce((sum, type) => sum + (Number(type.unitPrice) || 0), 0);
  const estimatedFee = calcEstimatedFee(appointmentData.treatmentTypeId);
  const nextEstimatedFee = calcEstimatedFee(
    nextAppointmentData.treatmentTypeId,
  );

  const handleCreateCustomer = async () => {
    try {
      setIsCreatingCustomer(true);

      const res = await createCustomer({
        customerName: newCustomerName,
        phone: newCustomerPhone,
        remark: newCustomerRemark.trim() || null,
        cityId: newCustomerCity?.value ?? null,
        countryId: newCustomerIsForeigner
          ? (newCustomerCountry?.value ?? null)
          : LOCAL_COUNTRY_ID,
      });

      // bind created customer to appointment
      setAppointmentData((prev) => ({
        ...prev,
        customerId: res.data.result.customerId,
        customerName: res.data.result.customerName,
        contactNo: res.data.result.phone,
      }));

      // close modal & reset
      setShowCreateModal(false);
      setNewCustomerPhone("");
    } catch (error) {
      toast.error("Customer creation failed");
      console.error(error);
    } finally {
      setIsCreatingCustomer(false);
    }
  };

  return (
    <div className="container py-3">
      <TokenBoard
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        setAppointmentData={setAppointmentData}
        refreshAppointments={refreshAppointments}
        loadingTokens={loadingTokens}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        matchingTokens={matchingTokens}
        bookedTokens={bookedTokens}
        statusCounts={statusCounts}
        renderTokens={renderTokens}
        tokenHistoryCache={tokenHistoryCache}
        onSummaryCardClick={(category) => {
          setSummaryModalCategory(category);
          setIsSummaryModalOpen(true);
        }}
      />

      <SummaryTokensModal
        isOpen={isSummaryModalOpen}
        onClose={() => setIsSummaryModalOpen(false)}
        title={summaryCard.label}
        icon={summaryCard.icon}
        iconColor={summaryCard.iconColor}
        tokens={summaryTokens[summaryModalCategory] || []}
      />

      <CreateAppointmentModal
        isOpen={modalIsOpen}
        closeModalAndReset={closeModalAndReset}
        appointmentData={appointmentData}
        setAppointmentData={setAppointmentData}
        backendErrors={backendErrors}
        handleTokenNumberChange={handleTokenNumberChange}
        locationType={locationType}
        setLocationType={setLocationType}
        handleSubmit={handleSubmit}
        handleInputChange={handleInputChange}
        eliteAppointments={eliteAppointments}
        selectedEliteAppointment={selectedEliteAppointment}
        setSelectedEliteAppointment={setSelectedEliteAppointment}
        setStartTime={setStartTime}
        setEndTime={setEndTime}
        setSelectedEventId={setSelectedEventId}
        formErrors={formErrors}
        isLoadingPatients={isLoadingPatients}
        patientOptions={patientOptions}
        handlePatientSearch={handlePatientSearch}
        setNewCustomerName={setNewCustomerName}
        setNewCustomerPhone={setNewCustomerPhone}
        setNewCustomerCity={setNewCustomerCity}
        setNewCustomerRemark={setNewCustomerRemark}
        setNewCustomerCountry={setNewCustomerCountry}
        setNewCustomerIsForeigner={setNewCustomerIsForeigner}
        setShowCreateModal={setShowCreateModal}
        treatmentTypes={treatmentTypes}
        handleMultipleTreatmentTypeChange={handleMultipleTreatmentTypeChange}
        estimatedFee={estimatedFee}
        employeeClashError={employeeClashError}
        employees={employees}
        startTime={startTime}
        endTime={endTime}
        handleTimeChange={handleTimeChange}
        dateToTimeValue={dateToTimeValue}
        timeValueToDate={timeValueToDate}
        contactReasons={contactReasons}
        appointmentLogs={appointmentLogs}
        isRescheduleSectionOpen={isRescheduleSectionOpen}
        setIsRescheduleSectionOpen={setIsRescheduleSectionOpen}
        rescheduleData={rescheduleData}
        setRescheduleData={setRescheduleData}
        showRescheduleTokenError={showRescheduleTokenError}
        rescheduleTokenError={rescheduleTokenError}
        rescheduleError={rescheduleError}
        isSubmittingReschedule={isSubmittingReschedule}
        handleConfirmReschedule={handleConfirmReschedule}
        handleCancelReschedule={handleCancelReschedule}
        closeModal={closeModal}
        isClickedHandleSubmit={isClickedHandleSubmit}
        openNextAppointmentModal={openNextAppointmentModal}
        setIsConfirmIssueOpen={setIsConfirmIssueOpen}
      />

      <NextAppointmentModal
        isOpen={isNextAppointmentModalOpen}
        setIsNextAppointmentModalOpen={setIsNextAppointmentModalOpen}
        nextAppointmentData={nextAppointmentData}
        setNextAppointmentData={setNextAppointmentData}
        nextAppBackendErrors={nextAppBackendErrors}
        setNextAppBackendErrors={setNextAppBackendErrors}
        nextTokenError={nextTokenError}
        nextTokensStatus={nextTokensStatus}
        nextFieldError={nextFieldError}
        nextEmployeeError={nextEmployeeError}
        treatmentTypes={treatmentTypes}
        nextEstimatedFee={nextEstimatedFee}
        availableLocations={availableLocations}
        employees={employees}
        canSubmitNext={canSubmitNext}
        isSubmittingNext={isSubmittingNext}
        handleNextAppointmentTimeChange={handleNextAppointmentTimeChange}
        handleNextAppointmentSubmit={handleNextAppointmentSubmit}
        dateToTimeValue={dateToTimeValue}
        timeValueToDate={timeValueToDate}
      />

      <CreateCustomerModal
        show={showCreateModal}
        customerName={newCustomerName}
        setCustomerName={setNewCustomerName}
        phone={newCustomerPhone}
        setPhone={setNewCustomerPhone}
        city={newCustomerCity}
        setCity={setNewCustomerCity}
        remark={newCustomerRemark}
        setRemark={setNewCustomerRemark}
        country={newCustomerCountry}
        setCountry={setNewCustomerCountry}
        isForeigner={newCustomerIsForeigner}
        setIsForeigner={setNewCustomerIsForeigner}
        loading={isCreatingCustomer}
        onClose={() => setShowCreateModal(false)}
        onCreate={handleCreateCustomer}
      />

      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleDelete}
      />

      <ConfirmationModal
        isOpen={isConfirmIssueOpen}
        headerMessage="Confirm Issue Token"
        bodyMessage="Are you sure you want to issue a token for this appointment?"
        onClose={() => setIsConfirmIssueOpen(false)}
        onConfirm={() => {
          setIsConfirmIssueOpen(false);
          handleSubmit(null, true, false);
        }}
      />

      <ConfirmationModalForValidation
        isOpen={Boolean(nextWarning)}
        bodyMessage={`${nextWarning} Do you still want to create the appointment?`}
        onClose={() => setNextWarning("")}
        onConfirm={() => {
          setNextWarning("");
          handleNextAppointmentSubmit(true);
        }}
      />

      <AppointmentModalComponent
        show={showModal}
        onClose={closeResultModal}
        type={modalContent.type}
        message={modalContent.message}
      />
    </div>
  );
}

export default TokenGenerate;
