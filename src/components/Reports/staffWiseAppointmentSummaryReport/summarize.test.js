import { minutesBetween, summarize, totals } from './summarize';

const carmel = { id: 16, callingName: 'CARMEL' };
const darshika = { id: 17, callingName: 'DARSHIKA' };
const shakila = { id: 25, callingName: 'SHAKILA' };

const appointment = (id, fields) => ({
    id,
    scheduleDate: '2026-12-14T00:00:00',
    appointmentTreatments: [{}],
    employee: null,
    secondaryEmployee: null,
    ...fields,
});

// The reported day: CARMEL then SHAKILA on 72142; SHAKILA also primary on 75326 without actual times
const day = [
    appointment(72142, {
        employee: carmel, actualFromTime: '08:00:00', actualToTime: '08:40:00',
        secondaryEmployee: shakila, actualFromTimeSecond: '08:41:00', actualToTimeSecond: '09:30:00',
    }),
    appointment(75326, { employee: shakila }),
    appointment(75718, { employee: darshika }),
    appointment(1, { appointmentTreatments: [{}, {}] }),
];
const dates = ['2026-12-14'];
const rowOf = (rows, name) => rows.find((row) => row.callingName === name);

test('credits the secondary employee with their own session', () => {
    const rows = summarize(day, dates);
    expect(rows.map((row) => row.callingName)).toEqual(['CARMEL', 'DARSHIKA', 'SHAKILA', 'No Employee']);
    expect(rowOf(rows, 'CARMEL').summary).toEqual({ appointmentCount: 1, treatmentCount: 1, duration: '0h:40m' });
    expect(rowOf(rows, 'SHAKILA')['2026-12-14']).toEqual({ appointmentCount: 2, treatmentCount: 2, duration: '0h:49m' });
});

test('totals count a shared appointment once, for a date and overall', () => {
    const rows = summarize(day, dates);
    expect(totals(rows, '2026-12-14')).toEqual({ appointmentCount: 4, treatmentCount: 5 });
    expect(totals(rows)).toEqual({ appointmentCount: 4, treatmentCount: 5 });
    // a name search narrows the totals to the listed staff
    expect(totals([rowOf(rows, 'SHAKILA')])).toEqual({ appointmentCount: 2, treatmentCount: 2 });
});

test('the same person as primary and secondary counts once, with both sessions', () => {
    const rows = summarize([
        appointment(5, {
            employee: carmel, actualFromTime: '08:00:00', actualToTime: '08:30:00',
            secondaryEmployee: carmel, actualFromTimeSecond: '09:00:00', actualToTimeSecond: '09:45:00',
        }),
    ], dates);
    expect(rows[0].summary).toEqual({ appointmentCount: 1, treatmentCount: 1, duration: '1h:15m' });
});

test('ignores dates outside the range and sessions without both times', () => {
    expect(summarize([appointment(6, { scheduleDate: '2026-12-13T00:00:00' })], dates)).toEqual([]);
    expect(minutesBetween('08:00:00', null)).toBe(0);
});
