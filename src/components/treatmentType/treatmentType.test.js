import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TreatmentType, { formatDuration, validate } from "./treatmentType";
import {
  createTreatmentType,
  fetchAllTreatmentTypes,
  updateTreatmentType,
} from "../../services/appointmentSchedulerApi";

jest.mock("../../services/appointmentSchedulerApi", () => ({
  fetchAllTreatmentTypes: jest.fn(),
  createTreatmentType: jest.fn(),
  updateTreatmentType: jest.fn(),
}));

const rows = [
  { id: 1, name: "Full Steam", durationHours: 1, durationMinutes: 0, isActive: true, treatmentShortCode: "FS", unitPrice: 8500 },
  { id: 2, name: "Old Massage", durationHours: 0, durationMinutes: 60, isActive: false, treatmentShortCode: null, unitPrice: null },
  { id: 3, name: "Head Tx", durationHours: 0, durationMinutes: 30, isActive: true, treatmentShortCode: "HT", unitPrice: 2600 },
];

const renderPage = async () => {
  fetchAllTreatmentTypes.mockResolvedValue(rows);
  render(<TreatmentType />);
  await screen.findByText("Full Steam");
};

beforeEach(() => jest.clearAllMocks());

describe("validate", () => {
  const form = { name: "X", treatmentShortCode: "", durationHours: "1", durationMinutes: "", unitPrice: "", isActive: true };

  test("accepts a valid form", () => {
    expect(validate(form, rows, null)).toEqual({});
  });

  test("duration is optional", () => {
    expect(validate({ ...form, durationHours: "", durationMinutes: "" }, rows, null)).toEqual({});
    expect(validate({ ...form, durationHours: "0", durationMinutes: "0" }, rows, null)).toEqual({});
  });

  test("rejects blank name, out-of-range duration and bad price", () => {
    const errors = validate({ ...form, name: " ", durationHours: "24", durationMinutes: "60", unitPrice: "1.234" }, rows, null);
    expect(Object.keys(errors).sort()).toEqual(["durationHours", "durationMinutes", "name", "unitPrice"]);
  });

  test("rejects a short code used by another row, case-insensitively", () => {
    expect(validate({ ...form, treatmentShortCode: "fs" }, rows, null).treatmentShortCode).toMatch(/already used/);
  });

  test("allows keeping the row's own (even shared) short code when editing", () => {
    expect(validate({ ...form, treatmentShortCode: "FS" }, rows, rows[0])).toEqual({});
  });
});

test("formatDuration", () => {
  expect(formatDuration(1, 30)).toBe("1h 30m");
  expect(formatDuration(0, 45)).toBe("45m");
  expect(formatDuration(2, 0)).toBe("2h");
  expect(formatDuration(0, 0)).toBe("—");
  expect(formatDuration(0, null)).toBe("—");
});

test("lists all rows with status counts and filters by search and status", async () => {
  await renderPage();
  expect(screen.getByText("Rs. 8,500.00")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "All (3)" })).toBeInTheDocument();

  userEvent.click(screen.getByRole("button", { name: "Inactive (1)" }));
  expect(screen.getByText("Old Massage")).toBeInTheDocument();
  expect(screen.queryByText("Full Steam")).not.toBeInTheDocument();

  userEvent.click(screen.getByRole("button", { name: "All (3)" }));
  userEvent.type(screen.getByLabelText("Search treatment types"), "ht");
  expect(screen.getByText("Head Tx")).toBeInTheDocument();
  expect(screen.queryByText("Full Steam")).not.toBeInTheDocument();
});

test("adding shows inline errors and sends nothing until the form is valid", async () => {
  await renderPage();
  userEvent.click(screen.getByRole("button", { name: "+ Add Treatment Type" }));

  userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add Treatment Type" }));
  expect(await screen.findByText("Name is required.")).toBeInTheDocument();
  expect(createTreatmentType).not.toHaveBeenCalled();

  createTreatmentType.mockResolvedValue({ id: 9, name: "Zed", durationHours: 1, durationMinutes: 15, isActive: true, treatmentShortCode: "ZED", unitPrice: 1000 });
  userEvent.type(screen.getByLabelText(/Name/), "  Zed ");
  userEvent.type(screen.getByLabelText("Short Code"), "ZED");
  userEvent.type(screen.getByLabelText(/Duration \(hours\)/), "1");
  userEvent.type(screen.getByLabelText("Duration (minutes)"), "15");
  userEvent.type(screen.getByLabelText(/Unit Price/), "1000");
  userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add Treatment Type" }));

  await waitFor(() =>
    expect(createTreatmentType).toHaveBeenCalledWith({
      name: "Zed",
      treatmentShortCode: "ZED",
      durationHours: 1,
      durationMinutes: 15,
      unitPrice: 1000,
      isActive: true,
    }),
  );
  expect(await screen.findByText("Treatment type 'Zed' added.")).toBeInTheDocument();
  expect(screen.getByText("Zed")).toBeInTheDocument();
});

test("a treatment type can be added with just a name (no duration)", async () => {
  await renderPage();
  userEvent.click(screen.getByRole("button", { name: "+ Add Treatment Type" }));
  createTreatmentType.mockResolvedValue({ id: 10, name: "Quick", durationHours: 0, durationMinutes: 0, isActive: true, treatmentShortCode: null, unitPrice: null });
  userEvent.type(screen.getByLabelText(/Name/), "Quick");
  userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add Treatment Type" }));

  await waitFor(() =>
    expect(createTreatmentType).toHaveBeenCalledWith({
      name: "Quick",
      treatmentShortCode: null,
      durationHours: 0,
      durationMinutes: 0,
      unitPrice: null,
      isActive: true,
    }),
  );
});

test("a server-side duplicate short code error is shown under the field", async () => {
  await renderPage();
  userEvent.click(screen.getByRole("button", { name: "+ Add Treatment Type" }));
  createTreatmentType.mockRejectedValue({
    response: { data: { message: "Treatment short code 'X1' is already used by another treatment type.", field: "treatmentShortCode" } },
  });
  userEvent.type(screen.getByLabelText(/Name/), "Another");
  userEvent.type(screen.getByLabelText("Short Code"), "X1");
  userEvent.type(screen.getByLabelText(/Duration \(hours\)/), "1");
  userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add Treatment Type" }));

  expect(await screen.findByText(/'X1' is already used/)).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument(); // stays open so nothing typed is lost
});

test("editing prefills the form, folds 60 minutes into an hour, and saves the change", async () => {
  await renderPage();
  const row = screen.getByText("Old Massage").closest("tr");
  userEvent.click(within(row).getByRole("button", { name: "Edit" }));

  expect(screen.getByLabelText(/Name/)).toHaveValue("Old Massage");
  expect(screen.getByLabelText(/Duration \(hours\)/)).toHaveValue(1);
  expect(screen.getByLabelText("Duration (minutes)")).toHaveValue(0);

  updateTreatmentType.mockResolvedValue({ ...rows[1], name: "Old Massage 2", durationHours: 1, durationMinutes: 0, isActive: true });
  userEvent.clear(screen.getByLabelText(/Name/));
  userEvent.type(screen.getByLabelText(/Name/), "Old Massage 2");
  userEvent.click(screen.getByLabelText("Active"));
  userEvent.click(screen.getByRole("button", { name: "Save Changes" }));

  await waitFor(() =>
    expect(updateTreatmentType).toHaveBeenCalledWith(2, {
      name: "Old Massage 2",
      treatmentShortCode: null,
      durationHours: 1,
      durationMinutes: 0,
      unitPrice: null,
      isActive: true,
    }),
  );
  expect(await screen.findByText("Treatment type 'Old Massage 2' updated.")).toBeInTheDocument();
});

test("shows a retry when the list cannot be loaded", async () => {
  fetchAllTreatmentTypes.mockRejectedValueOnce(new Error("down"));
  render(<TreatmentType />);
  expect(await screen.findByText("Could not load the treatment types.")).toBeInTheDocument();

  fetchAllTreatmentTypes.mockResolvedValue(rows);
  userEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("Full Steam")).toBeInTheDocument();
});
