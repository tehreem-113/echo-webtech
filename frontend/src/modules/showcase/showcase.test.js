// Smoke tests for the Showcase module. axios is mocked with fixtures, so this checks
// rendering / filtering / form logic only — NOT the live API (see NABIRA_HANDOFF.md).
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import axios from "axios";
import App from "../../App";

jest.mock("axios", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

const A1 = { _id: "a1", name: "AESPA", type: "group", agency: "SM Entertainment", debutYear: 2020, members: ["Karina", "Winter"], description: "Quartet.", tourCount: 1 };
const A2 = { _id: "a2", name: "IU", type: "soloist", agency: "EDAM", debutYear: 2008, members: [], description: "Soloist.", tourCount: 1 };
const venue = (name, city, country, capacity) => ({ _id: name, name, city, country, capacity });
const TOURS = [
  { _id: "t1", title: "SYNK", year: 2026, status: "Upcoming", artist: A1,
    concerts: [{ concertId: "c1", date: "2026-12-10T18:00:00Z", availableTickets: 100, ticketPrice: 140, status: "Scheduled", setlist: ["Drama", "Supernova"], venue: venue("Tokyo Dome", "Tokyo", "Japan", 55000) }] },
  { _id: "t2", title: "The Golden Hour", year: 2025, status: "Completed", artist: A2,
    concerts: [{ concertId: "c2", date: "2025-05-01T18:00:00Z", availableTickets: 0, ticketPrice: 90, status: "Sold Out", setlist: [], venue: venue("Olympic Hall", "Seoul", "South Korea", 15000) }] },
];

beforeEach(() => {
  window.scrollTo = jest.fn();
  axios.get.mockImplementation((url) => {
    if (url.endsWith("/api/artists")) return Promise.resolve({ data: { success: true, data: [A1, A2] } });
    if (url.endsWith("/api/tours")) return Promise.resolve({ data: { success: true, data: TOURS } });
    return Promise.reject(new Error("unexpected " + url));
  });
});

const openTab = (label) => fireEvent.click(screen.getByText(label).closest("button") || screen.getByText(label));

test("Artist Hub lists artists, filters by type and search, opens profile", async () => {
  render(<App />);
  fireEvent.click(document.querySelectorAll("header button")[2]); // Artist Hub tab (icon-only in jsdom)
  expect(await screen.findByText("AESPA")).toBeInTheDocument();
  expect(screen.getByText("IU")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Soloists" }));
  expect(screen.queryByText("AESPA")).not.toBeInTheDocument();
  expect(screen.getByText("IU")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "All" }));
  fireEvent.change(screen.getByPlaceholderText(/Search artists/), { target: { value: "karina" } });
  expect(screen.getByText("AESPA")).toBeInTheDocument();
  expect(screen.queryByText("IU")).not.toBeInTheDocument();

  fireEvent.click(screen.getByText("AESPA"));
  expect(await screen.findByText("Back to artists")).toBeInTheDocument();
  expect(screen.getByText("Karina")).toBeInTheDocument();
  expect(screen.getAllByText(/2020/).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByText("SYNK"));
  expect(await screen.findByText("Tokyo Dome")).toBeInTheDocument();
  expect(screen.getByText("Tokyo, Japan")).toBeInTheDocument();
  fireEvent.click(screen.getByText(/Setlist \(2\)/));
  expect(screen.getByText("Supernova")).toBeInTheDocument();
});

test("Tours & Concerts filters by city/status and links to Ticket Office", async () => {
  render(<App />);
  fireEvent.click(document.querySelectorAll("header button")[2]);
  fireEvent.click(await screen.findByRole("button", { name: /Tours & Concerts/ }));
  expect(await screen.findByText("SYNK")).toBeInTheDocument();
  expect(screen.getByText("The Golden Hour")).toBeInTheDocument();

  fireEvent.change(screen.getByPlaceholderText(/Search by tour/), { target: { value: "seoul" } });
  expect(screen.queryByText("SYNK")).not.toBeInTheDocument();
  expect(screen.getByText("The Golden Hour")).toBeInTheDocument();

  fireEvent.change(screen.getByPlaceholderText(/Search by tour/), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Upcoming" }));
  expect(screen.queryByText("The Golden Hour")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /Book in Ticket Office/ }));
  // Ticket Office opens pre-filtered by the tour title
  expect(await screen.findByPlaceholderText(/Search tours or artists/)).toHaveValue("SYNK");
});

test("Control Panel: artist dropdown submits the real ObjectId; artist form validates", async () => {
  axios.post.mockResolvedValue({ data: { success: true, data: {} } });
  render(<App />);
  fireEvent.change(document.querySelector("header select"), { target: { value: "manager" } });
  fireEvent.click(document.querySelectorAll("header button")[4]); // Control Panel
  const select = await screen.findByDisplayValue("Select an artist…");
  expect(within(select).getByText(/AESPA \(Group/)).toBeInTheDocument();

  fireEvent.change(screen.getByPlaceholderText(/SYNK: PARALLEL LINE/), { target: { value: "New Tour" } });
  fireEvent.change(select, { target: { value: "a2" } });
  fireEvent.click(screen.getByRole("button", { name: /Create Tour/ }));
  await waitFor(() => expect(axios.post).toHaveBeenCalled());
  const [url, body] = axios.post.mock.calls[0];
  expect(url).toMatch(/\/api\/tours$/);
  expect(body.artist).toBe("a2");

  // artist form: empty submit -> inline errors, no request
  axios.post.mockClear();
  fireEvent.click(screen.getByRole("button", { name: /Create Artist/ }));
  expect(await screen.findByText("Artist name is required.")).toBeInTheDocument();
  expect(screen.getByText("Agency is required.")).toBeInTheDocument();
  expect(screen.getByText("A group needs at least one member.")).toBeInTheDocument();
  expect(axios.post).not.toHaveBeenCalled();

  fireEvent.change(screen.getByPlaceholderText("e.g. AESPA"), { target: { value: "NewJeans" } });
  fireEvent.change(screen.getByPlaceholderText("e.g. SM Entertainment"), { target: { value: "ADOR" } });
  fireEvent.change(screen.getByPlaceholderText("e.g. Karina"), { target: { value: "Minji, Hanni," } });
  fireEvent.click(screen.getByRole("button", { name: /Create Artist/ }));
  await waitFor(() => expect(axios.post).toHaveBeenCalled());
  const [aUrl, aBody, aCfg] = axios.post.mock.calls[0];
  expect(aUrl).toMatch(/\/api\/artists$/);
  expect(aBody).toMatchObject({ name: "NewJeans", type: "group", agency: "ADOR", members: ["Minji", "Hanni"] });
  expect(aCfg.headers["x-user-role"]).toBe("manager");
});

test("artist dropdown shows error state with Retry when the API fails", async () => {
  axios.get.mockImplementation((url) =>
    url.endsWith("/api/artists")
      ? Promise.reject({ response: { data: { message: "Server error fetching artists." } } })
      : Promise.resolve({ data: { success: true, data: TOURS } })
  );
  render(<App />);
  fireEvent.change(document.querySelector("header select"), { target: { value: "manager" } });
  fireEvent.click(document.querySelectorAll("header button")[4]);
  expect(await screen.findByText(/Server error fetching artists/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Retry/ })).toBeInTheDocument();
});
