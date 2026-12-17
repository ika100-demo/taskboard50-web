import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FeatureCard } from "@/app/_components/feature-card";
import {
  ActivityIcon,
  BoxIcon,
  FlaskIcon,
  HeartPulseIcon,
  RocketIcon,
  SparklesIcon,
} from "@/app/_components/icons";

describe("FeatureCard", () => {
  it("renders icon, title and text as a list item", () => {
    render(
      <ul>
        <FeatureCard icon={<span>ico</span>} title="Fast">
          Quick text
        </FeatureCard>
      </ul>,
    );
    expect(screen.getByRole("listitem")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Fast" })).toBeTruthy();
    expect(screen.getByText("Quick text")).toBeTruthy();
    expect(screen.getByText("ico")).toBeTruthy();
  });
});

describe("icons", () => {
  it.each([
    ["HeartPulseIcon", HeartPulseIcon],
    ["ActivityIcon", ActivityIcon],
    ["FlaskIcon", FlaskIcon],
    ["BoxIcon", BoxIcon],
    ["RocketIcon", RocketIcon],
    ["SparklesIcon", SparklesIcon],
  ])("%s renders a decorative svg", (_name, Component) => {
    const { container } = render(<Component />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.querySelectorAll("path").length).toBeGreaterThan(0);
  });
});
