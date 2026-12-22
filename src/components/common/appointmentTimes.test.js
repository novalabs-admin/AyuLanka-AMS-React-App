import { appointmentTimeErrors, isWithinWorkingHours, workingHoursError, cardTimes, primaryEnd, estimatedEndTime } from "./appointmentTimes";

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

describe("cardTimes", () => {
  const booked = { scheduleDate: "2026-12-14T00:00:00", fromTime: "11:30:00", toTime: "13:15:00" };
  const hm = (d) => d.toTimeString().slice(0, 5);
  const span = (extra) => {
    const { start, end } = cardTimes({ ...booked, ...extra });
    return `${hm(start)}-${hm(end)}`;
  };
  const primary = { actualFromTime: "10:54:00", actualToTime: "12:27:00" };

  it("runs from the primary start to the secondary end", () => {
    expect(span({ ...primary, actualFromTimeSecond: "12:30:00", actualToTimeSecond: "13:40:00" })).toBe("10:54-13:40");
  });
  it("runs over the primary times when there is no secondary", () => {
    expect(span(primary)).toBe("10:54-12:27");
  });
  it("uses booked times, or the booked length from an actual start", () => {
    expect(span({})).toBe("11:30-13:15");
    expect(span({ actualFromTime: "10:54:00" })).toBe("10:54-12:39");
  });
  it("ignores a secondary end that is before the start", () => {
    expect(span({ ...primary, actualToTimeSecond: "01:00:00" })).toBe("10:54-12:27");
  });
  it("keeps the primary session length apart, so a drag does not save the secondary time", () => {
    const { start, primaryMs } = cardTimes({ ...booked, ...primary, actualToTimeSecond: "13:40:00" });
    expect(hm(primaryEnd({ start, extendedProps: { primaryMs } }))).toBe("12:27");
  });
});

test("estimated end is the start plus the selected treatments' durations", () => {
  const types = [
    { id: 1, durationHours: 1, durationMinutes: 15 },
    { id: 2, durationHours: null, durationMinutes: 30 },
    { id: 3, durationHours: 2, durationMinutes: 0 },
  ];
  const start = new Date(2026, 11, 22, 10, 0);
  expect(estimatedEndTime(start, types, [1, 2])).toEqual(new Date(2026, 11, 22, 11, 45));
  expect(estimatedEndTime(start, types, [])).toEqual(start);
  expect(estimatedEndTime(null, types, [1])).toBeNull();
});
