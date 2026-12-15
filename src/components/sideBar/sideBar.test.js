import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Sidebar from "./sideBar";

const renderSidebar = () =>
  render(
    <MemoryRouter initialEntries={["/token-generate"]}>
      <Sidebar />
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  sessionStorage.setItem("designationCode", "AD");
  window.innerWidth = 1400;
});

test("the menu button hides and shows the menu, and the choice is remembered", () => {
  const { unmount } = renderSidebar();
  expect(screen.getByText("Token Generate")).toBeInTheDocument();
  expect(document.body).not.toHaveClass("sidebar-closed");

  userEvent.click(screen.getByRole("button", { name: "Hide menu" }));
  expect(document.body).toHaveClass("sidebar-closed");
  expect(localStorage.getItem("sidebarOpen")).toBe("false");

  unmount();
  expect(document.body).not.toHaveClass("sidebar-closed"); // the login page is not left shifted
  renderSidebar();
  expect(document.body).toHaveClass("sidebar-closed");

  userEvent.click(screen.getByRole("button", { name: "Show menu" }));
  expect(document.body).not.toHaveClass("sidebar-closed");
});

test("with only icons showing, a group icon opens the menu at that group", () => {
  localStorage.setItem("sidebarOpen", "false");
  renderSidebar();
  expect(screen.queryByText("Customer Profile")).not.toBeInTheDocument();
  expect(screen.getByTitle("Token Generate")).toHaveClass("active-link");

  userEvent.click(screen.getByTitle("Reports"));
  expect(document.body).not.toHaveClass("sidebar-closed");
  expect(screen.getByText("Customer Profile")).toBeInTheDocument();
});

test("the icon strip never shows submenu entries, even for the current page's group", () => {
  localStorage.setItem("sidebarOpen", "false");
  render(
    <MemoryRouter initialEntries={["/user"]}>
      <Sidebar />
    </MemoryRouter>,
  );
  expect(screen.queryByText("Create/Update Users")).not.toBeInTheDocument();

  userEvent.click(screen.getByRole("button", { name: "Show menu" }));
  expect(screen.getByText("Create/Update Users")).toBeInTheDocument();

  userEvent.click(screen.getByRole("button", { name: "Hide menu" }));
  expect(screen.queryByText("Create/Update Users")).not.toBeInTheDocument();
});

test("on a small screen it starts closed without overwriting the saved choice", () => {
  window.innerWidth = 800;
  renderSidebar();
  expect(screen.getByRole("button", { name: "Show menu" })).toBeInTheDocument();
  expect(localStorage.getItem("sidebarOpen")).toBeNull();
});
