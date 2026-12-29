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
import "./appointmentSchedulerDoctorChanneling.css";
import "../common/schedulerForm.css";
import {
  fetchDoctorChannelingAppointmentsByDateRange,
  fetchDoctorChannelingLocations,
  deleteAppointment,
  fetchEmployees,
  fetchEmployeeSchedule,
  addAppointment,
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

// Virtual resource id for appointments not yet assigned to a channeling room
const UNASSIGNED_RESOURCE_ID = "doctor-room-waiting";

function AppointmentSchedulerDoctorChanneling() {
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
    treatmentTypeId: [],
    appoinmentTreatments: [],
  });
  const [employees, setEmployees] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [treatmentTypes, setTreatmentTypes] = useState([]);
  const [channelingLocations, setChannelingLocations] = useState([]);
  const [resources, setResources] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [formErrors, setFormErrors] = useState({
    customerName: false,
    contactNo: false,
    treatmentTypeId: false,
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

  useEffect(() => {
    const loadData = async () => {
      try {
        const [empData, locationData] = await Promise.all([
          fetchEmployees(),
          fetchDoctorChannelingLocations(),
        ]);

        const filteredEmployees = empData.filter(
          (e) => e.designation?.designationCode === "MA",
        );
        const filteredDoctors = empData.filter(
          (e) => e.designation?.designationCode === "ADT",
        );

        setEmployees(filteredEmployees);
        setDoctors(filteredDoctors);
        setChannelingLocations(locationData);

        // Build calendar resources: Unassigned first, then actual rooms
        setResources([
          {
            id: UNASSIGNED_RESOURCE_ID,
            title: "Doctor Room Waiting",
            order: 0,
          },
          ...locationData.map((l, i) => ({
            id: l.id.toString(),
            title: l.name,
            order: i + 1,
          })),
        ]);
      } catch (error) {
        console.error("Error loading data:", error);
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
      const appointments = await fetchDoctorChannelingAppointmentsByDateRange(
        startStr,
        endStr,
      );
      setCurrentEvents(formatAppointments(appointments));
    } catch (error) {
      console.error("Error fetching events for date range:", error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const openDayOffsModal = async () => {
    const date = moment(startTime).format("YYYY-MM-DD");
    try {
      const data = await fetchDayOffsData(date);
      setDayOffsData(data);
      setIsDayOffModalOpen(true);
    } catch (error) {
      console.error("Error fetching day offs:", error);
    }
  };

  const openShiftsModal = async () => {
    const date = moment(startTime).format("YYYY-MM-DD");
    try {
      const data = await fetchShiftsData(date);
      setShiftsData(data);
      setIsShiftsModalOpen(true);
    } catch (error) {
      console.error("Error fetching shifts:", error);
    }
  };

  const openLeavesModal = async () => {
    const date = moment(startTime).format("YYYY-MM-DD");
    try {
      const data = await fetchLeaveData(date);
      setLeavesData(data);
      setIsLeavesModalOpen(true);
    } catch (error) {
      console.error("Error fetching leaves:", error);
    }
  };

  // Determine which resource (calendar column) an appointment belongs to.
  // Channeling appointments without a room assigned (or assigned to a non-channeling location)
  // go into the "Unassigned" virtual column.
  const resolveResourceId = (appointment, locationData) => {
    if (!appointment.locationId) return UNASSIGNED_RESOURCE_ID;
    const isChannelingRoom = locationData.some(
      (l) => l.id === appointment.locationId,
    );
    return isChannelingRoom
      ? appointment.locationId.toString()
      : UNASSIGNED_RESOURCE_ID;
  };

  const formatAppointments = (appointments) => {
    return appointments.map((appointment) => {
      const { start, end, primaryMs } = cardTimes(appointment);

      const treatmentTypesStr = appointment.appointmentTreatments
        ? appointment.appointmentTreatments
            .map((t) => t.treatmentType.name)
            .join(", ")
        : "";

      const resourceId = resolveResourceId(appointment, channelingLocations);

      return {
        id: appointment.id,
        title: appointment.customerName,
        start,
        end,
        resourceId,
        employeeId: appointment.employeeId,
        backgroundColor: getBackgroundColor(
          appointment.employeeId,
          appointment.tokenNo,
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
          treatmentTypes: treatmentTypesStr,
          doctorName: appointment.doctorEmployee
            ? appointment.doctorEmployee.callingName
            : "",
        },
      };
    });
  };

  const getBackgroundColor = (
    employeeId,
    tokenNo,
    actualStart,
    actualEnd,
    secondaryEmployeeId,
    actualSecondEnd,
  ) => {
    if (!employeeId && !tokenNo) return STATUS_COLORS.unassigned;
    if (!employeeId && tokenNo) return STATUS_COLORS.noEmployee;
    if (employeeId && !tokenNo) return STATUS_COLORS.noToken;
    // A second employee assigned but not yet checked out keeps the appointment "in progress"
    if (
      employeeId &&
      tokenNo &&
      actualStart &&
      actualEnd &&
      (!secondaryEmployeeId || actualSecondEnd)
    )
      return STATUS_COLORS.completed;
    return STATUS_COLORS.booked;
  };

  function formatTimeForCSharp(date) {
    const h = date.getHours().toString().padStart(2, "0");
    const m = date.getMinutes().toString().padStart(2, "0");
    const s = date.getSeconds().toString().padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  function isWithinWorkHours(appStart, appEnd, workStart, workEnd) {
    return appStart >= workStart && appEnd <= workEnd;
  }

  const handleInputChange = (event) => {
    const { name, value } = event.target;
    setAppointmentData((prev) => ({ ...prev, [name]: value }));
  };

  const handleMultipleTreatmentTypeChange = (event, value) => {
    if (!Array.isArray(value)) return;
    const selectedIds = value.map((o) => o.id);
    setAppointmentData((prev) => ({ ...prev, treatmentTypeId: selectedIds }));
  };

  const handleDateChange = (name, date) => {
    setAppointmentData({ ...appointmentData, [name]: date });
    setFormErrors((prev) => ({ ...prev, scheduleDate: !date }));
  };

  const handleTimeChange = (date, name) => {
    if (name === "startTime") {
      setStartTime(date);
      let totalMs = 0;
      appointmentData.treatmentTypeId.forEach((id) => {
        const t = treatmentTypes.find((x) => x.id === id);
        if (t)
          totalMs +=
            ((t.durationHours || 0) * 3600 + (t.durationMinutes || 0) * 60) *
            1000;
      });
      const newEnd = new Date(date.getTime() + totalMs);
      setEndTime(newEnd);
      setAppointmentData((prev) => ({
        ...prev,
        startTime: date,
        endTime: newEnd,
      }));
    }
    if (name === "endTime") {
      setEndTime(date);
      setAppointmentData((prev) => ({ ...prev, endTime: date }));
    }
  };

  const handleActualTimeChange = (date, name) => {
    if (name === "actualStartTime") {
      setActualStartTime(date);
      setAppointmentData((prev) => ({ ...prev, actualStartTime: date }));
    }
    if (name === "actualEndTime") {
      setActualEndTime(date);
      setAppointmentData((prev) => ({ ...prev, actualEndTime: date }));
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

  const handleActualSecondTimeChange = (date, name) => {
    if (name === "actualSecondStartTime") {
      setActualSecondStartTime(date);
      setAppointmentData((prev) => ({ ...prev, actualSecondStartTime: date }));
    }
    if (name === "actualSecondEndTime") {
      setActualSecondEndTime(date);
      setAppointmentData((prev) => ({ ...prev, actualSecondEndTime: date }));
    }
  };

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

    setIsClickedHandleSubmit(true);
    if (event) event.preventDefault();
    toast.dismiss();

    const errors = {
      customerName: !appointmentData.customerName,
      contactNo: !appointmentData.contactNo,
      treatmentTypeId: !appointmentData.treatmentTypeId,
      scheduleDate: !appointmentData.scheduleDate,
    };
    setFormErrors(errors);
    if (Object.values(errors).some((e) => e)) return;

    if (appointmentData.employeeId) {
      const selEmp = employees.find(
        (e) => e.id.toString() === appointmentData.employeeId,
      );
      setSelectedEmployee(selEmp);

      if (selEmp) {
        const st = moment(appointmentData.startTime).toDate();
        const et = moment(appointmentData.endTime).toDate();
        const employeeConflict = currentEvents.find((ev) => {
          if (
            appointmentData.id &&
            ev.id.toString() === appointmentData.id.toString()
          )
            return false;
          const isSameEmployee = ev.employeeId === selEmp.id;
          const isDiffResource = ev.resourceId !== appointmentData.resourceId;
          if (isSameEmployee && isDiffResource) return false;
          const evStart = moment(ev.start).toDate();
          const evEnd = moment(ev.end).toDate();
          // Inclusive bounds so a zero-gap back-to-back booking still counts as a conflict.
          return isSameEmployee && st <= evEnd && et >= evStart;
        });
        // Employee double-booking is never overridable, so this always blocks (no "&& !isConfirmed":
        // confirming an earlier shift warning must not let an employee clash slip through too).
        if (employeeConflict) {
          const conflictToken = employeeConflict.extendedProps?.tokenNo;
          showBlockingError(
            `${selEmp.fullName} already has an appointment from ${moment(employeeConflict.start).format("h:mm A")} to ${moment(employeeConflict.end).format("h:mm A")} on this date` +
              (conflictToken ? ` (Token ${conflictToken})` : "") +
              ".",
          );
          return;
        }

        const scheduleDate = moment(appointmentData.scheduleDate).toDate();
        // No published roster for the date says nothing about availability (it may just not
        // be published yet), so unlike the shift check below, this is not a warning.
        const empSchedule = await fetchEmployeeSchedule(
          selEmp.id,
          scheduleDate,
        );

        if (empSchedule) {
          const stStr = st.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
          });
          const etStr = et.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
          });
          if (
            !isWithinWorkHours(
              stStr,
              etStr,
              empSchedule.shiftMaster.fromTime,
              empSchedule.shiftMaster.toTime,
            ) &&
            !isConfirmed
          ) {
            showBookingWarning(
              `Appointment time does not align with ${selEmp.fullName}'s working hours. Shift of the selected employee is ${empSchedule.shiftMaster.fromTime} - ${empSchedule.shiftMaster.toTime}`,
            );
            return;
          }
        }
      }
    }

    const userId = sessionStorage.getItem("userId");
    const treatmentModels = appointmentData.treatmentTypeId.map((id) => ({
      Id: 0,
      AppoinmentId: null,
      TreatmentTypeId: parseInt(id, 10),
    }));

    // Determine the LocationId to save:
    // if the appointment is dropped onto a real channeling room, save that room's id;
    // if it's in the Unassigned column, save null (or keep existing locationId if not a channeling room)
    const resolvedLocationId =
      appointmentData.resourceId === UNASSIGNED_RESOURCE_ID
        ? null
        : appointmentData.resourceId;

    const appointmentDataToSend = {
      Id: appointmentData.id ?? 0,
      ScheduleDate: appointmentData.scheduleDate,
      EmployeeId: appointmentData.employeeId || 0,
      SecondaryEmployeeId: appointmentData.secondaryEmployeeId || 0,
      DoctorEmployeeId: appointmentData.doctorEmployeeId || 0,
      CustomerName: appointmentData.customerName,
      ContactNo: appointmentData.contactNo,
      FromTime: formatTimeForCSharp(appointmentData.startTime),
      ToTime: formatTimeForCSharp(appointmentData.endTime),
      ActualFromTime: appointmentData.actualStartTime
        ? formatTimeForCSharp(appointmentData.actualStartTime)
        : null,
      ActualToTime: appointmentData.actualEndTime
        ? formatTimeForCSharp(appointmentData.actualEndTime)
        : null,
      ActualFromTimeSecond: appointmentData.actualSecondStartTime
        ? formatTimeForCSharp(appointmentData.actualSecondStartTime)
        : null,
      ActualToTimeSecond: appointmentData.actualSecondEndTime
        ? formatTimeForCSharp(appointmentData.actualSecondEndTime)
        : null,
      EnteredBy: userId,
      EnteredDate: new Date().toISOString(),
      TokenNo: appointmentData.tokenNo === "" ? null : appointmentData.tokenNo,
      Remarks: appointmentData.remarks,
      LocationId: resolvedLocationId,
      appoinmentTreatments: treatmentModels,
    };

    try {
      await addAppointment(appointmentDataToSend);
      setModalContent({
        type: "success",
        message: appointmentData.id
          ? "Appointment updated successfully!"
          : "Appointment created successfully!",
      });
      setShowModal(true);
    } catch (error) {
      console.error("Failed to save appointment:", error);

      const clashField =
        error.response?.status === 400 ? error.response.data?.field : null;
      if (clashField === "employeeId" || clashField === "secondaryEmployeeId") {
        const message = error.response.data.message;
        setEmployeeClash({ slot: employeeSlotKey, field: clashField, message });
        toast.error(message, { id: "scheduler-employee-clash" });
        return;
      }

      setModalContent({
        type: "error",
        message: "Failed to save appointment.",
      });
      setShowModal(true);
      return;
    }

    refreshAppointments();
    setModalIsOpen(false);
    resetAppointmentForm({ keepResultModal: true }); // Clear the form but keep the success popup
    setSelectedResource({});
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
    setIsEventDrop(true);

    try {
      const appointmentDetails = await fetchAppointmentDetails(event.id);
      const treatmentTypeIds = appointmentDetails.appointmentTreatments.map(
        (t) => t.treatmentTypeId,
      );
      const startTime = moment(event.start).toDate();
      const endTime = primaryEnd(event);

      const newResourceId = event._def.resourceIds[0];
      const resolvedLocationId =
        newResourceId === UNASSIGNED_RESOURCE_ID ? null : newResourceId;

      const treatmentModels = treatmentTypeIds.map((id) => ({
        Id: 0,
        AppoinmentId: null,
        TreatmentTypeId: parseInt(id, 10),
      }));

      const userId = sessionStorage.getItem("userId");
      const appointmentDataToSend = {
        Id: event.id,
        ScheduleDate: moment(startTime).toISOString(),
        EmployeeId: appointmentDetails.employeeId || 0,
        SecondaryEmployeeId: appointmentDetails.secondaryEmployeeId || 0,
        DoctorEmployeeId: appointmentDetails.doctorEmployeeId || 0,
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
        TokenNo: appointmentDetails.tokenNo,
        Remarks: appointmentDetails.remarks,
        LocationId: resolvedLocationId,
        AppoinmentTreatments: treatmentModels,
      };

      await addAppointment(appointmentDataToSend);
      setModalContent({
        type: "success",
        message: "Appointment moved successfully!",
      });
      setShowModal(true);
      refreshAppointments();
    } catch (error) {
      console.error("Failed to move appointment:", error);
      setModalContent({
        type: "error",
        message: "Failed to move appointment.",
      });
      setShowModal(true);
    }
  };

  const handleDelete = async () => {
    try {
      const userId = sessionStorage.getItem("userId");
      await deleteAppointment(selectedEventId, userId, appointmentData.remarks);
      refreshAppointments();
      setModalIsOpen(false);
      resetAppointmentForm();
    } catch (error) {
      console.error("Failed to delete appointment:", error);
      alert("Could not delete the appointment. Please try again.");
    }
    setIsConfirmModalOpen(false);
    setModalIsOpen(false);
  };

  const handleValidationConfirmation = () => {
    setIsConfirmModalOpenForValidation(false);
    // Leave the main modal open: the resubmit below (via the useEffect) may still fail
    // (e.g. a real employee clash from the backend), and closing early would hide that error.
    setIsConfirmed(true);
  };

  useEffect(() => {
    if (!isConfirmModalOpenForValidation && isConfirmed) {
      if (isClickedHandleSubmit) handleSubmit();
      else if (isEventDrop) handleEventDrop(dropEvent);
      setIsConfirmed(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConfirmModalOpenForValidation, isConfirmed]);

  const handleEventClick = async (clickInfo) => {
    const { event } = clickInfo;
    try {
      setSelectedEventId(event.id);
      const appointmentDetails = await fetchAppointmentDetails(event.id);
      if (!appointmentDetails.scheduleDate) return;

      const datePart = appointmentDetails.scheduleDate.split("T")[0];
      const st = new Date(`${datePart}T${appointmentDetails.fromTime}`);
      const et = new Date(`${datePart}T${appointmentDetails.toTime}`);
      const ast = appointmentDetails.actualFromTime
        ? new Date(`${datePart}T${appointmentDetails.actualFromTime}`)
        : null;
      const aet = appointmentDetails.actualToTime
        ? new Date(`${datePart}T${appointmentDetails.actualToTime}`)
        : null;
      const ast2 = appointmentDetails.actualFromTimeSecond
        ? new Date(`${datePart}T${appointmentDetails.actualFromTimeSecond}`)
        : null;
      const aet2 = appointmentDetails.actualToTimeSecond
        ? new Date(`${datePart}T${appointmentDetails.actualToTimeSecond}`)
        : null;

      const treatmentTypesAll = await fetchTreatmentTypesByLocation();
      setTreatmentTypes(treatmentTypesAll);

      const treatmentTypeIds = appointmentDetails.appointmentTreatments.map(
        (t) => t.treatmentTypeId,
      );

      // Resolve current resource id
      const currentResourceId = resolveResourceId(
        appointmentDetails,
        channelingLocations,
      );

      setAppointmentData({
        id: event.id,
        scheduleDate: appointmentDetails.scheduleDate,
        startTime: st,
        endTime: et,
        actualStartTime: ast,
        actualEndTime: aet,
        actualSecondStartTime: ast2,
        actualSecondEndTime: aet2,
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
        resourceId: currentResourceId,
        remarks: appointmentDetails.remarks,
        treatmentTypeId: treatmentTypeIds,
        appointmentTreatments: treatmentTypeIds.map((id) => ({
          Id: 0,
          AppoinmentId: appointmentDetails.id,
          TreatmentTypeId: id,
        })),
      });

      const foundResource = resources.find((r) => r.id === currentResourceId);
      setSelectedResource(
        foundResource || { id: currentResourceId, title: "Unassigned" },
      );
      setStartTime(st);
      setEndTime(et);
      setActualStartTime(ast);
      setActualEndTime(aet);
      setActualSecondStartTime(ast2);
      setActualSecondEndTime(aet2);
      setModalIsOpen(true);
    } catch (error) {
      console.error("Error fetching appointment details:", error);
    }
  };

  // OK / X on the success-or-error popup. It used to share closeModal (which opens the delete
  // confirmation) and relied on the page reload to hide that again; now it only closes the popup.
  // After an error the calendar is re-read, so an event dragged to a slot that failed to save snaps back.
  const closeResultModal = () => {
    const wasError = modalContent.type === "error";
    setShowModal(false);
    setModalContent({ type: "", message: "" });
    if (wasError) refreshAppointments();
  };

  const closeModal = () => setIsConfirmModalOpen(true);

  const closeModalAndReset = () => {
    refreshAppointments();
    resetAppointmentForm();
    setSelectedResource({});
    setModalIsOpen(false);
  };

  return (
    <div>
      <SchedulerLegend />
      <div className={`scheduler-grid${isRefreshing ? " scheduler-grid--loading" : ""}`}>
        {isRefreshing && <SchedulerSkeleton />}
        <FullCalendar
          {...schedulerCalendarProps}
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
          resources={resources}
          resourceOrder="order"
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
        contentLabel="Channeling Appointment"
      >
        <div className="modal-dialog modal-lg">
          <div className="modal-content custom-modal-content sched-form">
            <div className="modal-header custom-modal-header">
              <div className="container-fluid">
                <div className="row">
                  <div className="col-10">
                    <h5 className="modal-title-appointment custom-modal-title-appointment">
                      Appointment at{" "}
                      <span style={{ color: "green", fontWeight: "bold" }}>
                        {selectedResource.title || "Unassigned"}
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
                  <div className="col-md-4">
                    <button
                      onClick={openDayOffsModal}
                      className="btn btn-warning w-100"
                    >
                      Day Offs
                    </button>
                  </div>
                  <div className="col-md-4">
                    <button
                      onClick={openLeavesModal}
                      className="btn btn-warning w-100"
                    >
                      Leaves
                    </button>
                  </div>
                  <div className="col-md-4">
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
                    <label>
                      Customer Name <span className="text-danger">*</span>
                    </label>
                    <input
                      disabled={!appointmentData.id}
                      className={`form-control ${formErrors.customerName ? "is-invalid" : ""}`}
                      type="text"
                      name="customerName"
                      value={appointmentData.customerName}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div className="col-md-6 form-group">
                    <label>
                      Contact Number <span className="text-danger">*</span>
                    </label>
                    <input
                      disabled={!appointmentData.id}
                      className={`form-control ${formErrors.contactNo ? "is-invalid" : ""}`}
                      type="text"
                      name="contactNo"
                      value={appointmentData.contactNo}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-12 form-group">
                    <label>
                      Treatment Type(s) <span className="text-danger">*</span>
                    </label>
                    <Autocomplete
                      disabled={!appointmentData.id}
                      multiple
                      options={treatmentTypes}
                      getOptionLabel={(o) =>
                        o.treatmentShortCode
                          ? `${o.name} - ${o.treatmentShortCode}`
                          : o.name
                      }
                      value={treatmentTypes.filter((t) =>
                        appointmentData.treatmentTypeId.includes(t.id),
                      )}
                      onChange={(e, v) =>
                        handleMultipleTreatmentTypeChange(e, v)
                      }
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
                </div>
                <div className="row">
                  <div className="col-md-6 form-group">
                    <label>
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
                    <label>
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
                    <label>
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
                    <label>Doctor</label>
                    <select
                      disabled={!appointmentData.id}
                      className="form-select"
                      name="doctorEmployeeId"
                      value={appointmentData.doctorEmployeeId}
                      onChange={handleInputChange}
                    >
                      <option value="">Select a Doctor</option>
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.employeeNumber} - {d.callingName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-6 form-group">
                    <label>Token Number</label>
                    <input
                      disabled={!appointmentData.id}
                      className="form-control"
                      type="text"
                      name="tokenNo"
                      value={appointmentData.tokenNo}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-6 form-group">
                    <label>Employee</label>
                    <div className="d-flex gap-2">
                      <select
                        disabled={!appointmentData.id}
                        className={`form-select ${employeeClashField === "employeeId" ? "is-invalid" : ""}`}
                        name="employeeId"
                        value={appointmentData.employeeId}
                        onChange={handleInputChange}
                      >
                        <option value="">Select an Employee</option>
                        {employees.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.employeeNumber} - {e.callingName}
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
                    <label>Actual Start Time</label>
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
                    <label>Actual End Time</label>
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
                  <div className="col-md-12 form-group">
                    <label>Assign to Room</label>
                    <select
                      disabled={!appointmentData.id}
                      className="form-select"
                      name="resourceId"
                      value={appointmentData.resourceId}
                      onChange={handleInputChange}
                    >
                      <option value={UNASSIGNED_RESOURCE_ID}>
                        Doctor Room Waiting
                      </option>
                      {channelingLocations.map((l) => (
                        <option key={l.id} value={l.id.toString()}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-12 form-group">
                    <label>Remarks</label>
                    <textarea
                      className="form-control"
                      name="remarks"
                      value={appointmentData.remarks}
                      onChange={handleInputChange}
                      rows="2"
                    />
                  </div>
                </div>
                <div className="custom-modal-footer row">
                  <div className="col-6 py-2">
                    <button
                      onClick={closeModal}
                      className="btn btn-danger"
                      type="button"
                    >
                      Delete
                    </button>
                  </div>
                  <div className="col-6 py-2 text-end">
                    <button
                      onClick={handleSubmit}
                      className="btn btn-success"
                      type="button"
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

export default AppointmentSchedulerDoctorChanneling;
