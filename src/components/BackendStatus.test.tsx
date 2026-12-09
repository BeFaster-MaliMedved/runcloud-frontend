import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { jsonResponse, readyBody, stubFetch } from "../test/fetch";
import { BackendStatus } from "./BackendStatus";

describe("BackendStatus", () => {
  it("shows every service as operational when all readiness checks succeed", async () => {
    const fetchMock = stubFetch((url) =>
      Promise.resolve(jsonResponse(200, readyBody(url, "up"))),
    );

    render(<BackendStatus />);

    expect(await screen.findByText("5 of 5 services operational")).toBeInTheDocument();
    expect(screen.getAllByText("Operational")).toHaveLength(5);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/users/health/ready",
      expect.objectContaining({ headers: { Accept: "application/json" } }),
    );
  });

  it("shows services as unreachable when the gateway cannot be reached", async () => {
    stubFetch(() => Promise.reject(new TypeError("Failed to fetch")));

    render(<BackendStatus />);

    expect(await screen.findByText("0 of 5 services operational")).toBeInTheDocument();
    expect(screen.getAllByText("Unreachable")).toHaveLength(5);
    expect(screen.getAllByText("Gateway unreachable")).toHaveLength(5);
  });

  it("distinguishes a service whose database is down from an unreachable one", async () => {
    stubFetch((url) => {
      if (url.includes("/api/training/")) {
        return Promise.resolve(jsonResponse(503, readyBody("training-service", "down")));
      }
      if (url.includes("/api/coach/")) {
        return Promise.resolve(jsonResponse(502, { message: "upstream error" }));
      }
      return Promise.resolve(jsonResponse(200, readyBody(url, "up")));
    });

    render(<BackendStatus />);

    expect(await screen.findByText("3 of 5 services operational")).toBeInTheDocument();
    const training = screen.getByTestId("service-training");
    expect(within(training).getByText("Not ready")).toBeInTheDocument();
    expect(within(training).getByText("Unavailable: database")).toBeInTheDocument();
    const coach = screen.getByTestId("service-coach");
    expect(within(coach).getByText("Unreachable")).toBeInTheDocument();
    expect(within(coach).getByText("Gateway returned HTTP 502")).toBeInTheDocument();
  });

  it("re-checks the services when the user asks again", async () => {
    let healthy = false;
    stubFetch((url) =>
      healthy
        ? Promise.resolve(jsonResponse(200, readyBody(url, "up")))
        : Promise.reject(new TypeError("Failed to fetch")),
    );
    render(<BackendStatus />);
    expect(await screen.findByText("0 of 5 services operational")).toBeInTheDocument();

    healthy = true;
    await userEvent.click(screen.getByRole("button", { name: "Check again" }));

    expect(await screen.findByText("5 of 5 services operational")).toBeInTheDocument();
  });
});
