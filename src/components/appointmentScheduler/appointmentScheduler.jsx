import React, { useState, useEffect, useRef } from "react";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import Modal from "react-modal";
import DatePicker from "react-datepicker";
import TimeInput from "../common/TimeInput";
import {
  SchedulerEvent,
  SchedulerLegend,
  SchedulerSkeleton,
  STATUS_COLORS,
  schedulerCalendarProps,
} from "../common/schedulerCalendar";
import {
  appointmentTimeErrors,
  cardTimes,
  primaryEnd,
} from "../common/appointmentTimes";
import "react-datepicker/dist/react-datepicker.css";
import "bootstrap/dist/css/bootstrap.min.css";
import "./appointmentScheduler.css"; // Ensure this file contains your custom styles
import "../common/schedulerForm.css";
import {
  fetchAppointmentsByDateRange,
  deleteAppointment,
  fetchEmployees,
  fetchEmployeeSchedule,
  fetchEliteCareTreatmentLocations,
  addAppointment,
  fetchAppointments,
  fetchTreatmentTypesByLocation,
  fetchAppointmentDetails,
  fetchLeaveData,
  fetchDayOffsData,
  fetchShiftsData,
} from "../../services/appointmentSchedulerApi.js";
import { ConfirmationModal } from "../confirmationModal/confirmationModal.jsx";
import toast from "react-hot-toast";
import AppointmentModalComponent from "../appointmentModalComponent/appointmentModalComponent.jsx";
import moment from "moment";
import { EmployeeDayOffsModal } from "../employeeDayOffsModal/employeeDayOffsModal.jsx";
import { EmployeeLeavesModal } from "../employeeLeavesModal/employeeLeavesModal.jsx";
import { EmployeeShiftsModal } from "../employeeShiftsModal/employeeShiftsModal.jsx";
import { Tooltip } from "react-tooltip";
import { Autocomplete, TextField } from "@mui/material";
import { ConfirmationModalForValidation } from "../confirmationModalForValidation/confirmationModalForValidation.jsx";

Modal.setAppElement("#root");

function AppointmentScheduler() {
  const [currentEvents, setCurrentEvents] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dropEvent, setDropEvent] = useState([]);
  const [modalIsOpen, setModalIsOpen] = useState(false);
  const [selectedResource, setSelectedResource] = useState({});
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isConfirmModalOpenForValidation, setIsConfirmModalOpenForValidation] =
    useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalContent, setModalContent] = useState({ type: "", message: "" });
  const [appointmentData, setAppointmentData] = useState({
    scheduleDate: new Date(),
    employeeId: "",
    secondaryEmployeeId: "",
    doctorEmployeeId: "",
    customerName: "",
    contactNo: "",
    tokenNo: "",
    tokenIssueTime: new Date(),
    resourceId: "",
    remarks: "",
    locationId: "",
    treatmentTypeId: [], // Store selected treatment type IDs as an array
    appoinmentTreatments: [], // Initialize appoinmentTreatments as an empty array
  });
  const [employees, setEmployees] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [treatmentTypes, setTreatmentTypes] = useState([]);
  const [resources, setResources] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [formErrors, setFormErrors] = useState({
    customerName: false,
    contactNo: false,
    treatmentTypeId: false,
    // employeeId: false,
    scheduleDate: false,
  });
  // Employee double-booking (primary or secondary), keyed by slot so it clears on its own
  // once the employee, date or time changes.
  const [employeeClash, setEmployeeClash] = useState(null);

  const [isDayOffModalOpen, setIsDayOffModalOpen] = useState(false);
  const [isLeavesModalOpen, setIsLeavesModalOpen] = useState(false);
  const [isShiftsModalOpen, setIsShiftsModalOpen] = useState(false);
  const [dayOffsData, setDayOffsData] = useState([]);
  const [leavesData, setLeavesData] = useState([]);
  const [shiftsData, setShiftsData] = useState([]);
  const [startTime, setStartTime] = useState(new Date());
  const [endTime, setEndTime] = useState(new Date());
  const [actualStartTime, setActualStartTime] = useState(null);
  const [actualEndTime, setActualEndTime] = useState(null);
  const [actualSecondStartTime, setActualSecondStartTime] = useState(null);
  const [actualSecondEndTime, setActualSecondEndTime] = useState(null);
  const [isConfirmed, setIsConfirmed] = useState(false);
  useEffect(() => {
    if (!isConfirmModalOpenForValidation) toast.dismiss("booking-warning");
  }, [isConfirmModalOpenForValidation]);
  const [isClickedHandleSubmit, setIsClickedHandleSubmit] = useState(false);
  const [isEventDrop, setIsEventDrop] = useState(false);
  // The confirm window's own text, so it matches the toast instead of a generic message
  const [warningMessage, setWarningMessage] = useState("");
  // The toast needs a moment on screen before the confirm window covers it
  const showBookingWarning = (message) => {
    toast.error(message, { id: "booking-warning", duration: Infinity });
    setWarningMessage(message);
    setTimeout(() => setIsConfirmModalOpenForValidation(true), 300);
  };

  // Employee double-booking is never overridable (unlike room/leave/shift warnings above),
  // so it's just an error toast with no "proceed anyway" confirm window.
  const showBlockingError = (message) => {
    toast.error(message, { id: "booking-warning", duration: Infinity });
  };

  // Room conflicts show the confirm window's own text only, no separate toast (unlike
  // showBookingWarning above, used for leave/day-off/shift warnings).
  const showRoomConflictWarning = (message) => {
    setWarningMessage(message);
    setIsConfirmModalOpenForValidation(true);
  };

  // Fetch Employees and Treatment Types from API
  useEffect(() => {
    console.log("appointmentData scheduleDate", appointmentData);
    const loadData = async () => {
      try {
        const [empData, treatmentLocationData] = await Promise.all([
          fetchEmployees(),
          // fetchTreatmentTypes(),
          fetchEliteCareTreatmentLocations(),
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
      } catch (error) {
        console.error("Error loading data from API:", error);
      }
    };

    loadData();
  }, []);

  // Last calendar range FullCalendar asked for, so refreshAppointments can re-read the same range in place.
  const lastRangeRef = useRef(null);

  const handleDatesSet = async (dateInfo) => {
    lastRangeRef.current = dateInfo;
    const { startStr, endStr } = dateInfo;
    setIsRefreshing(true);
    try {
      const appointments = await fetchAppointmentsByDateRange(startStr, endStr);
      setCurrentEvents(formatAppointments(appointments)); // Format as needed for FullCalendar
    } catch (error) {
      console.error("Error fetching events for date range:", error);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Function to fetch and set Day Offs data
  const openDayOffsModal = async () => {
    const date = moment(startTime).format("YYYY-MM-DD");
    console.log(date);
    try {
      const data = await fetchDayOffsData(date);
      setDayOffsData(data);
      setIsDayOffModalOpen(true);
    } catch (error) {
      console.error("Error fetching day offs data:", error);
    }
  };

  // Function to fetch and set Leaves data
  const openShiftsModal = async () => {
    const date = moment(startTime).format("YYYY-MM-DD");
    try {
      const data = await fetchShiftsData(date);
      setShiftsData(data);
      setIsShiftsModalOpen(true);
    } catch (error) {
      console.error("Error fetching shifts data:", error);
    }
  };

  // Function to fetch and set Shifts data
  const openLeavesModal = async () => {
    const date = moment(startTime).format("YYYY-MM-DD");
    try {
      const data = await fetchLeaveData(date);
      setLeavesData(data);
      setIsLeavesModalOpen(true);
    } catch (error) {
      console.error("Error fetching leaves data:", error);
    }
  };

  const formatAppointments = (appointments) => {
    return appointments.map((appointment) => {
      const { start, end, primaryMs } = cardTimes(appointment);

      // Get all treatment types and join them with commas
      const treatmentTypes = appointment.appointmentTreatments
        ? appointment.appointmentTreatments
            .map((treatment) => treatment.treatmentType.name)
            .join(", ")
        : "";

      return {
        id: appointment.id,
        title: `${appointment.customerName}`,
        start,
        end,
        resourceId: appointment.locationId.toString(),
        employeeId: appointment.employeeId,
        backgroundColor: getBackgroundColor(
          appointment.employeeId,
          appointment.chitNo,
          appointment.actualFromTime,
          appointment.actualToTime,
          appointment.secondaryEmployeeId,
          appointment.actualToTimeSecond,
        ),
        extendedProps: {
          contactNo: appointment.contactNo,
          tokenNo: appointment.tokenNo,
          primaryMs,
          employeeName: appointment.employee
            ? appointment.employee.callingName
            : "",
          treatmentTypes: treatmentTypes,
        },
      };
    });
  };

  const handleInputChange = (event) => {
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

  const handleDateChange = (name, date) => {
    setAppointmentData({ ...appointmentData, [name]: date });
    setFormErrors((prevErrors) => ({ ...prevErrors, scheduleDate: !date }));
  };

  const getBackgroundColor = (
    employeeId,
    chitNo,
    actualStart,
    actualend,
    secondaryEmployeeId,
    actualSecondEnd,
  ) => {
    if (
      (employeeId == null || employeeId == "") &&
      (chitNo == null || chitNo == "")
    ) {
      // Luminous dark gray
      return STATUS_COLORS.unassigned;
    } else if (
      (employeeId == null || employeeId == "") &&
      chitNo != null &&
      chitNo != ""
    ) {
      // Luminous red
      return STATUS_COLORS.noEmployee;
    } else if (
      employeeId != null &&
      employeeId != "" &&
      (chitNo == null || chitNo == "")
    ) {
      // Luminous orange
      return STATUS_COLORS.noToken;
    } else if (
      employeeId != null &&
      employeeId != "" &&
      chitNo != null &&
      chitNo != "" &&
      actualStart != null &&
      actualStart != "" &&
      actualend != null &&
      actualend != "" &&
      // A second employee assigned but not yet checked out keeps the appointment "in progress"
      (secondaryEmployeeId == null ||
        secondaryEmployeeId == "" ||
        (actualSecondEnd != null && actualSecondEnd != ""))
    ) {
      // Luminous green
      return STATUS_COLORS.completed;
    } else {
      // Luminous blue
      return STATUS_COLORS.booked;
    }
  };

  function formatTimeForCSharp(date) {
    console.log("formatTimeForCSharp", date);
    const hours = date.getHours().toString().padStart(2, "0");
    const minutes = date.getMinutes().toString().padStart(2, "0");
    const seconds = date.getSeconds().toString().padStart(2, "0");
    return `${hours}:${minutes}:${seconds}`;
  }

  function parseTime(timeStr) {
    // Check if time is in standard 12-hour format and convert to 24-hour format
    let [hours, minutes, seconds] = timeStr.split(":");
    const period = seconds.slice(-2);
    seconds = seconds.slice(0, 2);

    if (period.toLowerCase() === "pm" && hours !== "12") {
      hours = parseInt(hours, 10) + 12;
    } else if (period.toLowerCase() === "am" && hours === "12") {
      hours = "00";
    }

    hours = parseInt(hours, 10);
    minutes = parseInt(minutes, 10);
    seconds = parseInt(seconds, 10);

    // Special case for midnight to be represented as end of the day
    if (hours === 0 && minutes === 0 && seconds === 0) {
      hours = 24;
    }

    return new Date(1970, 0, 1, hours, minutes, seconds);
  }

  function isWithinWorkHours(appStart, appEnd, workStart, workEnd) {
    return appStart >= workStart && appEnd <= workEnd;
  }

  const employeeSlotKey = [
    appointmentData.employeeId,
    appointmentData.secondaryEmployeeId,
    appointmentData.scheduleDate,
    appointmentData.startTime,
    appointmentData.endTime,
  ].join("|");
  const employeeClashField =
    employeeClash?.slot === employeeSlotKey ? employeeClash.field : null;
  const employeeClashMessage =
    employeeClash?.slot === employeeSlotKey ? employeeClash.message : null;
  // the toast goes away with the red dropdown: another employee, date or time, or the window closed
  useEffect(() => {
    if (!employeeClashMessage || !modalIsOpen) {
      toast.dismiss("scheduler-employee-clash");
    }
  }, [employeeClashMessage, modalIsOpen]);

  const handleSubmit = async (event) => {
    // Times must be inside working hours and in order (see appointmentTimes.js)
    const timeProblems = appointmentTimeErrors(appointmentData);
    if (timeProblems.length) {
      if (event) event.preventDefault();
      setModalContent({ type: "error", message: timeProblems.join(" ") });
      setShowModal(true);
      return;
    }

    console.log("handleSubmit appointmentData", appointmentData);
    setIsClickedHandleSubmit(true);
    if (event) event.preventDefault();

    toast.dismiss();

    // Check required fields and set errors
    const errors = {
      customerName: !appointmentData.customerName,
      contactNo: !appointmentData.contactNo,
      treatmentTypeId: !appointmentData.treatmentTypeId,
      // employeeId: !appointmentData.employeeId,
      scheduleDate: !appointmentData.scheduleDate,
    };

    setFormErrors(errors);

    // If any field has an error, stop the form submission
    if (Object.values(errors).some((error) => error)) {
      console.log("Validation errors", errors);
      return;
    }

    // appointmentData.startTime/endTime keep their old date after a date-only change
    // (handleDateChange only updates scheduleDate), so re-date them before comparing.
    const scheduleDateForTimes = moment(appointmentData.scheduleDate);
    const onScheduleDate = (time) =>
      moment(time)
        .set({
          year: scheduleDateForTimes.year(),
          month: scheduleDateForTimes.month(),
          date: scheduleDateForTimes.date(),
        })
        .toDate();
    const startTime = onScheduleDate(appointmentData.startTime);
    const endTime = onScheduleDate(appointmentData.endTime);

    if (appointmentData.employeeId) {
      // Find the selected employee
      // const selectedTreatment = treatmentTypes.find(type => type.id.toString() === appointmentData.treatmentTypeId);
      const selectedEmployee = employees.find(
        (emp) => emp.id.toString() === appointmentData.employeeId,
      );
      setSelectedEmployee(selectedEmployee);

      if (!selectedEmployee) {
        toast.error("Selected employee is invalid.", { id: "scheduler-error" });
        return;
      }

      const employeeConflict = currentEvents.find((event) => {
        if (
          appointmentData.id &&
          event.id.toString() === appointmentData.id.toString()
        )
          return false;

        console.log(
          "current event: ",
          appointmentData.id,
          "checking event: ",
          event.id,
        );

        const eventEmployeeId = event.employeeId;
        const eventStart = moment(event.start).toDate();
        const eventEnd = moment(event.end).toDate();
        // Inclusive bounds so a zero-gap back-to-back booking (one ends exactly
        // when the other starts) still counts as a conflict for the same employee/room.
        const isStartWithinEvent =
          startTime >= eventStart && startTime <= eventEnd;
        const isEndWithinEvent = endTime >= eventStart && endTime <= eventEnd;
        const isEventWithinNew = eventStart >= startTime && eventEnd <= endTime;

        // Check if the employee is the same but the resource is different
        const isSameEmployee = eventEmployeeId === selectedEmployee.id;
        const isDifferentResource =
          event.resourceId !== appointmentData.resourceId;

        // If same employee but different resource, allow it (no overlap)
        if (isSameEmployee && isDifferentResource) return false;

        // Otherwise, check for overlaps
        return (
          isSameEmployee &&
          (isStartWithinEvent || isEndWithinEvent || isEventWithinNew)
        );
      });

      // Employee double-booking is never overridable, so this always blocks (no "&& !isConfirmed":
      // confirming an earlier room/shift warning must not let an employee clash slip through too).
      if (employeeConflict) {
        const conflictToken = employeeConflict.extendedProps?.tokenNo;
        showBlockingError(
          `${selectedEmployee.fullName} already has an appointment from ${moment(employeeConflict.start).format("h:mm A")} to ${moment(employeeConflict.end).format("h:mm A")} on this date` +
            (conflictToken ? ` (Token ${conflictToken})` : "") +
            ".",
        );
        return;
      }

      const scheduleDate = moment(appointmentData.scheduleDate).toDate();

      // No published roster for the date says nothing about availability (it may just not be
      // published yet), so unlike leave/day-off/outside-shift below, this is not a warning.
      const employeeSchedule = await fetchEmployeeSchedule(
        selectedEmployee.id,
        scheduleDate,
      );

      const st = new Date(startTime);
      const ed = new Date(endTime);

      // Extract the time part in 24-hour format (HH:mm:ss)
      const startTimeString = st.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false, // 24-hour format
      });

      const endTimeString = ed.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false, // 24-hour format
      });

      if (employeeSchedule) {
        const convertedFromShift = employeeSchedule.shiftMaster.fromTime;
        const convertedToShift = employeeSchedule.shiftMaster.toTime;

        console.log("startTime:", startTime);
        console.log("endTime:", endTime);
        console.log("startTimeString:", startTimeString);
        console.log("endTimeString:", endTimeString);
        console.log(
          "employeeSchedule.shiftMaster.fromTime:",
          employeeSchedule.shiftMaster.fromTime,
        );
        console.log(
          "employeeSchedule.shiftMaster.toTime:",
          employeeSchedule.shiftMaster.toTime,
        );

        const isValid = isWithinWorkHours(
          startTimeString,
          endTimeString,
          convertedFromShift,
          convertedToShift,
        );

        if (!isValid && !isConfirmed) {
          showBookingWarning(
            `The appointment time does not align with ${selectedEmployee.fullName}'s working hours. Shift of the selected employee is ${employeeSchedule.shiftMaster.fromTime} - ${employeeSchedule.shiftMaster.toTime}`,
          );
          return;
        }
      }
    }

    // Check for overlapping appointments within the same resource (e.g., room, machine).
    // "Doctor Room Waiting" / "Elite Care Waiting" are shared waiting areas, not exclusive
    // rooms, so they're exempt from this check.
    if (appointmentData.resourceId) {
      const selectedResource = resources.find(
        (resource) => resource.id.toString() === appointmentData.resourceId,
      );
      const isSharedWaitingArea =
        selectedResource?.name === "Doctor Room Waiting" ||
        selectedResource?.name === "Elite Care Waiting";

      const resourceConflict = isSharedWaitingArea
        ? null
        : currentEvents.find((event) => {
            if (
              appointmentData.id &&
              event.id.toString() === appointmentData.id.toString()
            )
              return false;
            const eventResourceId = event.resourceId;
            const eventStart = moment(event.start).toDate();
            const eventEnd = moment(event.end).toDate();
            // Inclusive bounds so a zero-gap back-to-back booking (one ends exactly
            // when the other starts) still counts as a conflict for the same employee/room.
            const isStartWithinEvent =
              startTime >= eventStart && startTime <= eventEnd;
            const isEndWithinEvent =
              endTime >= eventStart && endTime <= eventEnd;
            const isEventWithinNew =
              eventStart >= startTime && eventEnd <= endTime;

            return (
              eventResourceId === appointmentData.resourceId &&
              (isStartWithinEvent || isEndWithinEvent || isEventWithinNew)
            );
          });

      if (resourceConflict && !isConfirmed) {
        showRoomConflictWarning(
          `${selectedResource?.name || "The selected room"} is already in use from ${moment(resourceConflict.start).format("h:mm A")} to ${moment(resourceConflict.end).format("h:mm A")}.`,
        );
        return;
      }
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

    const actualStartTime = appointmentData.actualStartTime
      ? formatTimeForCSharp(appointmentData.actualStartTime)
      : null;
    const actualEndTime = appointmentData.actualEndTime
      ? formatTimeForCSharp(appointmentData.actualEndTime)
      : null;

    const actualSecondStartTime = appointmentData.actualSecondStartTime
      ? formatTimeForCSharp(appointmentData.actualSecondStartTime)
      : null;
    const actualSecondEndTime = appointmentData.actualSecondEndTime
      ? formatTimeForCSharp(appointmentData.actualSecondEndTime)
      : null;

    const appointmentDataToSend = {
      Id: appointmentData.id != 0 ? appointmentData.id : 0,
      ScheduleDate: appointmentData.scheduleDate,
      EmployeeId: appointmentData.employeeId ? appointmentData.employeeId : 0,
      SecondaryEmployeeId: appointmentData.secondaryEmployeeId
        ? appointmentData.secondaryEmployeeId
        : 0,
      DoctorEmployeeId: appointmentData.doctorEmployeeId
        ? appointmentData.doctorEmployeeId
        : 0,
      CustomerName: appointmentData.customerName,
      ContactNo: appointmentData.contactNo,
      FromTime: formatTimeForCSharp(appointmentData.startTime),
      ToTime: formatTimeForCSharp(appointmentData.endTime),
      ActualFromTime: actualStartTime,
      ActualToTime: actualEndTime,
      ActualFromTimeSecond: actualSecondStartTime,
      ActualToTimeSecond: actualSecondEndTime,
      EnteredBy: userId,
      EnteredDate: new Date().toISOString(),
      TokenNo: appointmentData.tokenNo == "" ? null : appointmentData.tokenNo,
      Remarks: appointmentData.remarks,
      LocationId: appointmentData.resourceId,
      appoinmentTreatments: treatmentModels,
    };

    console.log("appointmentDataToSend", appointmentDataToSend);
    console.log(
      "isConfirmModalOpenForValidation",
      isConfirmModalOpenForValidation,
    );
    //if(!isConfirmModalOpenForValidation) {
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

      const clashField =
        error.response?.status === 400 ? error.response.data?.field : null;
      if (clashField === "employeeId" || clashField === "secondaryEmployeeId") {
        const message = error.response.data.message;
        setEmployeeClash({ slot: employeeSlotKey, field: clashField, message });
        toast.error(message, { id: "scheduler-employee-clash" });
        return;
      }

      if (appointmentData.id != 0 && appointmentData.id != undefined) {
        setModalContent({
          type: "error",
          message: "Failed to update appointment",
        });
      } else {
        setModalContent({
          type: "error",
          message: "Failed to create appointment",
        });
      }
      setShowModal(true);
      return;
    }

    refreshAppointments(); // Fetch appointments again or adjust state directly
    setModalIsOpen(false);
    resetAppointmentForm({ keepResultModal: true }); // Clear the form but keep the success popup
    setSelectedResource({});
    // }
  };

  // Re-read the visible calendar range in place (used to be a full page reload).
  const refreshAppointments = async () => {
    if (lastRangeRef.current) {
      await handleDatesSet(lastRangeRef.current);
    }
  };

  // keepResultModal: after a save the success popup must stay on screen (the page reload that used to
  // wipe it is gone). The calendar events are NOT cleared here; refreshAppointments re-reads them.
  const resetAppointmentForm = ({ keepResultModal = false } = {}) => {
    setEmployeeClash(null);
    setWarningMessage("");
    setAppointmentData({
      id: undefined,
      scheduleDate: new Date(),
      treatmentTypeId: [],
      employeeId: "",
      secondaryEmployeeId: "",
      doctorEmployeeId: "",
      customerName: "",
      contactNo: "",
      tokenNo: "",
      tokenIssueTime: new Date(),
      resourceId: "",
      remarks: "",
      locationId: "",
      appoinmentTreatments: [],
    });
    setSelectedEventId(null);
    setSelectedEmployee(null);
    toast.dismiss();
    setFormErrors({
      customerName: false,
      contactNo: false,
      treatmentTypeId: false,
      scheduleDate: false,
    });
    setDropEvent([]);
    setModalIsOpen(false);
    setSelectedResource({});
    setIsConfirmModalOpen(false);
    setIsConfirmModalOpenForValidation(false);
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
    setIsConfirmed(false);
    setIsClickedHandleSubmit(false);
    setIsEventDrop(false);
  };

  const handleEventDrop = async (info) => {
    const { event } = info;
    setDropEvent(info);
    const startTime = moment(event.start).toDate();
    const endTime = primaryEnd(event);
    setIsEventDrop(true);

    try {
      const appointmentDetails = await fetchAppointmentDetails(event.id);
      const treatmentTypeIds = appointmentDetails.appointmentTreatments.map(
        (treatment) => treatment.treatmentTypeId,
      );

      console.log("treatmentTypeIds", appointmentDetails);

      const treatmentTypesbyLocations = await fetchTreatmentTypesByLocation();
      const scheduleDate = moment(startTime).toDate();
      console.log("Schedule Date:", scheduleDate);

      // Employee-based validations - CORRECTED VERSION
      if (appointmentDetails.employeeId) {
        const treatmentTypesNew = treatmentTypesbyLocations.filter(
          (item) => item.locationId === parseInt(event._def.resourceIds[0]),
        );
        const selectedEmployee = employees.find(
          (emp) =>
            emp.id.toString() === appointmentDetails.employeeId.toString(),
        );

        // CHECK 1: Employee overlap (same employee, any resource)
        const employeeConflictEvent = currentEvents.find((event) => {
          if (event.id.toString() === info.event.id.toString()) return false;

          console.log(
            "EMPLOYEE OVERLAP CHECK - current dropped event:",
            info.event.id,
            "checking event:",
            event.id,
          );

          const eventEmployeeId = event.employeeId;
          const isSameEmployee =
            Number(eventEmployeeId) === Number(selectedEmployee.id);

          if (!isSameEmployee) return false; // Only check same employee

          // Inclusive bounds so a zero-gap back-to-back booking still counts as a conflict.
          const hasTimeOverlap =
            moment(startTime).isSameOrBefore(primaryEnd(event)) &&
            moment(endTime).isSameOrAfter(event.start);

          console.log("Employee overlap details:", {
            eventEmployeeId,
            selectedEmployeeId: selectedEmployee.id,
            isSameEmployee,
            hasTimeOverlap,
          });

          return hasTimeOverlap;
        });
        const isEmployeeOverlap = Boolean(employeeConflictEvent);

        console.log("Employee overlap result:", isEmployeeOverlap);

        // CHECK 2: Resource overlap (same resource, any employee). "Doctor Room Waiting" /
        // "Elite Care Waiting" are shared waiting areas, not exclusive rooms, so they're exempt.
        const newResourceId = Number(info.event._def.resourceIds[0]);
        const newResourceName = resources.find(
          (resource) => Number(resource.id) === newResourceId,
        )?.name;
        const isDroppedIntoSharedWaitingArea =
          newResourceName === "Doctor Room Waiting" ||
          newResourceName === "Elite Care Waiting";
        const isResourceOverlapWithEmployee =
          !isDroppedIntoSharedWaitingArea &&
          currentEvents.some((event) => {
            if (event.id.toString() === info.event.id.toString()) return false;

            console.log(
              "RESOURCE OVERLAP CHECK - current dropped event:",
              info.event.id,
              "checking event:",
              event.id,
            );

            const eventResourceId = Number(event.resourceId);
            const isSameResource = eventResourceId === newResourceId;

            if (!isSameResource) return false; // Only check same resource

            // Inclusive bounds so a zero-gap back-to-back booking still counts as a conflict.
            const hasTimeOverlap =
              moment(startTime).isSameOrBefore(event.end) &&
              moment(endTime).isSameOrAfter(event.start);

            console.log("Resource overlap details:", {
              eventResourceId,
              newResourceId,
              isSameResource,
              hasTimeOverlap,
            });

            return hasTimeOverlap;
          });

        console.log("Resource overlap result:", isResourceOverlapWithEmployee);

        // Employee double-booking is never overridable, so it always blocks (no "&& !isConfirmed":
        // confirming the room warning below must not let an employee clash slip through too).
        if (employeeConflictEvent) {
          const conflictToken = employeeConflictEvent.extendedProps?.tokenNo;
          showBlockingError(
            `The employee ${selectedEmployee.fullName} already has an appointment during this time slot` +
              (conflictToken ? ` (Token ${conflictToken})` : "") +
              ".",
          );
          return;
        }

        // Room overlap is a soft, overridable warning.
        if (isResourceOverlapWithEmployee && !isConfirmed) {
          showRoomConflictWarning(
            `The selected room is already in use during this time slot.`,
          );
          return; // Stop execution
        }

        // No published roster for the date says nothing about availability (it may just not be
        // published yet), so unlike leave/day-off/outside-shift, this is not a warning.
        const employeeSchedule = await fetchEmployeeSchedule(
          selectedEmployee.id,
          scheduleDate,
        );

        const st = new Date(startTime);
        const ed = new Date(endTime);

        // Extract the time part in 24-hour format (HH:mm:ss)
        const startTimeString = st.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false, // 24-hour format
        });

        const endTimeString = ed.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false, // 24-hour format
        });

        if (employeeSchedule) {
          const convertedFromShift = employeeSchedule.shiftMaster.fromTime;
          const convertedToShift = employeeSchedule.shiftMaster.toTime;

          console.log("startTime:", startTime);
          console.log("endTime:", endTime);
          console.log("startTimeString:", startTimeString);
          console.log("endTimeString:", endTimeString);
          console.log("convertedFromShift:", convertedFromShift);
          console.log("convertedToShift:", convertedToShift);

          const isValid = isWithinWorkHours(
            startTimeString,
            endTimeString,
            convertedFromShift,
            convertedToShift,
          );

          if (!isValid && !isConfirmed) {
            toast.error(
              `The appointment time does not align with the ${selectedEmployee.fullName}'s working hours. Shift of the selected employee is ${employeeSchedule.shiftMaster.fromTime} - ${employeeSchedule.shiftMaster.toTime}`,
              { id: "booking-warning", duration: Infinity },
            );
            console.log("setIsConfirmModalOpenForValidation7");
            setIsConfirmModalOpenForValidation(true);
            return; // Stop execution
          }
        }
      }

      // Resource overlap check - AGGRESSIVE TYPE FIX. "Doctor Room Waiting" /
      // "Elite Care Waiting" are shared waiting areas, not exclusive rooms, so they're exempt.
      const newResourceId = parseInt(info.event._def.resourceIds[0]);
      const newResourceName = resources.find(
        (resource) => Number(resource.id) === Number(newResourceId),
      )?.name;
      const isDroppedIntoSharedWaitingArea =
        newResourceName === "Doctor Room Waiting" ||
        newResourceName === "Elite Care Waiting";

      const isResourceOverlap =
        !isDroppedIntoSharedWaitingArea &&
        currentEvents.some((event) => {
          if (event.id.toString() === info.event.id.toString()) return false;

          // Force both to numbers for comparison
          const eventResourceId = Number(event.resourceId);
          const newResourceIdNum = Number(newResourceId);

          console.log(
            `Resource comparison: ${eventResourceId} (${typeof eventResourceId}) vs ${newResourceIdNum} (${typeof newResourceIdNum})`,
          );

          if (eventResourceId !== newResourceIdNum) return false;

          // Simple time overlap check
          const eventStart = new Date(event.start);
          const eventEnd = new Date(event.end);

          // Inclusive bounds so a zero-gap back-to-back booking still counts as a conflict.
          return startTime <= eventEnd && endTime >= eventStart;
        });

      console.log("Final isResourceOverlap result:", isResourceOverlap);
      console.log("=== END DEBUG INFO ===");

      if (isResourceOverlap && !isConfirmed) {
        showRoomConflictWarning(
          `The selected room is already in use during this time slot.`,
        );
        return;
      }

      // Only proceed if all validations pass or user has confirmed
      const userId = sessionStorage.getItem("userId");

      const updatedEvents = currentEvents.map((ev) => {
        if (ev.id === event.id) {
          return { ...ev, start: startTime, end: endTime };
        }
        return ev;
      });

      setCurrentEvents(updatedEvents);

      // Map treatment type IDs to AppoinmentTreatmentRequestModel
      const treatmentModels = treatmentTypeIds.map((treatmentTypeId) => ({
        Id: 0, // Assuming new appointment (you can set as needed)
        AppoinmentId: null, // Since it's a new appointment
        TreatmentTypeId: parseInt(treatmentTypeId, 10), // Convert to integer
      }));

      setAppointmentData({
        id: event.id,
        scheduleDate: scheduleDate,
        startTime: startTime,
        endTime: endTime,
        actualStartTime: appointmentDetails.actualFromTime,
        actualEndTime: appointmentDetails.actualToTime,
        actualSecondStartTime: appointmentDetails.actualFromTimeSecond,
        actualSecondEndTime: appointmentDetails.actualToTimeSecond,
        treatmentTypeId: treatmentTypeIds,
        employeeId: appointmentDetails.employeeId
          ? appointmentDetails.employeeId.toString()
          : 0,
        secondaryEmployeeId: appointmentDetails.secondaryEmployeeId
          ? appointmentDetails.secondaryEmployeeId.toString()
          : 0,
        doctorEmployeeId: appointmentDetails.doctorEmployeeId
          ? appointmentDetails.doctorEmployeeId.toString()
          : 0,
        customerName: appointmentDetails.customerName,
        contactNo: appointmentDetails.contactNo,
        tokenNo: appointmentDetails.tokenNo,
        resourceId: event._def.resourceIds[0],
        remarks: appointmentDetails.remarks,
        appoinmentTreatments: treatmentModels,
      });

      const appointmentDataToSend = {
        Id: event.id,
        ScheduleDate: moment(scheduleDate).toISOString(),
        EmployeeId: appointmentDetails.employeeId
          ? appointmentDetails.employeeId
          : 0,
        SecondaryEmployeeId: appointmentDetails.secondaryEmployeeId
          ? appointmentDetails.secondaryEmployeeId
          : 0,
        DoctorEmployeeId: appointmentDetails.doctorEmployeeId
          ? appointmentDetails.doctorEmployeeId
          : 0,
        CustomerName: appointmentDetails.customerName,
        ContactNo: appointmentDetails.contactNo,
        FromTime: moment(startTime).format("HH:mm:ss"),
        ToTime: moment(endTime).format("HH:mm:ss"),
        ActualFromTime: appointmentDetails.actualFromTime,
        ActualToTime: appointmentDetails.actualToTime,
        ActualFromTimeSecond: appointmentDetails.actualFromTimeSecond,
        ActualToTimeSecond: appointmentDetails.actualToTimeSecond,
        EnteredBy: userId,
        EnteredDate: moment().toISOString(),
        TokenNo:
          appointmentDetails.tokenNo == "" ? null : appointmentDetails.tokenNo,
        Remarks: appointmentDetails.remarks,
        LocationId: event._def.resourceIds[0],
        AppoinmentTreatments: treatmentModels,
      };

      console.log("appointmentDataToSend", appointmentDataToSend);
      const createdAppointment = await addAppointment(appointmentDataToSend);
      setModalContent({
        type: "success",
        message: "Appointment updated successfully!",
      });
      setShowModal(true);
      console.log("Appointment created:", createdAppointment);
      refreshAppointments(); // Fetch appointments again or adjust state directly
      setModalIsOpen(false);
      resetAppointmentForm({ keepResultModal: true }); // Clear the form but keep the success popup
      setSelectedResource({});
    } catch (error) {
      console.error("Failed to update appointment:", error);
      setModalContent({
        type: "error",
        message: "Failed to update appointment",
      });
      setShowModal(true);
    }
  };

  useEffect(() => {
    console.log("Current events updated:", currentEvents);
  }, [currentEvents]);

  const handleDelete = async () => {
    try {
      console.log("appointment dataaaaaaaaa", appointmentData);
      const userId = sessionStorage.getItem("userId");
      await deleteAppointment(selectedEventId, userId, appointmentData.remarks);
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
      alert("Could not delete the appointment. Please try again.");
    }
    setIsConfirmModalOpen(false); // Close the confirmation modal
    setModalIsOpen(false); // Close the main modal
  };

  const handleValidationConfirmation = async () => {
    console.log("handleValidationConfirmation");
    setIsConfirmModalOpenForValidation(false); // Close the confirmation modal
    // Leave the main modal open: the resubmit below (via the useEffect) may still fail
    // (e.g. a real employee clash from the backend), and closing early would hide that
    // error's inline field highlight and let the toast-dismiss effect kill its toast too.
    setIsConfirmed(true);
  };

  // Use useEffect to handle submit after confirmation modal closes
  useEffect(() => {
    if (!isConfirmModalOpenForValidation && isConfirmed) {
      if (isClickedHandleSubmit) {
        handleSubmit();
      } else if (isEventDrop) {
        handleEventDrop(dropEvent);
      }
      setIsConfirmed(false);
    }
  }, [
    isConfirmModalOpenForValidation,
    isConfirmed,
    dropEvent,
    isClickedHandleSubmit,
    isEventDrop,
  ]);

  // OK / X on the success-or-error popup. It used to share closeModal (which opens the delete
  // confirmation) and relied on the page reload to hide that again; now it only closes the popup.
  // After an error the calendar is re-read, so an event dragged to a slot that failed to save snaps back.
  const closeResultModal = () => {
    const wasError = modalContent.type === "error";
    setShowModal(false);
    setModalContent({ type: "", message: "" });
    if (wasError) refreshAppointments();
  };

  const closeModal = () => {
    console.log("Opening confirmation modal");
    setIsConfirmModalOpen(true); // This should trigger the modal to open
  };

  // Add useEffect to monitor the state of isConfirmModalOpen
  useEffect(() => {
    console.log("isConfirmModalOpen changed to: ", isConfirmModalOpen);
  }, [isConfirmModalOpen]);

  // Add useEffect to monitor the state of isConfirmModalOpenForValidation
  useEffect(() => {
    console.log(
      "isConfirmModalOpenForValidation changed to: ",
      isConfirmModalOpenForValidation,
    );
  }, [isConfirmModalOpenForValidation]);

  const handleTimeChange = (date, name) => {
    console.log("treatmentTypes", treatmentTypes);

    if (name === "startTime") {
      toast.dismiss();

      // Check required fields and set errors
      const errors = {
        customerName: !appointmentData.customerName,
        contactNo: !appointmentData.contactNo,
        treatmentTypeId: !appointmentData.treatmentTypeId,
        // employeeId: !appointmentData.employeeId,
        scheduleDate: !appointmentData.scheduleDate,
      };

      setFormErrors(errors);

      // If any field has an error, stop the form submission
      if (Object.values(errors).some((error) => error)) {
        console.log("Validation errors", errors);
        return;
      }

      setStartTime(date);

      let totalDurationMilliseconds = 0; // Initialize total duration for multiple treatments

      // Iterate over the selected treatment type IDs
      appointmentData.treatmentTypeId.forEach((option) => {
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

  const handleActualTimeChange = (date, name) => {
    if (name === "actualStartTime") {
      setActualStartTime(date);

      // Update the appointmentData state with the new startTime and calculated endTime
      setAppointmentData((prevState) => ({
        ...prevState,
        actualStartTime: date,
      }));
    }

    if (name === "actualEndTime") {
      setActualEndTime(date);
      // Update the appointmentData state with the new startTime and calculated endTime
      setAppointmentData((prevState) => ({
        ...prevState,
        actualEndTime: date,
      }));
    }
  };

  const handleRemoveEmployee = () => {
    setAppointmentData((prev) => ({
      ...prev,
      employeeId: "",
      actualStartTime: null,
      actualEndTime: null,
    }));
    setActualStartTime(null);
    setActualEndTime(null);
    setSelectedEmployee(null);
    setEmployeeClash(null);
  };

  const handleRemoveSecondaryEmployee = () => {
    setAppointmentData((prev) => ({
      ...prev,
      secondaryEmployeeId: "",
      actualSecondStartTime: null,
      actualSecondEndTime: null,
    }));
    setActualSecondStartTime(null);
    setActualSecondEndTime(null);
    setEmployeeClash(null);
  };

  const handleActualSecondTimeChange = (date, name) => {
    if (name === "actualSecondStartTime") {
      setActualSecondStartTime(date);

      // Update the appointmentData state with the new startTime and calculated endTime
      setAppointmentData((prevState) => ({
        ...prevState,
        actualSecondStartTime: date,
      }));
    }

    if (name === "actualSecondEndTime") {
      setActualSecondEndTime(date);
      // Update the appointmentData state with the new startTime and calculated endTime
      setAppointmentData((prevState) => ({
        ...prevState,
        actualSecondEndTime: date,
      }));
    }
  };

  const handleEventClick = async (clickInfo) => {
    const { event } = clickInfo;

    try {
      setSelectedEventId(event.id);

      // Simulate fetching details, replace this with your actual fetch call
      const appointmentDetails = await fetchAppointmentDetails(event.id);

      if (!appointmentDetails.scheduleDate) {
        toast.error(`Schedule date is missing in the appointment details.`, {
          id: "scheduler-error",
        });
        console.error("Schedule date is missing in the appointment details.");
        return;
      }

      const startTime = new Date(
        `${appointmentDetails.scheduleDate.split("T")[0]}T${appointmentDetails.fromTime}`,
      );
      const endTime = new Date(
        `${appointmentDetails.scheduleDate.split("T")[0]}T${appointmentDetails.toTime}`,
      );

      const actualStartTime = appointmentDetails.actualFromTime
        ? new Date(
            `${appointmentDetails.scheduleDate.split("T")[0]}T${appointmentDetails.actualFromTime}`,
          )
        : null;
      const actualEndTime = appointmentDetails.actualToTime
        ? new Date(
            `${appointmentDetails.scheduleDate.split("T")[0]}T${appointmentDetails.actualToTime}`,
          )
        : null;

      const actualSecondStartTime = appointmentDetails.actualFromTimeSecond
        ? new Date(
            `${appointmentDetails.scheduleDate.split("T")[0]}T${appointmentDetails.actualFromTimeSecond}`,
          )
        : null;
      const actualSecondEndTime = appointmentDetails.actualToTimeSecond
        ? new Date(
            `${appointmentDetails.scheduleDate.split("T")[0]}T${appointmentDetails.actualToTimeSecond}`,
          )
        : null;

      // Make sure the selected resource exists in your state before setting it
      const foundResource = resources.find(
        (r) => r.id === appointmentDetails.locationId,
      );
      if (!foundResource) {
        toast.error(`Selected resource not found.`, { id: "scheduler-error" });
        console.error("Selected resource not found.");
        return;
      }

      setSelectedResource(foundResource);

      const treatmentTypesbyLocations = await fetchTreatmentTypesByLocation();
      //const treatmentTypes = treatmentTypesbyLocations.filter(item => item.locationId === foundResource.id);
      setTreatmentTypes(treatmentTypesbyLocations);
      console.log("appointmentDetails newwwwwwwwww", appointmentDetails);
      const treatmentTypeIds = appointmentDetails.appointmentTreatments.map(
        (treatment) => treatment.treatmentTypeId,
      );

      // Ensure appointment treatments are mapped correctly
      const appointmentTreatments =
        appointmentDetails.appointmentTreatments.map((treatment) => ({
          Id: treatment.id, // Assuming new appointment (you can set as needed)
          AppoinmentId: treatment.appoinmentId, // Since it's a new appointment
          TreatmentTypeId: parseInt(treatment.treatmentTypeId, 10), // Convert to integer
        }));
      console.log("startTime", startTime, " endTime", endTime);
      console.log(
        "actualStartTime",
        actualStartTime,
        " actualEndTime",
        actualEndTime,
      );
      setAppointmentData({
        id: event.id,
        scheduleDate: appointmentDetails.scheduleDate,
        startTime: startTime,
        endTime: endTime,
        actualStartTime: actualStartTime,
        actualEndTime: actualEndTime,
        actualSecondStartTime: actualSecondStartTime,
        actualSecondEndTime: actualSecondEndTime,
        employeeId: appointmentDetails.employeeId
          ? appointmentDetails.employeeId.toString()
          : "",
        secondaryEmployeeId: appointmentDetails.secondaryEmployeeId
          ? appointmentDetails.secondaryEmployeeId.toString()
          : "",
        doctorEmployeeId: appointmentDetails.doctorEmployeeId
          ? appointmentDetails.doctorEmployeeId.toString()
          : "",
        customerName: appointmentDetails.customerName,
        contactNo: appointmentDetails.contactNo,
        tokenNo: appointmentDetails.tokenNo,
        resourceId: foundResource.id.toString(),
        remarks: appointmentDetails.remarks,
        treatmentTypeId: treatmentTypeIds,
        appointmentTreatments: appointmentTreatments,
      });

      setStartTime(startTime);
      setEndTime(endTime);
      setActualStartTime(actualStartTime);
      setActualEndTime(actualEndTime);
      setActualSecondStartTime(actualSecondStartTime);
      setActualSecondEndTime(actualSecondEndTime);
      setModalIsOpen(true);
    } catch (error) {
      console.error("Error fetching appointment details:", error);
    }
  };

  const closeModalAndReset = () => {
    console.log("closedddddddddddddddd");
    refreshAppointments(); // Refresh appointments or reset state as needed
    resetAppointmentForm(); // Reset form and all necessary states
    setSelectedResource({}); // Reset selected resource
    setModalIsOpen(false); // Close the modal
  };

  useEffect(() => {
    console.log("appointment dataaaaaaaa:", appointmentData);
  }, [appointmentData]);

  return (
    <div>
      <SchedulerLegend />
      <div className={`scheduler-grid${isRefreshing ? " scheduler-grid--loading" : ""}`}>
        {isRefreshing && <SchedulerSkeleton />}
        <FullCalendar
          {...schedulerCalendarProps}
          className={"fc"}
          plugins={[timeGridPlugin, resourceTimeGridPlugin, interactionPlugin]}
          initialView="resourceTimeGridDay"
          headerToolbar={{ start: "title", center: "", end: "refresh today prev,next" }}
          customButtons={{
            refresh: {
              text: "",
              hint: "Refresh",
              click: () => refreshAppointments(),
            },
          }}
          resources={resources.map((location) => ({
            id: location.id.toString(),
            title: location.name,
          }))}
          events={currentEvents}
          datesSet={handleDatesSet}
          eventContent={SchedulerEvent}
          allDaySlot={false}
          eventDrop={handleEventDrop}
          eventClick={handleEventClick}
          editable={true}
        />
      </div>
      <Tooltip id="eventTooltip" className="scheduler-tooltip" />

      <Modal
        isOpen={modalIsOpen}
        onRequestClose={closeModalAndReset}
        className="Modal custom-modal"
        closeTimeoutMS={300}
        overlayClassName="Overlay"
        contentLabel="Create Appointment"
      >
        <div className="modal-dialog modal-lg">
          <div className="modal-content custom-modal-content sched-form">
            <div className="modal-header custom-modal-header">
              <div className="container-fluid">
                <div className="row">
                  <div className="col-10">
                    <h5 className="modal-title-appointment custom-modal-title-appointment">
                      Create Appointment at{" "}
                      <span style={{ color: "green", fontWeight: "bold" }}>
                        {selectedResource.name || ""}
                      </span>
                    </h5>
                  </div>
                  <div className="col-2 text-end">
                    <button
                      type="button"
                      className="btn-close"
                      aria-label="Close"
                      onClick={closeModalAndReset}
                    ></button>
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-4 col-sm-4">
                    <button
                      onClick={openDayOffsModal}
                      className="btn btn-warning w-100"
                    >
                      Day Offs
                    </button>
                  </div>
                  <div className="col-md-4 col-sm-4">
                    <button
                      onClick={openLeavesModal}
                      className="btn btn-warning w-100"
                    >
                      Leaves
                    </button>
                  </div>
                  <div className="col-md-4 col-sm-4">
                    <button
                      onClick={openShiftsModal}
                      className="btn btn-warning w-100"
                    >
                      Shifts
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className="modal-appoinment-body modal-body custom-modal-body"
            >
              <div className="container-fluid">
                <div className="row">
                  <div className="col-md-6 form-group">
                    <label htmlFor="customerName">
                      Customer Name <span className="text-danger">*</span>
                    </label>
                    <input
                      disabled={!appointmentData.id}
                      className={`form-control ${formErrors.customerName ? "is-invalid" : ""}`}
                      type="text"
                      id="customerName"
                      name="customerName"
                      value={appointmentData.customerName}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div className="col-md-6 form-group">
                    <label htmlFor="contactNo">
                      Contact Number <span className="text-danger">*</span>
                    </label>
                    <input
                      disabled={!appointmentData.id}
                      className={`form-control ${formErrors.contactNo ? "is-invalid" : ""}`}
                      type="text"
                      id="contactNo"
                      name="contactNo"
                      value={appointmentData.contactNo}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-12 col-sm-12 form-group">
                    <label htmlFor="treatmentTypeId">
                      Treatment Type(s) <span className="text-danger">*</span>
                    </label>
                    <Autocomplete
                      disabled={!appointmentData.id}
                      multiple
                      options={treatmentTypes}
                      getOptionLabel={(option) =>
                        option.treatmentShortCode
                          ? `${option.name} - ${option.treatmentShortCode}`
                          : option.name
                      } // Adjust based on your data structure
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
                          error={!!formErrors.treatmentTypeId}
                          required
                        />
                      )}
                    />
                  </div>
                  {/* <div className="col-md-6 col-sm-6 form-group">
                            <label htmlFor="scheduleDate">Schedule Date <span className="text-danger">*</span></label><br/>
                            <DatePicker className={`form-control ${formErrors.scheduleDate ? 'is-invalid' : ''}`} selected={appointmentData.scheduleDate} onChange={(date) => handleDateChange('scheduleDate', date)} dateFormat="MMMM d, yyyy" />
                        </div> */}
                </div>
                <div className="row">
                  <div className="col-md-6 col-sm-6 form-group">
                    <label htmlFor="scheduleDate">
                      Schedule Date <span className="text-danger">*</span>
                    </label>
                    <DatePicker
                      wrapperClassName="w-100"
                      disabled={!appointmentData.id}
                      className={`form-control ${formErrors.scheduleDate ? "is-invalid" : ""}`}
                      selected={appointmentData.scheduleDate}
                      onChange={(date) =>
                        handleDateChange("scheduleDate", date)
                      }
                      dateFormat="MMMM d, yyyy"
                    />
                  </div>
                  <div className="col-6 col-md-3 form-group">
                    <label htmlFor="startTime">
                      Start Time <span className="text-danger">*</span>
                    </label>
                    <TimeInput
                      disabled={!appointmentData.id}
                      baseDate={appointmentData.scheduleDate}
                      value={startTime}
                      onChange={(date) => handleTimeChange(date, "startTime")}
                    />
                  </div>
                  <div className="col-6 col-md-3 form-group">
                    <label htmlFor="endTime">
                      End Time <span className="text-danger">*</span>
                    </label>
                    <TimeInput
                      disabled={!appointmentData.id}
                      baseDate={appointmentData.scheduleDate}
                      value={endTime}
                      onChange={(date) => handleTimeChange(date, "endTime")}
                    />
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-6 form-group">
                    <label htmlFor="employeeId">Employee</label>
                    <div className="d-flex gap-2">
                      <select
                        disabled={!appointmentData.id}
                        className={`form-select ${employeeClashField === "employeeId" ? "is-invalid" : ""}`}
                        id="employeeId"
                        name="employeeId"
                        value={appointmentData.employeeId}
                        onChange={handleInputChange}
                      >
                        <option value="">Select an Employee</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.employeeNumber} - {emp.callingName}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-outline-danger sched-remove"
                        onClick={handleRemoveEmployee}
                        title="Remove employee"
                        disabled={!appointmentData.employeeId}
                        aria-label="Remove employee"
                      >
                        <i className="bi bi-trash" aria-hidden="true"></i>
                      </button>
                    </div>
                    {employeeClashField === "employeeId" && (
                      <div className="visually-hidden" role="alert">
                        {employeeClashMessage}
                      </div>
                    )}
                  </div>
                  <div className="col-6 col-md-3 form-group">
                    <label htmlFor="actualStartTime">Actual Start Time</label>
                    <TimeInput
                      disabled={!appointmentData.id}
                      allowClear
                      baseDate={appointmentData.scheduleDate}
                      value={actualStartTime}
                      onChange={(date) =>
                        handleActualTimeChange(date, "actualStartTime")
                      }
                    />
                  </div>
                  <div className="col-6 col-md-3 form-group">
                    <label htmlFor="actualEndTime">Actual End Time</label>
                    <TimeInput
                      disabled={!appointmentData.id}
                      allowClear
                      baseDate={appointmentData.scheduleDate}
                      value={actualEndTime}
                      onChange={(date) =>
                        handleActualTimeChange(date, "actualEndTime")
                      }
                    />
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-6 form-group">
                    <label htmlFor="secondaryEmployeeId">
                      Secondary Employee
                    </label>
                    <div className="d-flex gap-2">
                      <select
                        disabled={!appointmentData.id}
                        className={`form-select ${employeeClashField === "secondaryEmployeeId" ? "is-invalid" : ""}`}
                        id="secondaryEmployeeId"
                        name="secondaryEmployeeId"
                        value={appointmentData.secondaryEmployeeId}
                        onChange={handleInputChange}
                      >
                        <option value="">Select an Employee</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.employeeNumber} - {emp.callingName}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-outline-danger sched-remove"
                        onClick={handleRemoveSecondaryEmployee}
                        title="Remove secondary employee"
                        disabled={!appointmentData.secondaryEmployeeId}
                        aria-label="Remove secondary employee"
                      >
                        <i className="bi bi-trash" aria-hidden="true"></i>
                      </button>
                    </div>
                    {employeeClashField === "secondaryEmployeeId" && (
                      <div className="visually-hidden" role="alert">
                        {employeeClashMessage}
                      </div>
                    )}
                  </div>
                  <div className="col-6 col-md-3 form-group">
                    <label htmlFor="actualSecondStartTime">
                      Actual Start Time
                    </label>
                    <TimeInput
                      disabled={!appointmentData.id}
                      allowClear
                      baseDate={appointmentData.scheduleDate}
                      value={actualSecondStartTime}
                      onChange={(date) =>
                        handleActualSecondTimeChange(
                          date,
                          "actualSecondStartTime",
                        )
                      }
                    />
                  </div>
                  <div className="col-6 col-md-3 form-group">
                    <label htmlFor="actualSecondEndTime">Actual End Time</label>
                    <TimeInput
                      disabled={!appointmentData.id}
                      allowClear
                      baseDate={appointmentData.scheduleDate}
                      value={actualSecondEndTime}
                      onChange={(date) =>
                        handleActualSecondTimeChange(
                          date,
                          "actualSecondEndTime",
                        )
                      }
                    />
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-6 form-group">
                    <label htmlFor="doctorEmployeeId">Doctor</label>
                    <select
                      disabled={!appointmentData.id}
                      className={`form-select ${formErrors.doctorEmployeeId ? "is-invalid" : ""}`}
                      id="doctorEmployeeId"
                      name="doctorEmployeeId"
                      value={appointmentData.doctorEmployeeId}
                      onChange={handleInputChange}
                    >
                      <option value="">Select a Doctor</option>
                      {doctors.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.employeeNumber} - {emp.callingName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-6 form-group">
                    <label htmlFor="tokenNo">Token Number</label>
                    <input
                      disabled={!appointmentData.id}
                      className="form-control"
                      type="text"
                      id="tokenNo"
                      name="tokenNo"
                      value={appointmentData.tokenNo}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>
                {/* New Remark Field */}
                <div className="row">
                  <div className="col-md-12 form-group">
                    <label htmlFor="remarks">Remarks</label>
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
                </div>
                <div className="custom-modal-footer row">
                  {/* <div className="col-6 py-2">
                            <button className="btn btn-danger" onClick={closeModal}>Delete</button>
                        </div> */}
                  <div className="col-6 py-2">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="btn btn-danger"
                    >
                      Delete
                    </button>
                  </div>
                  <div className="col-6 py-2 text-end">
                    <button
                      type="button"
                      onClick={handleSubmit}
                      className="btn btn-success"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </Modal>
      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleDelete}
      />

      <ConfirmationModalForValidation
        isOpen={isConfirmModalOpenForValidation}
        onClose={() => {
          setIsConfirmModalOpenForValidation(false);
          setWarningMessage("");
        }}
        onConfirm={handleValidationConfirmation}
        bodyMessage={
          warningMessage && `${warningMessage} Do you still want to proceed?`
        }
      />

      <AppointmentModalComponent
        show={showModal}
        onClose={closeResultModal}
        type={modalContent.type}
        message={modalContent.message}
      />

      {/* New Modals for Employee Day Offs and Employee Leaves */}
      <EmployeeDayOffsModal
        isOpen={isDayOffModalOpen}
        onClose={() => setIsDayOffModalOpen(false)}
        employees={dayOffsData}
      />
      <EmployeeLeavesModal
        isOpen={isLeavesModalOpen}
        onClose={() => setIsLeavesModalOpen(false)}
        employees={leavesData}
      />
      <EmployeeShiftsModal
        isOpen={isShiftsModalOpen}
        onClose={() => setIsShiftsModalOpen(false)}
        employees={shiftsData}
      />
    </div>
  );
}

export default AppointmentScheduler;