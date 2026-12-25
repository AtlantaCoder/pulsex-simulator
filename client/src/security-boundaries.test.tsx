// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import Replay from "./Replay";
import { useWorld } from "./data";
import { emptyProgress } from "../../server/src/contract";
// The canvas is orthogonal to the text boundary; exercise the real saved-replay view.
vi.mock("./market-chart", () => ({default: () => null}));
afterEach(cleanup);
describe("private saved text rendering", () => {
  it("displays user markup literally, without creating an element", () => {
    const label = "<research-marker>Green & blue</research-marker>";
    const p = emptyProgress(); p.settings.language="en";
    p.replays=[{id:"sample-frame",label,seed:"preset",tick:12}];
    useWorld.setState({progress:p});
    render(<Replay />);
    expect(screen.getByText(label).textContent).toBe(label);
    expect(document.querySelector("research-marker")).toBeNull();
  });
});
