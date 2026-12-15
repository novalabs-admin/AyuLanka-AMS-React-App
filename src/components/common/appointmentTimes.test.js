import { appointmentTimeErrors, isWithinWorkingHours, workingHoursError } from "./appointmentTimes";

test("working hours are 7:00 AM to 11:00 PM inclusive", () => {
  expect(isWithinWorkingHours("07:00:00")).toBe(true);
  expect(isWithinWorkingHours("23:00:00")).toBe(true);
  expect(isWithinWorkingHours("06:59")).toBe(false);
  expect(isWithinWorkingHours("23:01")).toBe(false);
  expect(isWithinWorkingHours(new Date(2026, 11, 14, 0, 0))).toBe(false);
  expect(isWithinWorkingHours(null)).toBe(true);
});

test("suggests the PM time when AM was entered by mistake", () => {
  expect(workingHoursError("00:10")).toMatch("12:10 AM is outside working hours");
  expect(workingHoursError("00:10")).toMatch("Did you mean 12:10 PM?");
  expect(workingHoursError("01:00")).toMatch("Did you mean 1:00 PM?");
  expect(workingHoursError("23:30")).toMatch("Did you mean 11:30 AM?");
});

test("reports out-of-hours and reversed sessions, but allows equal times", () => {
  expect(appointmentTimeErrors({ startTime: "09:00", endTime: "09:00" })).toEqual([]);
  expect(appointmentTimeErrors({ startTime: "10:00", endTime: "09:00" })).toEqual([
    "End Time is earlier than Start Time.",
  ]);
  const errors = appointmentTimeErrors({ startTime: "10:00", endTime: "11:00", actualStartTime: "10:05", actualEndTime: "00:18" });
  expect(errors).toHaveLength(1);
  expect(errors[0]).toMatch("Actual End Time: 12:18 AM");
});
