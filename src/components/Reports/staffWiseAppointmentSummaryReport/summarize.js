// Grouping for the Staff Wise Appointment Summary report. An appointment can have two sessions: the primary
// employee's (actualFromTime/ToTime) and the secondary employee's (actualFromTimeSecond/ToTimeSecond).

export const minutesBetween = (from, to) => {
    if (!from || !to) return 0;
    const toMinutes = (time) => {
        const [hours, minutes] = time.split(':').map(Number);
        return hours * 60 + minutes;
    };
    return toMinutes(to) - toMinutes(from);
};

// e.g. "1h:30m"
export const formatDuration = (minutes) => `${Math.floor(minutes / 60)}h:${minutes % 60}m`;

const countsOf = (appointmentTreatments) => ({
    appointmentCount: appointmentTreatments.size,
    treatmentCount: [...appointmentTreatments.values()].reduce((sum, count) => sum + count, 0),
});

// One row per staff member: a { appointmentCount, treatmentCount, duration } cell for each date, plus a summary.
// `dates` are "YYYY-MM-DD" strings; appointments outside them are ignored.
export const summarize = (appointments, dates) => {
    const staff = new Map();

    const credit = (employee, appointment, date, minutes) => {
        const id = employee ? employee.id : 'Unknown';
        if (!staff.has(id)) {
            staff.set(id, { employeeId: id, callingName: employee ? employee.callingName : 'No Employee', days: {} });
        }
        const row = staff.get(id);
        const day = row.days[date] || (row.days[date] = { appointments: new Map(), minutes: 0 });
        // Keyed by appointment, so someone who is both primary and secondary counts it once
        day.appointments.set(appointment.id, appointment.appointmentTreatments.length);
        day.minutes += minutes;
    };

    appointments.forEach((appointment) => {
        const date = appointment.scheduleDate.slice(0, 10);
        if (!dates.includes(date)) return;

        credit(appointment.employee, appointment, date,
            minutesBetween(appointment.actualFromTime, appointment.actualToTime));
        if (appointment.secondaryEmployee) {
            credit(appointment.secondaryEmployee, appointment, date,
                minutesBetween(appointment.actualFromTimeSecond, appointment.actualToTimeSecond));
        }
    });

    // By employee id, "No Employee" last
    const rank = (row) => (row.employeeId === 'Unknown' ? Infinity : row.employeeId);

    return [...staff.values()]
        .sort((a, b) => rank(a) - rank(b))
        .map((row) => {
            const result = { ...row };
            const summary = { appointmentCount: 0, treatmentCount: 0, minutes: 0 };

            dates.forEach((date) => {
                const day = row.days[date] || { appointments: new Map(), minutes: 0 };
                const counts = countsOf(day.appointments);
                result[date] = { ...counts, duration: formatDuration(day.minutes) };
                summary.appointmentCount += counts.appointmentCount;
                summary.treatmentCount += counts.treatmentCount;
                summary.minutes += day.minutes;
            });

            result.summary = {
                appointmentCount: summary.appointmentCount,
                treatmentCount: summary.treatmentCount,
                duration: formatDuration(summary.minutes),
            };
            return result;
        });
};

// Totals for the given rows (one date, or all dates), counting a shared appointment only once
export const totals = (rows, date) => {
    const seen = new Map();
    rows.forEach((row) => {
        Object.entries(row.days).forEach(([day, { appointments }]) => {
            if (date && day !== date) return;
            appointments.forEach((treatments, id) => seen.set(id, treatments));
        });
    });
    return countsOf(seen);
};
